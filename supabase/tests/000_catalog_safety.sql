-- Safety net over the whole schema, so a future migration cannot quietly
-- expose something: every public table has RLS on, and anon can neither
-- touch a table nor execute an app function.
begin;

do $$
declare
    v_found text;
begin
    select string_agg(c.relname, ', ') into v_found
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity;
    assert v_found is null, format('RLS is off on: %s', v_found);

    select string_agg(c.relname, ', ') into v_found
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm')
      and (has_table_privilege('anon', c.oid, 'select')
           or has_table_privilege('anon', c.oid, 'insert')
           or has_table_privilege('anon', c.oid, 'update')
           or has_table_privilege('anon', c.oid, 'delete'));
    assert v_found is null, format('anon has privileges on: %s', v_found);

    select string_agg(p.oid::regprocedure::text, ', ') into v_found
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'authz', 'private')
      and p.proname <> 'rls_auto_enable'  -- Supabase's own event-trigger function
      and has_function_privilege('anon', p.oid, 'execute');
    assert v_found is null, format('anon can execute: %s', v_found);

    -- private.* holds secrets (temporary password hashes): no API role touches it.
    select string_agg(c.relname, ', ') into v_found
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'private' and c.relkind in ('r', 'p', 'v', 'm')
      and (has_table_privilege('anon', c.oid, 'select') or has_table_privilege('authenticated', c.oid, 'select'));
    assert v_found is null, format('API roles can read private tables: %s', v_found);

    raise notice 'ok: RLS everywhere, nothing granted to anon, private schema closed';
end
$$;

rollback;
