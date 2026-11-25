-- Contact people of the demo producers (run after demo.sql): the owners of
-- the partnerships and companies with their shares, successors, a manager,
-- an accountant, an agronomist. Names, e-mails (.example) and phone numbers
-- (555) are invented.
--
-- On a database where the contact names were moved over from the old
-- producers.contact_name (migration 20261124230000), those contacts get
-- their role and details and the others are added. Does nothing once loaded.
-- Runs as the first admin, so authorship and history look like real use.
do $$
declare
    v_organization_id uuid;
    v_admin_id uuid;
begin
    select id into v_organization_id from public.organizations where name = 'Sollio AG';
    select m.user_id into v_admin_id
    from public.memberships m
    where m.organization_id = v_organization_id and m.role = 'admin' and m.status = 'active'
    order by m.created_at
    limit 1;
    if not exists (select 1 from public.producers where organization_id = v_organization_id and reference like 'DEMO-%') then
        raise exception 'run supabase/seed/demo.sql first';
    end if;
    if exists (
        select 1 from public.producer_contacts pc join public.producers p on p.id = pc.producer_id
        where p.organization_id = v_organization_id and p.reference = 'DEMO-01' and pc.full_name = 'Olivier Tremblay'
    ) then
        raise notice 'demo contacts already loaded';
        return;
    end if;

    perform set_config('request.jwt.claims',
        json_build_object('sub', v_admin_id, 'role', 'authenticated',
                          'email', (select email from auth.users where id = v_admin_id))::text, true);

    create temporary table demo_contact (
        reference text, full_name text, role text, share numeric, email text, phone text, is_primary boolean, notes text
    ) on commit drop;

    insert into demo_contact values
        ('DEMO-01', 'Sylvie Tremblay', 'owner', 60, 'sylvie@fermetremblay.example', '450-555-0121', true, null),
        ('DEMO-01', 'Olivier Tremblay', 'owner', 40, 'olivier@fermetremblay.example', '450-555-0122', false,
         'Fils de Sylvie, associé depuis 2024. Prendra la gestion du troupeau.'),
        ('DEMO-01', 'Karine Morin', 'accountant', null, 'kmorin@cpa-maskoutains.example', '450-555-0190', false,
         'Envoie les états financiers en mars.'),
        ('DEMO-02', 'Étienne Gagnon', 'family', null, null, '819-555-0132', false, 'Conjoint de Marie-Ève, s''occupe des champs.'),
        ('DEMO-03', 'Martin Bouchard', 'owner', 50, 'martin@elevagesbouchard.example', '418-555-0123', true, null),
        ('DEMO-03', 'Lucie Bouchard', 'owner', 50, 'lucie@elevagesbouchard.example', '418-555-0133', false,
         'Responsable du site d''engraissement.'),
        ('DEMO-05', 'Annie Girard', 'manager', null, 'contact@coopdulac.example', '418-555-0105', true,
         'Directrice générale de la coopérative.'),
        ('DEMO-05', 'Simon Tremblay', 'agronomist', null, 's.tremblay@agro-lac.example', '418-555-0195', false,
         'Agronome du PAEF des deux sites.'),
        ('DEMO-06', 'Émile Lavoie', 'successor', null, 'emile.lavoie@courriel.example', '418-555-0136', false,
         'Relève : reprend la ferme de sa mère.'),
        ('DEMO-07', 'Pierre Côté', 'owner', 100, 'pierre@volaillescote.example', '418-555-0107', true, null),
        ('DEMO-07', 'Mélanie Roy', 'employee', null, null, '418-555-0147', false, 'Gérante des poulaillers, tient les registres.'),
        ('DEMO-09', 'Julie Simard', 'owner', null, 'bonjour@bergeriedesmonts.example', '418-555-0109', true, null),
        ('DEMO-10', 'Luc Pelletier', 'owner', 70, 'luc@fermepelletier.example', '418-555-0110', true, null),
        ('DEMO-10', 'Gabriel Pelletier', 'owner', 30, 'gabriel@fermepelletier.example', '418-555-0140', false,
         'Relève, actionnaire depuis 2025.');

    -- Names already on file get their details.
    update public.producer_contacts pc
    set role = d.role, ownership_share = d.share, email = d.email, phone = d.phone, notes = d.notes
    from demo_contact d
    join public.producers p on p.organization_id = v_organization_id and p.reference = d.reference
    where pc.producer_id = p.id and pc.full_name = d.full_name;

    -- The others are added, a few days after their producer.
    insert into public.producer_contacts (
        producer_id, full_name, role, ownership_share, email, phone, is_primary, notes, created_at, updated_at
    )
    select p.id, d.full_name, d.role, d.share, d.email, d.phone, d.is_primary, d.notes,
           least(p.created_at + interval '3 days', now()), least(p.created_at + interval '3 days', now())
    from demo_contact d
    join public.producers p on p.organization_id = v_organization_id and p.reference = d.reference
    where not exists (select 1 from public.producer_contacts pc where pc.producer_id = p.id and pc.full_name = d.full_name);
end
$$;
