-- Read-only. Expect eight rows. Each row should have true in the passed column.
with checks as (
  select c.relname::text as item,
    c.relrowsecurity and not has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE')
    and not has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE') as passed
  from pg_class c where c.relnamespace='public'::regnamespace
    and c.relname in ('report_quotas','reports','leads','report_lines')
  union all
  select p.proname::text, not has_function_privilege('anon',p.oid,'execute')
    and not has_function_privilege('authenticated',p.oid,'execute')
    and has_function_privilege('service_role',p.oid,'execute')=(p.proname<>'report_slot')
  from pg_proc p where p.pronamespace='public'::regnamespace
    and p.proname in ('save_report','read_report','finish_report_mail','report_slot')
)
select * from checks order by item;
