-- One-time setup of a new project: the organization and its first admin.
-- Create the admin's account first (Supabase dashboard → Authentication →
-- Add user, "Auto Confirm User" on), then run:
--
--   psql -v admin_email=prenom.nom@example.com -f supabase/seed/organization.sql
--
-- Optional: -v organization='Another name' (default: Sollio AG) and
-- -v admin_name='First Last'. Safe to run again.

\if :{?admin_email}
\else
    \set admin_email ''
\endif
\if :{?organization}
\else
    \set organization 'Sollio AG'
\endif
\if :{?admin_name}
\else
    \set admin_name ''
\endif

select set_config('seed.admin_email', :'admin_email', false),
       set_config('seed.organization', :'organization', false),
       set_config('seed.admin_name', :'admin_name', false) \g /dev/null

do $$
declare
    v_email text := lower(btrim(current_setting('seed.admin_email')));
    v_organization_name text := btrim(current_setting('seed.organization'));
    v_admin_name text := nullif(btrim(current_setting('seed.admin_name')), '');
    v_user_id uuid;
    v_organization_id uuid;
begin
    if v_email = '' then
        raise exception 'pass the first admin''s e-mail: psql -v admin_email=... -f supabase/seed/organization.sql';
    end if;

    select id into v_user_id from auth.users where lower(email) = v_email;
    if v_user_id is null then
        raise exception 'create % in Supabase Authentication first', v_email;
    end if;

    select id into v_organization_id from public.organizations where name = v_organization_name;
    if v_organization_id is null then
        insert into public.organizations (name, country_code)
        values (v_organization_name, 'CA')
        returning id into v_organization_id;
    end if;

    insert into public.memberships (organization_id, user_id, role)
    values (v_organization_id, v_user_id, 'admin')
    on conflict (organization_id, user_id) do update set role = 'admin', status = 'active';

    if v_admin_name is not null then
        update public.profiles set full_name = v_admin_name where id = v_user_id and full_name is null;
    end if;

    raise notice '% is an admin of %', v_email, v_organization_name;
end
$$;
