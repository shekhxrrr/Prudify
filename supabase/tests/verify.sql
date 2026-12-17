-- Read-only, safe for the SQL Editor. Expect six rows, all true/false/false.
select relname, relrowsecurity as rls,
 has_table_privilege('anon',oid,'select') as anon_read,
 has_table_privilege('authenticated',oid,'select') as authenticated_read
from pg_class where relnamespace='public'::regnamespace
and relname in ('reports','report_lines','leads','request_windows','llm_days','llm_reservations')
order by relname;

-- Expect three rows, all false/false/true.
select proname,has_function_privilege('anon',oid,'execute') as anon_execute,
 has_function_privilege('authenticated',oid,'execute') as authenticated_execute,
 has_function_privilege('service_role',oid,'execute') as server_execute
from pg_proc where pronamespace='public'::regnamespace
and proname in ('take_request','reserve_llm','settle_llm');
