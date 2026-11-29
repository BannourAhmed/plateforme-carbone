-- The two kinds of project (20261128190000): a project with partners keeps at
-- least one, a démarche volontaire has none, and public.set_project_kind
-- switches between them with the partners in the same transaction.
-- Throwaway fixtures in one transaction that rolls back at the end.
begin;

create schema test;
grant usage on schema test to authenticated, anon;

create function test.id(p_name text) returns uuid
language sql immutable as $$
    select case p_name
        when 'admin'    then 'a0000000-0000-4000-8000-000000000001'
        when 'manager'  then 'a0000000-0000-4000-8000-000000000002'
        when 'advisor'  then 'a0000000-0000-4000-8000-000000000003'
        when 'org_a'    then 'b0000000-0000-4000-8000-000000000001'
        when 'p1'       then 'c0000000-0000-4000-8000-000000000001'
        when 'p2'       then 'c0000000-0000-4000-8000-000000000002'
        when 'f1'       then 'd0000000-0000-4000-8000-000000000001'
        when 'f2'       then 'd0000000-0000-4000-8000-000000000002'
        when 'partner1' then 'e1000000-0000-4000-8000-000000000001'
        when 'partner2' then 'e1000000-0000-4000-8000-000000000002'
    end::uuid
$$;

-- A password-and-code (aal2) token of a live session, as the second-factor rule
-- (20261126120000) requires: the session row is the user's own id.
create function test.become(p_name text) returns void
language plpgsql security definer as $$
begin
    if exists (select 1 from auth.users u where u.id = test.id(p_name)) then
        insert into auth.sessions (id, user_id, created_at) values (test.id(p_name), test.id(p_name), now())
        on conflict (id) do nothing;
    end if;
    perform set_config(
        'request.jwt.claims',
        json_build_object('sub', test.id(p_name), 'role', 'authenticated', 'email', p_name || '@example.com',
                          'aal', 'aal2', 'session_id', test.id(p_name))::text,
        true
    );
end
$$;

-- The history, read with owner rights (organization-level history is for admins only).
create function test.audited(p_table text, p_record uuid, p_action text) returns integer
language sql stable security definer as $$
    select count(*)::integer from public.audit_log where table_name = p_table and record_id = p_record and action = p_action
$$;

create function test.partners_left(p_project uuid) returns integer
language sql stable security definer as $$
    select count(*)::integer from public.audit_log
    where table_name = 'project_partners' and action = 'delete' and old_data ->> 'project_id' = p_project::text
$$;

create function test.partner_rows(p_project uuid) returns integer
language sql stable security definer as $$
    select count(*)::integer from public.project_partners where project_id = p_project
$$;

grant execute on all functions in schema test to authenticated, anon;

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select test.id(u.name), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       u.name || '@example.com', now(), '{}', '{}', now(), now()
from unnest(array['admin', 'manager', 'advisor']) as u (name);

insert into public.organizations (id, name) values (test.id('org_a'), 'Test org A');
insert into public.memberships (organization_id, user_id, role) values
    (test.id('org_a'), test.id('admin'), 'admin'),
    (test.id('org_a'), test.id('manager'), 'manager'),
    (test.id('org_a'), test.id('advisor'), 'advisor');

insert into public.producers (id, organization_id, kind, first_name, last_name) values
    (test.id('p1'), test.id('org_a'), 'individual', 'Jeanne', 'Tremblay'),
    (test.id('p2'), test.id('org_a'), 'individual', 'Luc', 'Roy');
insert into public.farms (id, producer_id, name) values
    (test.id('f1'), test.id('p1'), 'Ferme Tremblay'),
    (test.id('f2'), test.id('p2'), 'Ferme Roy');
insert into public.partners (id, organization_id, name, partner_types) values
    (test.id('partner1'), test.id('org_a'), 'Laiterie du Nord', array['funder', 'processor']),
    (test.id('partner2'), test.id('org_a'), 'Vérif Carbone', array['research']);

-- Created with or without partners ------------------------------------------------------------

do $$ begin perform test.become('manager'); end $$;
set local role authenticated;
do $$
declare
    v_voluntary uuid;
    v_partnership uuid;
begin
    v_voluntary := public.create_project(
        jsonb_build_object('organization_id', test.id('org_a'), 'name', 'Démarche de la ferme Tremblay', 'kind', 'voluntary'),
        '[]'::jsonb,
        jsonb_build_array(jsonb_build_object('farm_id', test.id('f1'))));
    set constraints public.projects_need_members immediate;  -- the end-of-transaction check passes
    set constraints public.projects_need_members deferred;
    assert (select kind from public.projects where id = v_voluntary) = 'voluntary', 'the kind comes from the JSON';
    assert test.partner_rows(v_voluntary) = 0, 'a voluntary project has no partner';
    assert (select count(*) from public.project_farms where project_id = v_voluntary) = 1, 'it enrolls its farm';
    perform set_config('test.voluntary', v_voluntary::text, true);

    -- No kind given: a project with partners, as before.
    v_partnership := public.create_project(
        jsonb_build_object('organization_id', test.id('org_a'), 'name', 'Lait carboneutre'),
        jsonb_build_array(jsonb_build_object('partner_id', test.id('partner1'), 'roles', jsonb_build_array('funder'))),
        jsonb_build_array(jsonb_build_object('farm_id', test.id('f2'))));
    set constraints public.projects_need_members immediate;
    set constraints public.projects_need_members deferred;
    assert (select kind from public.projects where id = v_partnership) = 'partnership', 'the default kind is with partners';
    perform set_config('test.partnership', v_partnership::text, true);

    begin
        perform public.create_project(
            jsonb_build_object('organization_id', test.id('org_a'), 'name', 'Volontaire avec partenaire', 'kind', 'voluntary'),
            jsonb_build_array(jsonb_build_object('partner_id', test.id('partner1'))),
            jsonb_build_array(jsonb_build_object('farm_id', test.id('f1'))));
        raise exception 'a voluntary project was created with a partner';
    exception when check_violation then
        assert sqlerrm = 'a voluntary project has no partners', sqlerrm;
    end;

    begin
        perform public.create_project(
            jsonb_build_object('organization_id', test.id('org_a'), 'name', 'Sans partenaire', 'kind', 'partnership'),
            '[]'::jsonb,
            jsonb_build_array(jsonb_build_object('farm_id', test.id('f1'))));
        raise exception 'a project with partners was created without one';
    exception when check_violation then
        assert sqlerrm = 'a project needs at least one partner', sqlerrm;
    end;

    begin
        perform public.create_project(
            jsonb_build_object('organization_id', test.id('org_a'), 'name', 'Volontaire sans ferme', 'kind', 'voluntary'),
            '[]'::jsonb, '[]'::jsonb);
        raise exception 'a voluntary project was created without a farm';
    exception when check_violation then
        assert sqlerrm = 'a project needs at least one farm', sqlerrm;
    end;

    begin
        perform public.create_project(
            jsonb_build_object('organization_id', test.id('org_a'), 'name', 'Autre genre', 'kind', 'solo'),
            jsonb_build_array(jsonb_build_object('partner_id', test.id('partner1'))),
            jsonb_build_array(jsonb_build_object('farm_id', test.id('f1'))));
        raise exception 'an unknown kind was accepted';
    exception when check_violation then null;
    end;

    raise notice 'ok: projects are created with partners, or as a démarche volontaire without';
end
$$;
reset role;

-- A démarche volontaire takes no partner ------------------------------------------------------

do $$ begin perform test.become('manager'); end $$;
set local role authenticated;
do $$
declare
    v_voluntary uuid := current_setting('test.voluntary')::uuid;
    v_partnership uuid := current_setting('test.partnership')::uuid;
begin
    begin
        insert into public.project_partners (project_id, partner_id) values (v_voluntary, test.id('partner2'));
        raise exception 'a partner joined a voluntary project';
    exception when check_violation then
        assert sqlerrm = 'a voluntary project has no partners', sqlerrm;
    end;

    -- Changing the kind alone, without the partners, is refused when the transaction ends.
    begin
        update public.projects set kind = 'partnership' where id = v_voluntary;
        set constraints public.projects_need_members immediate;
        raise exception 'a project took partners on without any';
    exception when check_violation then
        assert sqlerrm = 'a project needs at least one partner', sqlerrm;
    end;
    set constraints public.projects_need_members deferred;

    begin
        update public.projects set kind = 'voluntary' where id = v_partnership;
        set constraints public.projects_need_members immediate;
        raise exception 'a project became voluntary while keeping its partners';
    exception when check_violation then
        assert sqlerrm = 'a voluntary project has no partners', sqlerrm;
    end;
    set constraints public.projects_need_members deferred;

    -- The last partner of a project with partners still stays.
    begin
        delete from public.project_partners where project_id = v_partnership;
        raise exception 'the last partner was removed';
    exception when check_violation then
        assert sqlerrm = 'a project needs at least one partner', sqlerrm;
    end;

    raise notice 'ok: a démarche volontaire takes no partner, and the kind does not change on its own';
end
$$;
reset role;

-- Switching kinds, partners along -------------------------------------------------------------

do $$ begin perform test.become('manager'); end $$;
set local role authenticated;
do $$
declare
    v_voluntary uuid := current_setting('test.voluntary')::uuid;
begin
    begin
        perform public.set_project_kind(v_voluntary, 'partnership');
        set constraints public.projects_need_members immediate;
        raise exception 'a project took partners on without naming one';
    exception when check_violation then
        assert sqlerrm = 'a project needs at least one partner', sqlerrm;
    end;
    set constraints public.projects_need_members deferred;

    perform public.set_project_kind(v_voluntary, 'partnership', jsonb_build_array(
        jsonb_build_object('partner_id', test.id('partner1'), 'roles', jsonb_build_array('funder', 'processor')),
        jsonb_build_object('partner_id', test.id('partner1'), 'roles', jsonb_build_array('funder', 'processor')),
        jsonb_build_object('partner_id', test.id('partner2'))));
    set constraints public.projects_need_members immediate;
    set constraints public.projects_need_members deferred;
    assert (select kind from public.projects where id = v_voluntary) = 'partnership', 'the project now has partners';
    assert test.partner_rows(v_voluntary) = 2, 'both partners joined, once each';
    assert (select roles from public.project_partners where project_id = v_voluntary and partner_id = test.id('partner1'))
        = array['funder', 'processor'], 'with their roles';
    assert (select roles from public.project_partners where project_id = v_voluntary and partner_id = test.id('partner2')) = '{}',
        'roles may be left out';
    assert jsonb_array_length(public.partner_portal(test.id('partner1')) -> 'projects') = 2, 'the partner''s portal shows it';

    perform public.set_project_kind(v_voluntary, 'voluntary');
    set constraints public.projects_need_members immediate;
    set constraints public.projects_need_members deferred;
    assert (select kind from public.projects where id = v_voluntary) = 'voluntary', 'back to a démarche volontaire';
    assert test.partner_rows(v_voluntary) = 0, 'its partners left';
    assert (select count(*) from public.project_farms where project_id = v_voluntary) = 1, 'its farm stays';
    assert jsonb_array_length(public.partner_portal(test.id('partner1')) -> 'projects') = 1, 'the partner''s portal no longer shows it';
    assert test.audited('projects', v_voluntary, 'update') = 2, 'each change of kind is in the history';
    assert test.partners_left(v_voluntary) = 2, 'and so is each partner leaving';

    -- Asking again for the kind it has changes nothing.
    perform public.set_project_kind(v_voluntary, 'voluntary');
    set constraints public.projects_need_members immediate;
    set constraints public.projects_need_members deferred;
    assert test.partner_rows(v_voluntary) = 0, 'still without partner';

    raise notice 'ok: set_project_kind switches kinds with the partners';
end
$$;
reset role;

-- Who may switch -------------------------------------------------------------------------------

do $$ begin perform test.become('advisor'); end $$;
set local role authenticated;
do $$
declare
    v_partnership uuid := current_setting('test.partnership')::uuid;
begin
    assert (select count(*) from public.projects where kind = 'voluntary') = 1, 'an advisor sees the kind';
    begin
        perform public.set_project_kind(v_partnership, 'voluntary');
        raise exception 'an advisor changed a project''s kind';
    exception when insufficient_privilege then null;
    end;
    assert test.partner_rows(v_partnership) = 1, 'the partners stayed';
    raise notice 'ok: only those who manage projects switch their kind';
end
$$;
reset role;

rollback;
