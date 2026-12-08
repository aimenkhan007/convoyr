-- Phase 5: score each free driver 0-100 for a load, and assign in one step.
-- Score = 80 - miles to pickup / 5 + hours of drive time left * 2 (max 20) - 40 if the equipment does not match.

create or replace function rank_drivers(p_load uuid)
returns table (driver_id uuid, full_name text, unit_number text, equipment equipment,
               miles_away int, drive_minutes_left int, score int)
language sql stable security invoker set search_path = public as $$
  with pickup as (
    select s.lat, s.lng, l.equipment, l.org_id
    from loads l join stops s on s.load_id = l.id
    where l.id = p_load
    order by s.seq limit 1
  ), d as (
    select dr.id, dr.full_name, t.unit_number, t.equipment, dr.drive_minutes_left,
           miles_between(dr.last_lat, dr.last_lng, p.lat, p.lng)::int as miles,
           t.equipment = p.equipment as eq_match
    from drivers dr
    join trucks t on t.id = dr.truck_id
    cross join pickup p
    where dr.org_id = p.org_id
      and dr.last_lat is not null
      and not exists (select 1 from loads x where x.driver_id = dr.id
                      and x.status in ('assigned','at_pickup','in_transit','at_delivery'))
  )
  select id, full_name, unit_number, equipment, miles, drive_minutes_left,
         greatest(0, least(100, round(
           80 - miles / 5.0
           + least(drive_minutes_left, 600) / 30.0
           - case when eq_match then 0 else 40 end
         )))::int as score
  from d
  order by score desc, miles asc
  limit 5
$$;

-- Staff assign a driver: sets driver, moves to assigned, logs who did it. Runs as the caller, so RLS applies.
create or replace function assign_driver(p_load uuid, p_driver uuid)
returns void language plpgsql security invoker set search_path = public as $$
declare l loads%rowtype; dname text; me text;
begin
  if not is_staff() then raise exception 'Only dispatchers can assign loads' using errcode = '42501'; end if;
  select * into l from loads where id = p_load for update;
  if l.id is null then raise exception 'Load not found' using errcode = 'P0002'; end if;
  if l.status not in ('unassigned','assigned') then
    raise exception '% is already %', l.ref, replace(l.status::text, '_', ' ') using errcode = '22023';
  end if;
  select full_name into dname from drivers where id = p_driver and org_id = l.org_id;
  if dname is null then raise exception 'Driver not found' using errcode = 'P0002'; end if;
  if exists (select 1 from loads where driver_id = p_driver and id <> p_load
             and status in ('assigned','at_pickup','in_transit','at_delivery')) then
    raise exception '% already has an active load', dname using errcode = '22023';
  end if;

  update loads set driver_id = p_driver, status = 'assigned' where id = p_load;
  select full_name into me from profiles where id = auth.uid();
  insert into load_events (org_id, load_id, actor_id, message)
  values (l.org_id, l.id, auth.uid(),
          'Load assigned to ' || dname || coalesce(' by ' || me, '') || ', rate confirmation sent');
  insert into documents (load_id, org_id, kind, storage_path, signed_by, uploaded_by)
  select l.id, l.org_id, 'rate_con', l.org_id || '/' || l.id || '/rate_con-' || extract(epoch from now())::bigint || '.pdf', null, auth.uid()
  where not exists (select 1 from documents where load_id = l.id and kind = 'rate_con');
end $$;

-- Staff move a card on the board. Going back to unassigned clears the driver.
create or replace function staff_set_status(p_load uuid, p_status load_status)
returns void language plpgsql security invoker set search_path = public as $$
declare l loads%rowtype; me text;
begin
  if not is_staff() then raise exception 'Only dispatchers can change status' using errcode = '42501'; end if;
  select * into l from loads where id = p_load for update;
  if l.id is null then raise exception 'Load not found' using errcode = 'P0002'; end if;
  if l.status = p_status then return; end if;
  if p_status <> 'unassigned' and l.driver_id is null then
    raise exception 'Assign a driver to % first', l.ref using errcode = '22023';
  end if;
  update loads set status = p_status,
                   driver_id = case when p_status = 'unassigned' then null else driver_id end
  where id = p_load;
  select full_name into me from profiles where id = auth.uid();
  insert into load_events (org_id, load_id, actor_id, message)
  values (l.org_id, l.id, auth.uid(),
          'Status changed from ' || replace(l.status::text, '_', ' ') || ' to ' || replace(p_status::text, '_', ' ')
          || coalesce(' by ' || me, ''));
end $$;

revoke execute on function rank_drivers(uuid) from public, anon;
revoke execute on function assign_driver(uuid, uuid) from public, anon;
revoke execute on function staff_set_status(uuid, load_status) from public, anon;
grant execute on function rank_drivers(uuid) to authenticated;
grant execute on function assign_driver(uuid, uuid) to authenticated;
grant execute on function staff_set_status(uuid, load_status) to authenticated;
