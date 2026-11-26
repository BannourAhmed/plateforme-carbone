-- Files the showcase documents (supabase/seed/showcase.sql) once their PDFs are
-- in Storage (node scripts/showcase-documents.mjs upload), as the
-- organization's first admin, and shares the two final GHG reports with the
-- project's partners. The preliminary report stays with the team. Stops
-- without filing anything if a file is missing. Safe to run again.
do $$
declare
    v_org uuid;
    v_admin uuid;
    v_missing text;
    v_added integer;
    v_shared integer;
begin
    select id into v_org from public.organizations where name = 'Sollio AG';
    select m.user_id into v_admin
    from public.memberships m
    where m.organization_id = v_org and m.role = 'admin' and m.status = 'active'
    order by m.created_at
    limit 1;
    if v_org is null or v_admin is null then
        raise exception 'run supabase/seed/organization.sql first';
    end if;
    if not exists (select 1 from public.producers where organization_id = v_org and reference = '2026-001') then
        raise exception 'run supabase/seed/showcase.sql first';
    end if;

    perform set_config('request.jwt.claims',
        json_build_object('sub', v_admin, 'role', 'authenticated',
                          'email', (select email from auth.users where id = v_admin))::text, true);

    if to_regclass('pg_temp.showcase_documents') is not null then
        drop table pg_temp.showcase_documents;
    end if;
    create temp table showcase_documents on commit drop as
    select v.*, p.id as producer_id, f.id as farm_id, fp.id as farm_practice_id,
           (select o.name
            from storage.objects o
            where o.bucket_id = 'private'
              and o.name like v_org || '/producers/' || p.id || '/%'
              and split_part(o.name, '/', 5) = v.file
              and split_part(o.name, '/', 6) = ''
            order by o.created_at desc
            limit 1) as file_path
    from (values
        ('rapport-ges-2026-ferme-lachance.pdf', '2026-001', 'Ferme Lachance', null, 'ghg_report', date '2026-11-16',
         'Rapport GES 2026 — Ferme Lachance', 'Bilan de référence du projet Lait carboneutre : 1 791 t CO₂e, 1,17 kg CO₂e/kg de lait.', true),
        ('plan-decarbonation-ferme-lachance.pdf', '2026-001', 'Ferme Lachance', null, 'decarbonization_plan', date '2026-11-20',
         'Plan de décarbonation 2027-2031 — Ferme Lachance', 'Pratiques retenues : A1 en 2027 et A3 en 2028.', false),
        ('engagement-lait-carboneutre-lachance.pdf', '2026-001', null, null, 'contract', date '2026-10-01',
         'Engagement de participation — Lait carboneutre 2027-2031', 'Signé à l’inscription au projet.', false),
        ('rapport-ges-2026-ferme-gendron-saint-hyacinthe.pdf', '2026-002', 'Ferme Gendron, Saint-Hyacinthe', null, 'ghg_report', date '2026-11-10',
         'Rapport GES 2026 — Ferme Gendron, Saint-Hyacinthe', 'Bilan de référence du projet Lait carboneutre : 1 320 t CO₂e, 1,05 kg CO₂e/kg de lait.', true),
        ('plan-decarbonation-ferme-gendron-saint-hyacinthe.pdf', '2026-002', 'Ferme Gendron, Saint-Hyacinthe', null, 'decarbonization_plan', date '2026-11-18',
         'Plan de décarbonation 2027-2031 — Ferme Gendron, Saint-Hyacinthe', 'Pratiques retenues : A2 (lipides) et A7 (robot de traite), dès 2027.', false),
        ('soumission-robot-traite-gendron.pdf', '2026-002', 'Ferme Gendron, Saint-Hyacinthe', 'A7', 'invoice', date '2026-11-12',
         'Soumission — robot de traite', 'Commande confirmée ; mise en service prévue en mars 2027, subvention en attente.', false),
        ('rapport-ges-2026-ferme-gendron-saint-pie-preliminaire.pdf', '2026-002', 'Ferme Gendron, Saint-Pie', null, 'ghg_report', date '2026-11-24',
         'Rapport GES 2026 — Ferme Gendron, Saint-Pie (préliminaire)', 'Version à valider avec la ferme : le rapport est encore « en attente ».', false)
    ) as v (file, producer, farm, practice, category, document_date, title, description, share)
    join public.producers p on p.organization_id = v_org and p.reference = v.producer
    left join public.farms f on f.producer_id = p.id and f.name = v.farm
    left join public.practices pr on pr.organization_id = v_org and pr.code = v.practice
    left join public.farm_practices fp on fp.farm_id = f.id and fp.practice_id = pr.id;

    if (select count(*) from showcase_documents) <> 7 then
        raise exception 'the showcase producers or farms are not all there';
    end if;
    select string_agg(file, ', ') into v_missing from showcase_documents where file_path is null;
    if v_missing is not null then
        raise exception 'not in Storage yet (node scripts/showcase-documents.mjs upload): %', v_missing;
    end if;

    insert into public.documents (id, producer_id, farm_id, farm_practice_id, category, title, description, document_date,
                                  file_path, file_name, mime_type)
    select split_part(s.file_path, '/', 4)::uuid, s.producer_id, s.farm_id, s.farm_practice_id, s.category, s.title, s.description,
           s.document_date, s.file_path, s.file, 'application/pdf'
    from showcase_documents s
    where not exists (select 1 from public.documents d where d.producer_id = s.producer_id and d.title = s.title)
    order by s.document_date;
    get diagnostics v_added = row_count;

    -- One statement: each partner's users get one notification.
    insert into public.document_shares (document_id, partner_id)
    select distinct d.id, pp.partner_id
    from showcase_documents s
    join public.documents d on d.producer_id = s.producer_id and d.title = s.title
    join public.project_farms pf on pf.farm_id = d.farm_id and pf.status <> 'withdrawn'
    join public.project_partners pp on pp.project_id = pf.project_id
    where s.share
      and not exists (select 1 from public.document_shares x where x.document_id = d.id and x.partner_id = pp.partner_id);
    get diagnostics v_shared = row_count;

    raise notice 'showcase documents: % filed, % shares', v_added, v_shared;
end
$$;
