-- Phase 7: moving trucks, automatic invoices and the public tracking link.

-- Truck simulator: every in-transit demo load gets a position on the straight line between pickup
-- and delivery at (time since departure / planned trip time), with a little wobble.
-- At 100% the load moves to at_delivery. pg_cron runs it every minute.
create or replace function simulate_trucks(p_init boolean default false) returns int
language plpgsql security definer set search_path = public as $$
declare
  r record; f double precision; lat double precision; lng double precision; spd int; n int := 0;
begin
  for r in
    select l.id, l.org_id, l.driver_id, l.eta, p.departed_at, p.lat as plat, p.lng as plng,
           d.id as del_id, d.lat as dlat, d.lng as dlng, dr.full_name
    from loads l
    join lateral (select * from stops s where s.load_id = l.id and s.kind = 'pickup' order by seq limit 1) p on true
    join lateral (select * from stops s where s.load_id = l.id and s.kind = 'delivery' order by seq desc limit 1) d on true
    join drivers dr on dr.id = l.driver_id
    where l.status = 'in_transit' and l.org_id = '00000000-0000-0000-0000-000000000001'
      and p.departed_at is not null and l.eta is not null
      and p.lat is not null and d.lat is not null
  loop
    f := extract(epoch from now() - r.departed_at) / greatest(60, extract(epoch from r.eta - r.departed_at));
    if f >= 1 and not p_init then
      update loads set status = 'at_delivery', eta = now() where id = r.id;
      update stops set arrived_at = now() where id = r.del_id and arrived_at is null;
      insert into load_events (org_id, load_id, message) values (r.org_id, r.id, r.full_name || ' arrived at delivery');
      lat := r.dlat; lng := r.dlng; spd := 0;
    else
      f := least(f, 0.99);
      lat := r.plat + (r.dlat - r.plat) * f + (random() - 0.5) * 0.02;
      lng := r.plng + (r.dlng - r.plng) * f + (random() - 0.5) * 0.02;
      spd := 52 + floor(random() * 13)::int;
    end if;

    insert into location_pings (org_id, driver_id, load_id, lat, lng, speed_mph)
    values (r.org_id, r.driver_id, r.id, lat, lng, spd);
    update drivers set last_lat = lat, last_lng = lng, last_speed_mph = spd, last_ping_at = now(),
      drive_minutes_left = case when p_init then drive_minutes_left else greatest(0, drive_minutes_left - 1) end,
      shift_minutes_left = case when p_init then shift_minutes_left else greatest(0, shift_minutes_left - 1) end
    where id = r.driver_id;
    n := n + 1;
  end loop;

  -- keep the pings table small: one day of history is plenty for a demo
  delete from location_pings where recorded_at < now() - interval '1 day';
  return n;
end $$;
revoke execute on function simulate_trucks(boolean) from public, anon, authenticated;

-- Invoices: the moment a POD lands, bill the load (sum of charges, next INV-YYYY-NNNN number).
create or replace function create_invoice_on_pod() returns trigger
language plpgsql security definer set search_path = public as $$
declare num text; total int; nxt int;
begin
  if new.kind <> 'pod' or exists (select 1 from invoices where load_id = new.load_id) then
    return new;
  end if;
  select coalesce(max(nullif(regexp_replace(number, '^.*-', ''), '')::int), 0) + 1 into nxt
  from invoices where org_id = new.org_id;
  num := 'INV-' || to_char(now(), 'YYYY') || '-' || lpad(nxt::text, 4, '0');
  select coalesce(sum(amount_cents), (select rate_cents from loads where id = new.load_id)) into total
  from charges where load_id = new.load_id;
  insert into invoices (org_id, load_id, number, total_cents) values (new.org_id, new.load_id, num, total)
  on conflict (load_id) do nothing;
  insert into load_events (org_id, load_id, message)
  values (new.org_id, new.load_id, 'POD received' || coalesce(' (signed by ' || new.signed_by || ')', '') || ', invoice ' || num || ' sent');
  return new;
end $$;

create trigger invoice_on_pod after insert on documents
for each row execute function create_invoice_on_pod();

-- Drivers can leave a note on their own load (for example a damage report at delivery).
create or replace function driver_note(p_load uuid, p_message text) returns void
language plpgsql security definer set search_path = public as $$
declare l loads%rowtype; who text;
begin
  select * into l from loads where id = p_load;
  if l.id is null or l.driver_id is distinct from auth_driver() then
    raise exception 'Load not found' using errcode = 'P0002';
  end if;
  select full_name into who from drivers where id = l.driver_id;
  insert into load_events (org_id, load_id, actor_id, message)
  values (l.org_id, l.id, auth.uid(), who || ': ' || left(p_message, 500));
end $$;
revoke execute on function driver_note(uuid, text) from public, anon;
grant execute on function driver_note(uuid, text) to authenticated;

-- Public tracking page: only safe fields. No prices, no driver name or phone, no activity log.
create or replace function get_tracking(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'ref', l.ref,
    'status', l.status,
    'eta', l.eta,
    'carrier', o.name,
    'customer', c.name,
    'equipment', l.equipment,
    'miles', l.miles,
    'origin', jsonb_build_object('city', p.city, 'lat', p.lat, 'lng', p.lng,
                                 'window_start', p.window_start, 'arrived_at', p.arrived_at, 'departed_at', p.departed_at),
    'destination', jsonb_build_object('city', d.city, 'lat', d.lat, 'lng', d.lng,
                                      'window_start', d.window_start, 'window_end', d.window_end,
                                      'arrived_at', d.arrived_at, 'departed_at', d.departed_at),
    'position', case when l.status in ('at_pickup','in_transit','at_delivery') and dr.last_lat is not null
                     then jsonb_build_object('lat', round(dr.last_lat::numeric, 3), 'lng', round(dr.last_lng::numeric, 3),
                                             'at', dr.last_ping_at) end,
    'pod', exists (select 1 from documents x where x.load_id = l.id and x.kind = 'pod')
  )
  from loads l
  join organizations o on o.id = l.org_id
  join customers c on c.id = l.customer_id
  left join drivers dr on dr.id = l.driver_id
  left join lateral (select * from stops s where s.load_id = l.id and s.kind = 'pickup' order by seq limit 1) p on true
  left join lateral (select * from stops s where s.load_id = l.id and s.kind = 'delivery' order by seq desc limit 1) d on true
  where l.tracking_token = p_token and length(p_token) >= 24
$$;
revoke execute on function get_tracking(text) from public;
grant execute on function get_tracking(text) to anon, authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table invoices, stops;
  end if;
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('simulate-trucks', '* * * * *', 'select public.simulate_trucks()');
  end if;
end $$;

select reset_demo();
