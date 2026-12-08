-- The server-side scripts and the edge function use the service role.
grant execute on function reset_demo() to service_role;
grant execute on function simulate_trucks(boolean) to service_role;
