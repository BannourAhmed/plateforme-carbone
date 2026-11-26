-- An operator of the console (console/): someone who runs the platform for
-- every organization. Create the account first (Supabase dashboard →
-- Authentication → Add user, "Auto Confirm User" on), then run:
--
--   psql -v email=prenom.nom@example.com -f supabase/seed/operator.sql
--
-- The account needs no organization. At its first sign-in to the console it
-- sets up its authenticator app. To take the console away:
--   update private.operators set active = false where user_id = (select id from auth.users where email = '…');
-- Safe to run again.

\if :{?email}
\else
    \set email ''
\endif

select set_config('seed.operator_email', :'email', false) \g /dev/null

do $$
declare
    v_email text := lower(btrim(current_setting('seed.operator_email')));
    v_user_id uuid;
begin
    if v_email = '' then
        raise exception 'pass the operator''s e-mail: psql -v email=... -f supabase/seed/operator.sql';
    end if;

    select id into v_user_id from auth.users where lower(email) = v_email;
    if v_user_id is null then
        raise exception 'create % in Supabase Authentication first', v_email;
    end if;

    insert into private.operators (user_id) values (v_user_id)
    on conflict (user_id) do update set active = true;

    raise notice '% is an operator of the console', v_email;
end
$$;
