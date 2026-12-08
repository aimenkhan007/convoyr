-- Phase 2: row-level security and file storage.

-- Helpers that read the signed-in user's org, role and driver row
create function auth_org() returns uuid language sql stable security definer set search_path = public as $$
  select org_id from profiles where id = auth.uid()
$$;
create function auth_role() returns user_role language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid()
$$;
create function auth_driver() returns uuid language sql stable security definer set search_path = public as $$
  select id from drivers where profile_id = auth.uid()
$$;
create function is_staff() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('owner','dispatcher') from profiles where id = auth.uid()), false)
$$;

-- Turn RLS on everywhere, and give office staff full access inside their org
do $$
declare t text;
begin
  foreach t in array array['trucks','drivers','customers','loads','stops','documents',
                           'location_pings','charges','invoices','load_events'] loop
    execute format('alter table %I enable row level security', t);
    execute format($p$create policy staff_all on %I for all to authenticated
                     using (org_id = (select auth_org()) and (select is_staff()))
                     with check (org_id = (select auth_org()) and (select is_staff()))$p$, t);
  end loop;
end $$;

alter table organizations enable row level security;
alter table profiles enable row level security;

create policy org_read on organizations for select to authenticated
  using (id = (select auth_org()));
create policy profile_read on profiles for select to authenticated
  using (id = auth.uid() or org_id = (select auth_org()));
create policy profile_update_self on profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid() and org_id = (select auth_org()));

-- Drivers: read only their own row, truck, loads and what hangs off those loads.
-- Writes go through the security definer functions below, never straight to tables.
create policy driver_self on drivers for select to authenticated
  using (id = (select auth_driver()));
create policy driver_truck on trucks for select to authenticated
  using (id = (select truck_id from drivers where id = (select auth_driver())));
create policy driver_read on loads for select to authenticated
  using (driver_id = (select auth_driver()));
create policy driver_stops on stops for select to authenticated
  using (load_id in (select id from loads where driver_id = (select auth_driver())));
create policy driver_charges on charges for select to authenticated
  using (load_id in (select id from loads where driver_id = (select auth_driver())));
create policy driver_customers on customers for select to authenticated
  using (id in (select customer_id from loads where driver_id = (select auth_driver())));
create policy driver_docs_read on documents for select to authenticated
  using (load_id in (select id from loads where driver_id = (select auth_driver())));
create policy driver_docs on documents for insert to authenticated
  with check (org_id = (select auth_org())
              and load_id in (select id from loads where driver_id = (select auth_driver())));
create policy driver_events_read on load_events for select to authenticated
  using (load_id in (select id from loads where driver_id = (select auth_driver())));
create policy driver_ping on location_pings for insert to authenticated
  with check (driver_id = (select auth_driver()) and org_id = (select auth_org()));

-- Status changes: a driver can only move their own load one step forward.
create function driver_set_status(p_load uuid, p_status load_status)
returns load_status language plpgsql security definer set search_path = public as $$
declare
  l loads%rowtype;
  me uuid := auth_driver();
  nxt load_status;
  who text;
begin
  select * into l from loads where id = p_load for update;
  if l.id is null or me is null or l.driver_id is distinct from me then
    raise exception 'Load not found' using errcode = 'P0002';
  end if;

  nxt := case l.status
    when 'assigned'    then 'at_pickup'
    when 'at_pickup'   then 'in_transit'
    when 'in_transit'  then 'at_delivery'
    when 'at_delivery' then 'delivered'
  end;
  if nxt is null or nxt <> p_status then
    raise exception 'Cannot move % from % to %', l.ref, l.status, p_status using errcode = '22023';
  end if;
  if nxt = 'delivered' and not exists (select 1 from documents where load_id = l.id and kind = 'pod') then
    raise exception 'Upload the proof of delivery first' using errcode = '22023';
  end if;

  update loads set status = nxt,
    eta = case
      when nxt in ('at_delivery','delivered') then coalesce(least(eta, now()), now())
      -- leaving pickup with a stale ETA: re-plan at 50 mph so the map has a trip to show
      when nxt = 'in_transit' and (eta is null or eta < now() + interval '30 minutes')
        then now() + make_interval(mins => greatest(30, coalesce(miles, 100) * 60 / 50))
      else eta end
  where id = l.id;

  if nxt = 'at_pickup' then
    update stops set arrived_at = now() where load_id = l.id and kind = 'pickup' and arrived_at is null
      and seq = (select min(seq) from stops where load_id = l.id and kind = 'pickup');
  elsif nxt = 'in_transit' then
    update stops set departed_at = now() where load_id = l.id and kind = 'pickup' and departed_at is null;
  elsif nxt = 'at_delivery' then
    update stops set arrived_at = now() where load_id = l.id and kind = 'delivery' and arrived_at is null;
  elsif nxt = 'delivered' then
    update stops set departed_at = now() where load_id = l.id and kind = 'delivery' and departed_at is null;
  end if;

  select full_name into who from drivers where id = me;
  insert into load_events (org_id, load_id, actor_id, message)
  values (l.org_id, l.id, auth.uid(), who || ' ' || case nxt
    when 'at_pickup'   then 'arrived at pickup'
    when 'in_transit'  then 'loaded and departed pickup'
    when 'at_delivery' then 'arrived at delivery'
    when 'delivered'   then 'completed delivery, POD signed'
  end);
  return nxt;
end $$;

-- Location ping from the driver app: one row in location_pings plus the driver's last position.
create function driver_ping(p_lat double precision, p_lng double precision, p_speed int default null)
returns void language plpgsql security definer set search_path = public as $$
declare d drivers%rowtype;
begin
  select * into d from drivers where id = auth_driver();
  if d.id is null then raise exception 'Not a driver' using errcode = '42501'; end if;
  insert into location_pings (org_id, driver_id, load_id, lat, lng, speed_mph)
  values (d.org_id, d.id,
          (select id from loads where driver_id = d.id and status in ('at_pickup','in_transit','at_delivery') limit 1),
          p_lat, p_lng, p_speed);
  update drivers set last_lat = p_lat, last_lng = p_lng, last_speed_mph = p_speed, last_ping_at = now()
  where id = d.id;
end $$;

revoke execute on function driver_set_status(uuid, load_status) from public, anon;
revoke execute on function driver_ping(double precision, double precision, int) from public, anon;
grant execute on function driver_set_status(uuid, load_status) to authenticated;
grant execute on function driver_ping(double precision, double precision, int) to authenticated;

-- Storage: private bucket, files at {org_id}/{load_id}/{kind}-{timestamp}.jpg
insert into storage.buckets (id, name, public) values ('documents', 'documents', false)
on conflict (id) do nothing;

create policy "org members read own files" on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth_org())::text);
create policy "org members upload own files" on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth_org())::text);

-- Realtime for the board, the map and the driver app
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table loads, drivers, location_pings, load_events, documents;
  end if;
end $$;
