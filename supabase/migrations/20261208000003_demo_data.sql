-- Phase 3: sample data in reset_demo(), all dates relative to now(), plus a nightly reset.

-- Great-circle distance in miles
create or replace function miles_between(lat1 double precision, lng1 double precision,
                                         lat2 double precision, lng2 double precision)
returns double precision language sql immutable as $$
  select 3958.8 * 2 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)))
$$;

create or replace function reset_demo() returns void
language plpgsql security definer set search_path = public as $$
declare
  org uuid := '00000000-0000-0000-0000-000000000001';
  v record;
  c_from record; c_to record; c_fuel record;
  l_id uuid; d_id uuid; cust_id uuid;
  pickup_arr timestamptz; pickup_dep timestamptz; deliv_arr timestamptz; deliv_dep timestamptz;
  eta_t timestamptz; w_start timestamptz; w_end timestamptz; total_h numeric;
  codes text[] := array['DAL','ATL','HOU','MEM','OKC','JAX','LIT','BNA','FTW','PHX','CLT','DEN',
                        'TUL','MKC','SHV','AUS','MSY','SAT','ELP','BHM','STL','CHI','IND','SDF'];
  i int; fr text; tod text; miles int; rate int; days_ago numeric; late boolean;
  drv_names text[];
begin
  perform setseed(0.42);

  -- wipe demo rows, child tables first (organization and profiles stay)
  delete from load_events where org_id = org;   delete from invoices where org_id = org;
  delete from charges where org_id = org;       delete from documents where org_id = org;
  delete from stops where org_id = org;         delete from location_pings where org_id = org;
  delete from loads where org_id = org;         delete from drivers where org_id = org;
  delete from customers where org_id = org;     delete from trucks where org_id = org;

  insert into organizations (id, name) values (org, 'Demo Freight Co.')
  on conflict (id) do update set name = excluded.name;

  -- Link the demo logins (created in Auth) to the demo org. Never deleted by the reset.
  insert into profiles (id, org_id, full_name, role)
    select id, org, 'Jess Patel', 'dispatcher'::user_role from auth.users where email = 'dispatch@convoyr-demo.app'
  on conflict (id) do update set org_id = excluded.org_id, role = excluded.role, full_name = excluded.full_name;
  insert into profiles (id, org_id, full_name, role)
    select id, org, 'Marcus Reyes', 'driver'::user_role from auth.users where email = 'driver@convoyr-demo.app'
  on conflict (id) do update set org_id = excluded.org_id, role = excluded.role, full_name = excluded.full_name;

  -- Reference cities
  drop table if exists _city;
  create temp table _city (code text primary key, city text, addr text, lat float8, lng float8);
  insert into _city values
    ('DAL','Dallas, TX','2400 Irving Blvd',32.7767,-96.7970),
    ('ATL','Atlanta, GA','1180 Fulton Industrial Blvd',33.7490,-84.3880),
    ('HOU','Houston, TX','7600 Wallisville Rd',29.7604,-95.3698),
    ('MEM','Memphis, TN','3900 Lamar Ave',35.1495,-90.0490),
    ('OKC','Oklahoma City, OK','1200 S Meridian Ave',35.4676,-97.5164),
    ('JAX','Jacksonville, FL','6200 Commonwealth Ave',30.3322,-81.6557),
    ('LIT','Little Rock, AR','8700 Frazier Pike',34.7465,-92.2896),
    ('BNA','Nashville, TN','500 Space Park Dr',36.1627,-86.7816),
    ('FTW','Fort Worth, TX','4500 Mark IV Pkwy',32.7555,-97.3308),
    ('PHX','Phoenix, AZ','4300 W Buckeye Rd',33.4484,-112.0740),
    ('CLT','Charlotte, NC','3200 Westinghouse Blvd',35.2271,-80.8431),
    ('DEN','Denver, CO','5200 Smith Rd',39.7392,-104.9903),
    ('TUL','Tulsa, OK','11000 E Pine St',36.1540,-95.9928),
    ('MKC','Kansas City, MO','2100 Front St',39.0997,-94.5786),
    ('SHV','Shreveport, LA','6900 Industrial Loop',32.5252,-93.7502),
    ('AUS','Austin, TX','9500 E Parmer Ln',30.2672,-97.7431),
    ('MSY','New Orleans, LA','5000 Almonaster Ave',29.9511,-90.0715),
    ('SAT','San Antonio, TX','4800 Roosevelt Ave',29.4241,-98.4936),
    ('ELP','El Paso, TX','11300 Rojas Dr',31.7619,-106.4850),
    ('BHM','Birmingham, AL','2200 Finley Blvd',33.5186,-86.8104),
    ('STL','St. Louis, MO','4100 Hall St',38.6270,-90.1994),
    ('CHI','Chicago, IL','4400 S Kildare Ave',41.8781,-87.6298),
    ('IND','Indianapolis, IN','3500 S Arlington Ave',39.7684,-86.1581),
    ('SDF','Louisville, KY','4600 Poplar Level Rd',38.2527,-85.7585),
    ('CMH','Columbus, OH','2700 Alum Creek Dr',39.9612,-82.9988),
    ('AMA','Amarillo, TX','4100 Amarillo Blvd E',35.2220,-101.8313),
    ('ABQ','Albuquerque, NM','3600 Broadway Blvd SE',35.0844,-106.6504),
    ('MON','Monroe, LA','I-20 Exit 120',32.5093,-92.1193);

  -- Customers
  insert into customers (org_id, name, billing_email)
  select org, n, 'ap@' || lower(replace(replace(n, ' ', ''), '.', '')) || '.example'
  from unnest(array['Brightline Foods','Harbor Steel Co.','Cascade Building Supply','Summit Beverage',
                    'Pinecrest Paper','Redwood Furniture','Lone Star Dairy','Prairie Lumber',
                    'Gulf Coast Grocers','Desert Bloom Produce','Fresh Fields Market']) n;

  -- Drivers and their trucks
  drop table if exists _drv;
  create temp table _drv (name text, unit text, eq equipment, city text, dlat float8, dlng float8,
                          drive int, shift int, cycle int, fuel int);
  insert into _drv values
    ('Marcus Reyes','T-214','dry_van','DAL',0,0,320,425,2460,62),
    ('Dana Whitfield','T-118','flatbed','HOU',0,0,410,520,3100,48),
    ('Leo Brooks','T-131','reefer','OKC',0,0,500,610,2900,71),
    ('Priya Nair','T-122','dry_van','LIT',0.05,0.04,600,780,3600,88),
    ('Sam Okafor','T-127','reefer','FTW',-0.03,0.06,640,800,3900,93),
    ('Tom Alvarez','T-109','dry_van','DAL',0.02,-0.03,300,410,2100,35),
    ('Ana Lima','T-115','reefer','MSY',0.03,0.02,380,500,2700,57),
    ('Jordan Kim','T-104','dry_van','MEM',0.26,0,580,760,3500,90),
    ('Rosa Santos','T-136','dry_van','MEM',0,0.74,660,840,4000,96),
    ('Ben Tate','T-112','dry_van','MEM',-1.087,0,375,520,2600,66),
    ('Elena Petrova','T-102','dry_van','SAT',0,0,450,560,3300,59),
    ('Chris Moore','T-125','reefer','HOU',0,0,520,650,3400,77),
    ('Jamal Carter','T-107','flatbed','BHM',0,0,330,450,2500,52),
    ('Nina Patel','T-133','dry_van','ELP',0,0,210,300,1900,41),
    ('Omar Haddad','T-119','dry_van','MKC',0,0,390,480,2800,63),
    ('Victor Ruiz','T-116','flatbed','AMA',0,0,45,140,1500,28),
    ('Grace Liu','T-128','reefer','BNA',0,0,610,760,3700,91),
    ('Tyler Grant','T-110','flatbed','FTW',0,0,600,740,3600,85),
    ('Maria Gomez','T-138','dry_van','MEM',0,0,150,230,1700,33),
    ('Derek Shaw','T-105','dry_van','DAL',-0.04,0.05,660,840,4100,97),
    ('Hannah Cole','T-121','reefer','SAT',0.02,0.03,420,540,3000,58),
    ('Lucy Park','T-130','dry_van','ATL',0.04,-0.05,560,700,3500,80),
    ('Isaac Bell','T-134','dry_van','CHI',-0.03,0.04,640,820,3900,92),
    ('Fatima Noor','T-139','reefer','MKC',0.05,0.02,600,760,3600,87),
    ('Mike Chen','T-103','dry_van','STL',0.03,-0.02,520,690,3300,74);

  insert into trucks (org_id, unit_number, trailer_number, equipment, odometer_mi, next_service_mi, service_note, fuel_pct)
  select org, d.unit,
         case d.eq when 'dry_van' then 'V-53-' when 'reefer' then 'R-53-' else 'F-48-' end || lpad((row_number() over ())::text, 2, '0'),
         d.eq,
         case d.unit when 'T-214' then 412300 when 'T-118' then 388700 else 150000 + (random() * 350000)::int end,
         case d.unit when 'T-214' then 415000 when 'T-118' then 389000 else null end,
         case d.unit when 'T-118' then 'Oil change and brake check' else null end,
         d.fuel
  from _drv d;
  -- Spare trucks to make 42
  insert into trucks (org_id, unit_number, trailer_number, equipment, odometer_mi, fuel_pct)
  select org, u, null,
         (array['dry_van','dry_van','reefer','flatbed']::equipment[])[1 + (n % 4)],
         120000 + (random() * 380000)::int, 60 + (random() * 40)::int
  from (select 'T-' || (100 + n) as u, n from generate_series(1, 48) n) s
  where u not in (select unit from _drv)
  limit (42 - (select count(*) from _drv));
  update trucks set odometer_mi = 241800, next_service_mi = 242400, service_note = 'Annual DOT inspection'
  where org_id = org and unit_number = 'T-140';
  update trucks set next_service_mi = (odometer_mi / 25000 + 1) * 25000
  where org_id = org and next_service_mi is null;

  insert into drivers (org_id, profile_id, full_name, phone, truck_id, drive_minutes_left, shift_minutes_left,
                       cycle_minutes_left, last_lat, last_lng, last_speed_mph, last_ping_at)
  select org,
         case when d.name = 'Marcus Reyes' then (select id from profiles where id in
              (select id from auth.users where email = 'driver@convoyr-demo.app')) end,
         d.name, '(214) 555-0' || (100 + row_number() over ())::text,
         (select id from trucks t where t.org_id = org and t.unit_number = d.unit),
         d.drive, d.shift, d.cycle, c.lat + d.dlat, c.lng + d.dlng, 0,
         now() - (random() * interval '20 minutes')
  from _drv d join _city c on c.code = d.city;

  -- Active loads (the ones on the dispatch board).
  -- a = progress (in_transit), hours until pickup (unassigned/assigned), hours since delivery (delivered)
  -- r = hours remaining to delivery (in_transit)
  for v in select * from (values
    ('CV-10482','Brightline Foods','DAL','ATL','in_transit','Marcus Reyes','dry_van',36800,781,333700,0.657::numeric,4.17::numeric,false,'MON'::text),
    ('CV-10471','Harbor Steel Co.','HOU','MEM','in_transit','Dana Whitfield','flatbed',44100,560,214000,0.55,6.5,true,null),
    ('CV-10479','Cascade Building Supply','OKC','JAX','in_transit','Leo Brooks','reefer',39500,1105,402000,0.35,20.0,false,null),
    ('CV-10484','Brightline Foods','SAT','STL','in_transit','Elena Petrova','dry_van',35200,915,345000,0.42,11.0,false,null),
    ('CV-10485','Gulf Coast Grocers','HOU','SDF','in_transit','Chris Moore','reefer',40100,940,376000,0.25,15.0,false,null),
    ('CV-10487','Harbor Steel Co.','BHM','CMH','in_transit','Jamal Carter','flatbed',46800,560,230000,0.6,5.0,false,null),
    ('CV-10489','Summit Beverage','ELP','DAL','in_transit','Nina Patel','dry_van',41200,635,228000,0.8,2.2,false,null),
    ('CV-10491','Redwood Furniture','MKC','DEN','in_transit','Omar Haddad','dry_van',28700,600,215000,0.5,6.0,false,null),
    ('CV-10483','Cascade Building Supply','AMA','ABQ','in_transit','Victor Ruiz','flatbed',43900,290,125000,0.7,1.6,false,null),
    ('CV-10492','Fresh Fields Market','BNA','CHI','at_pickup','Grace Liu','reefer',37600,470,188000,0.0,0.0,false,null),
    ('CV-10494','Prairie Lumber','FTW','LIT','at_pickup','Tyler Grant','flatbed',45000,320,130000,0.0,0.0,false,null),
    ('CV-10480','Brightline Foods','SDF','MEM','at_delivery','Maria Gomez','dry_van',33400,385,151000,0.0,0.0,false,null),
    ('CV-10486','Summit Beverage','LIT','BNA','assigned','Priya Nair','dry_van',38000,350,148000,14.0,0.0,false,null),
    ('CV-10488','Desert Bloom Produce','FTW','PHX','assigned','Sam Okafor','reefer',39800,1010,394000,16.0,0.0,false,null),
    ('CV-10496','Pinecrest Paper','DAL','HOU','assigned','Derek Shaw','dry_van',34500,240,98000,6.0,0.0,false,null),
    ('CV-10490','Redwood Furniture','MEM','CLT','unassigned',null,'dry_van',38400,620,261000,17.0,0.0,false,null),
    ('CV-10493','Lone Star Dairy','DAL','DEN','unassigned',null,'reefer',40500,795,318000,20.0,0.0,false,null),
    ('CV-10495','Prairie Lumber','TUL','MKC','unassigned',null,'flatbed',42000,250,105000,40.0,0.0,false,null),
    ('CV-10497','Gulf Coast Grocers','MSY','HOU','unassigned',null,'reefer',36000,350,142000,26.0,0.0,false,null),
    ('CV-10466','Pinecrest Paper','SHV','DAL','delivered','Tom Alvarez','dry_van',31800,190,98000,3.0,0.0,false,null),
    ('CV-10478','Fresh Fields Market','HOU','SAT','delivered','Hannah Cole','reefer',35900,200,89000,20.0,0.0,false,null),
    ('CV-10455','Gulf Coast Grocers','AUS','MSY','delivered','Ana Lima','reefer',38900,510,192000,30.0,0.0,false,null)
  ) as t(ref, cust, fr, tod, st, drv, eq, wt, mi, rate, a, r, late, fuel)
  loop
    select * into c_from from _city where code = v.fr;
    select * into c_to   from _city where code = v.tod;
    select id into cust_id from customers where org_id = org and name = v.cust;
    select id into d_id from drivers where org_id = org and full_name = v.drv;
    pickup_arr := null; pickup_dep := null; deliv_arr := null; deliv_dep := null;

    if v.st in ('unassigned','assigned') then
      w_start := date_trunc('hour', now() + make_interval(hours => v.a::int));
      eta_t := w_start + make_interval(mins => (v.mi * 60 / 50)::int) + interval '1 hour';
    elsif v.st = 'at_pickup' then
      w_start := date_trunc('hour', now() - interval '30 minutes');
      pickup_arr := now() - interval '25 minutes';
      eta_t := now() + make_interval(mins => (v.mi * 60 / 50)::int) + interval '1 hour';
    elsif v.st = 'in_transit' then
      total_h := v.r / (1 - v.a);
      eta_t := now() + make_interval(secs => (v.r * 3600)::int);
      pickup_dep := now() - make_interval(secs => (v.a * total_h * 3600)::int);
      pickup_arr := pickup_dep - interval '50 minutes';
      w_start := date_trunc('hour', pickup_arr);
    elsif v.st = 'at_delivery' then
      deliv_arr := now() - interval '40 minutes';
      pickup_dep := deliv_arr - make_interval(mins => (v.mi * 60 / 50)::int);
      pickup_arr := pickup_dep - interval '1 hour';
      w_start := date_trunc('hour', pickup_arr);
      eta_t := deliv_arr;
    else -- delivered
      deliv_dep := now() - make_interval(secs => (v.a * 3600)::int);
      deliv_arr := deliv_dep - interval '55 minutes';
      pickup_dep := deliv_arr - make_interval(mins => (v.mi * 60 / 50)::int);
      pickup_arr := pickup_dep - interval '1 hour';
      w_start := date_trunc('hour', pickup_arr);
      eta_t := deliv_arr;
    end if;

    insert into loads (org_id, ref, customer_id, driver_id, status, equipment, weight_lb, miles, rate_cents, eta, created_at)
    values (org, v.ref, cust_id, d_id, v.st::load_status, v.eq::equipment, v.wt, v.mi, v.rate, eta_t,
            least(now(), w_start) - interval '2 days')
    returning id into l_id;

    insert into stops (load_id, org_id, seq, kind, name, city, address, lat, lng, window_start, window_end, arrived_at, departed_at)
    values (l_id, org, 1, 'pickup', split_part(v.cust, ' ', 1) || ' DC', c_from.city,
            c_from.addr || ', ' || c_from.city, c_from.lat, c_from.lng,
            w_start, w_start + interval '2 hours', pickup_arr, pickup_dep);

    if v.fuel is not null then
      select * into c_fuel from _city where code = v.fuel;
      insert into stops (load_id, org_id, seq, kind, name, city, address, lat, lng, arrived_at, departed_at)
      values (l_id, org, 2, 'fuel', 'Pilot', c_fuel.city, c_fuel.addr || ', ' || c_fuel.city, c_fuel.lat, c_fuel.lng,
              pickup_dep + (now() - pickup_dep) * 0.55, pickup_dep + (now() - pickup_dep) * 0.55 + interval '25 minutes');
    end if;

    -- late loads: the ETA is past the end of the delivery window
    w_start := case when v.late then eta_t - interval '3 hours 30 minutes' else eta_t - interval '20 minutes' end;
    insert into stops (load_id, org_id, seq, kind, name, city, address, lat, lng, window_start, window_end, arrived_at, departed_at)
    values (l_id, org, case when v.fuel is null then 2 else 3 end, 'delivery',
            split_part(v.cust, ' ', 1) || ' Receiving', c_to.city, c_to.addr || ', ' || c_to.city, c_to.lat, c_to.lng,
            w_start, w_start + interval '1 hour 30 minutes', deliv_arr, deliv_dep);

    insert into charges (load_id, org_id, label, amount_cents) values
      (l_id, org, 'Linehaul', (v.rate * 0.86)::int),
      (l_id, org, 'Fuel surcharge', v.rate - (v.rate * 0.86)::int);

    if v.drv is not null then
      insert into load_events (org_id, load_id, message, created_at)
      values (org, l_id, 'Load assigned to ' || v.drv || ' by J. Patel', least(now(), coalesce(pickup_arr, now())) - interval '19 hours');
    end if;
    if pickup_arr is not null then
      insert into load_events (org_id, load_id, message, created_at)
      values (org, l_id, v.drv || ' checked in at pickup', pickup_arr);
    end if;
    if pickup_dep is not null then
      insert into load_events (org_id, load_id, message, created_at)
      values (org, l_id, v.drv || ' departed pickup, BOL photo uploaded', pickup_dep);
    end if;
    if deliv_arr is not null then
      insert into load_events (org_id, load_id, message, created_at)
      values (org, l_id, v.drv || ' arrived at delivery', deliv_arr);
    end if;
    if deliv_dep is not null then
      insert into load_events (org_id, load_id, message, created_at)
      values (org, l_id, 'Delivered' || case when v.ref = 'CV-10455' then ', POD not received yet' else ', POD signed' end, deliv_dep);
    end if;
  end loop;

  -- The hero load from the design: exact names, charges and activity
  select id into l_id from loads where org_id = org and ref = 'CV-10482';
  update stops set name = 'Brightline DC' where load_id = l_id and seq = 1;
  update stops set name = 'Brightline Store Supply', address = '1180 Fulton Industrial Blvd, Atlanta, GA · Dock 7'
   where load_id = l_id and kind = 'delivery';
  delete from charges where load_id = l_id;
  insert into charges (load_id, org_id, label, amount_cents) values
    (l_id, org, 'Linehaul', 285000), (l_id, org, 'Fuel surcharge', 41200), (l_id, org, 'Detention (1 hr)', 7500);
  insert into load_events (org_id, load_id, message, created_at) values
    (org, l_id, 'Fuel purchase $418.60 logged from fuel card', (select arrived_at from stops where load_id = l_id and kind = 'fuel')),
    (org, l_id, 'ETA shared with Brightline Foods automatically', now() - interval '35 minutes');

  -- A month of finished, invoiced freight for the KPIs and the Billing page
  drv_names := array(select full_name from drivers where org_id = org order by full_name);
  for i in 1..34 loop
    fr := codes[1 + (i * 7) % array_length(codes, 1)];
    tod := codes[1 + (i * 11 + 5) % array_length(codes, 1)];
    if fr = tod then tod := codes[1 + (i * 11 + 6) % array_length(codes, 1)]; end if;
    select * into c_from from _city where code = fr;
    select * into c_to from _city where code = tod;
    miles := greatest(120, (miles_between(c_from.lat, c_from.lng, c_to.lat, c_to.lng) * 1.18)::int);
    rate := (miles * (2.6 + random()) * 100)::int / 100 * 100;
    days_ago := 1.5 + (i - 1) * 0.85 + random() * 0.4;
    late := (i % 17 = 0);
    deliv_arr := now() - make_interval(secs => (days_ago * 86400)::int);
    deliv_dep := deliv_arr + interval '50 minutes';
    pickup_dep := deliv_arr - make_interval(mins => (miles * 60 / 48)::int);
    pickup_arr := pickup_dep - interval '1 hour';
    select id into d_id from drivers where org_id = org and full_name = drv_names[1 + (i * 5) % array_length(drv_names, 1)];
    select id into cust_id from customers where org_id = org order by name offset (i % 11) limit 1;

    insert into loads (org_id, ref, customer_id, driver_id, status, equipment, weight_lb, miles, rate_cents, eta, created_at)
    values (org, 'CV-' || (10420 + i), cust_id, d_id, 'invoiced',
            (array['dry_van','reefer','flatbed']::equipment[])[1 + i % 3],
            28000 + (random() * 17000)::int, miles, rate, deliv_arr, pickup_arr - interval '1 day')
    returning id into l_id;
    insert into stops (load_id, org_id, seq, kind, name, city, address, lat, lng, window_start, window_end, arrived_at, departed_at) values
      (l_id, org, 1, 'pickup', 'Shipper', c_from.city, c_from.addr || ', ' || c_from.city, c_from.lat, c_from.lng,
       pickup_arr - interval '30 minutes', pickup_arr + interval '90 minutes', pickup_arr, pickup_dep),
      (l_id, org, 2, 'delivery', 'Receiver', c_to.city, c_to.addr || ', ' || c_to.city, c_to.lat, c_to.lng,
       case when late then deliv_arr - interval '4 hours' else deliv_arr - interval '30 minutes' end,
       case when late then deliv_arr - interval '2 hours' else deliv_arr + interval '1 hour' end,
       deliv_arr, deliv_dep);
    insert into charges (load_id, org_id, label, amount_cents) values
      (l_id, org, 'Linehaul', (rate * 0.86)::int), (l_id, org, 'Fuel surcharge', rate - (rate * 0.86)::int);
    insert into load_events (org_id, load_id, message, created_at) values
      (org, l_id, 'Delivered, POD signed', deliv_dep);
  end loop;

  -- Paperwork. Seeded files point at a placeholder path; real uploads land next to them.
  insert into documents (load_id, org_id, kind, storage_path, signed_by, created_at)
  select l.id, org, 'rate_con', org || '/' || l.id || '/rate_con-seed.pdf', 'Customer', l.created_at
  from loads l where l.org_id = org and l.status <> 'unassigned';
  insert into documents (load_id, org_id, kind, storage_path, created_at)
  select l.id, org, 'bol', org || '/' || l.id || '/bol-seed.jpg', s.departed_at
  from loads l join stops s on s.load_id = l.id and s.seq = 1
  where l.org_id = org and l.status in ('in_transit','at_delivery','delivered','invoiced');

  -- Invoices for delivered loads with a POD, numbered in delivery order (before the POD rows,
  -- so the invoice trigger from phase 7 finds them already there)
  insert into invoices (org_id, load_id, number, total_cents, status, issued_at, paid_at)
  select org, x.id,
         'INV-' || to_char(now(), 'YYYY') || '-' || lpad((row_number() over (order by x.done))::text, 4, '0'),
         x.total,
         case when x.done < now() - interval '12 days' then 'paid' else 'sent' end,
         x.done,
         case when x.done < now() - interval '12 days' then x.done + interval '9 days' end
  from (
    select l.id, s.departed_at as done, (select sum(amount_cents) from charges c where c.load_id = l.id) as total
    from loads l join stops s on s.load_id = l.id and s.kind = 'delivery'
    where l.org_id = org and (l.status = 'invoiced' or (l.status = 'delivered' and l.ref <> 'CV-10455'))
  ) x;

  insert into documents (load_id, org_id, kind, storage_path, signed_by, created_at)
  select l.id, org, 'pod', org || '/' || l.id || '/pod-seed.jpg', 'Receiver', s.departed_at
  from loads l join stops s on s.load_id = l.id and s.kind = 'delivery'
  where l.org_id = org and l.status in ('delivered','invoiced') and l.ref <> 'CV-10455'
  order by s.departed_at;

  -- Put every busy driver where their load says they are
  update drivers d set last_lat = s.lat + 0.01, last_lng = s.lng - 0.01, last_ping_at = now() - interval '2 minutes'
  from loads l join stops s on s.load_id = l.id
  where d.id = l.driver_id and l.org_id = org
    and ((l.status in ('assigned','at_pickup') and s.seq = 1)
      or (l.status = 'at_delivery' and s.kind = 'delivery'));

  if exists (select 1 from pg_proc where proname = 'simulate_trucks') then
    execute 'select simulate_trucks(true)';
  end if;

  drop table if exists _city;
  drop table if exists _drv;
end $$;

revoke execute on function reset_demo() from public, anon, authenticated;

-- Nightly reset at 03:00 UTC, when pg_cron is available (it is on Supabase)
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('reset-demo', '0 3 * * *', 'select public.reset_demo()');
  end if;
end $$;

select reset_demo();
