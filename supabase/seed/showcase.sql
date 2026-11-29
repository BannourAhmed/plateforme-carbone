-- A small, clean data set for presenting the platform, instead of the full
-- demo (demo.sql, demo_farm_details.sql, demo_program.sql), which shows every
-- option of every list. Run after organization.sql, on an organization that
-- has no producers yet:
--
--   psql -f supabase/seed/showcase.sql
--   node scripts/showcase-documents.mjs upload     (its documents, needs the secret key)
--
-- What it holds:
--   a partner, Laiterie Boréale (funder, processor), and an external party,
--     Vérifications Agro-Carbone (type verifier), named on the project as its
--     third-party verifier;
--   two producers and three farms:
--     Daniel Lachance, Ferme Lachance: the program workbook's example
--       (plateforme.xlsx, "Ferme Test" / "Daniel" there), value for value:
--       dashboard row (Avantis, Sylvie Gagné, 100 % client, reference 2026:
--       1 791 t, 1,17 kg/kg, reports) and practices A1 and A3 with their
--       years 2027–2031 (325 t observed for 350 t estimated), each with the
--       reduction of the intensity it should bring (kg CO2e/kg lait corrigé);
--     Ferme Gendron et Fils inc., two dairy sites: Saint-Hyacinthe (plan
--       done, a lipid supplement planned, a milking robot on order) and
--       Saint-Pie (plan being written, GHG report pending);
--   one project, Lait carboneutre 2027-2031 (1 500 $ and 8 500 $ as in the
--     workbook's guide), with both partners and the three farms;
--   each farm's 2026 herd and inputs (no estimate is calculated, so the only
--     emission figures are the carbon assessments; "Nouvelle estimation" on a
--     farm calculates one);
--   three calendar events around the current week.
--
-- Names, figures, e-mails (.example) and phone numbers (555) are invented.
-- Runs as the organization's first admin; does nothing if already loaded.
do $$
declare
    v_org uuid;
    v_admin uuid;
    v_advisor uuid;
    v_partner_user uuid;
    v_lachance uuid;
    v_gendron uuid;
    v_project uuid;
    v_event uuid;
    v_monday date := date_trunc('week', now())::date;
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
    if exists (select 1 from public.producers where organization_id = v_org and reference = '2026-001') then
        raise notice 'showcase data already loaded';
        return;
    end if;
    if exists (select 1 from public.producers where organization_id = v_org) then
        raise exception 'the organization already has producers: the showcase is meant for an empty organization';
    end if;

    -- Act as the admin: authorship and history look like real use.
    perform set_config('request.jwt.claims',
        json_build_object('sub', v_admin, 'role', 'authenticated',
                          'email', (select email from auth.users where id = v_admin))::text, true);

    -- Partners (kept as they are when they already exist) -----------------------------------------
    if not exists (select 1 from public.partners where organization_id = v_org and name = 'Laiterie Boréale') then
        insert into public.partners (
            organization_id, reference, name, legal_name, partner_types, status, website, email, phone,
            contact_name, contact_title, contact_email, contact_phone, address_line1, city, region, postal_code, description
        ) values (
            v_org, 'P-001', 'Laiterie Boréale', 'Laiterie Boréale inc.', array['funder', 'processor'], 'active',
            'laiterieboreale.example', 'info@laiterieboreale.example', '450-555-0201',
            'Marie Côté', 'Directrice, développement durable', 'marie.cote@laiterieboreale.example', '450-555-0202',
            '400, boulevard Laurier', 'Saint-Hyacinthe', 'Québec', 'J2S 3T4',
            'Transformateur laitier régional. Cofinance les incitatifs des fermes qui lui livrent leur lait.');
    end if;
    if not exists (select 1 from public.external_parties where organization_id = v_org and name = 'Vérifications Agro-Carbone') then
        -- An external party, not a partner (20261128235000): an auditor, named on the project as its third-party verifier.
        insert into public.external_parties (
            organization_id, reference, name, party_types, status, website, email, phone,
            contact_name, contact_title, contact_email, address_line1, city, region, postal_code, description
        ) values (
            v_org, 'P-002', 'Vérifications Agro-Carbone', array['verifier'], 'active',
            'agrocarbone.example', 'verification@agrocarbone.example', '418-555-0203',
            'Paul Ouellet', 'Vérificateur principal', 'paul.ouellet@agrocarbone.example',
            '75, rue des Forges', 'Lévis', 'Québec', 'G6V 4R2',
            'Vérifie chaque année les preuves d’adoption et les bilans carbone déclarés.');
    end if;

    -- Producers and farms ------------------------------------------------------------------------
    insert into public.producers (
        organization_id, reference, kind, status, first_name, last_name, email, phone,
        address_line1, city, region, postal_code, joined_on, notes
    ) values (
        v_org, '2026-001', 'individual', 'active', 'Daniel', 'Lachance', 'daniel.lachance@courriel.example', '418-555-0131',
        '1280, rang Saint-Gabriel Nord', 'Sainte-Marie', 'Québec', 'G6E 3A9', date '2026-09-15',
        'Troupeau Holstein de 150 vaches. Inscrit au projet Lait carboneutre en octobre 2026.')
    returning id into v_lachance;

    insert into public.producers (
        organization_id, reference, kind, status, legal_name, trade_name, contact_name, email, phone,
        address_line1, city, region, postal_code, joined_on, notes
    ) values (
        v_org, '2026-002', 'company', 'active', 'Ferme Gendron et Fils inc.', 'Ferme Gendron', 'Martin Gendron',
        'info@fermegendron.example', '450-555-0132',
        '3150, rang Saint-Édouard', 'Saint-Hyacinthe', 'Québec', 'J2R 1B6', date '2026-10-05',
        'Entreprise familiale, deux sites laitiers : Saint-Hyacinthe et Saint-Pie (acheté en 2025).')
    returning id into v_gendron;

    insert into public.farms (
        producer_id, name, production_types, total_area_ha, address_line1, city, region, postal_code,
        latitude, longitude, average_temperature_c, wet_climate,
        cooperative, client_type, expert_agro, expert_crops, expert_dairy, decarbonization_plan, reduction_practices, notes
    ) values
        -- The workbook's row: "Ferme laitière", Avantis, Sylvie Gagné, 100 % client, plan and practices yes.
        (v_lachance, 'Ferme Lachance', array['dairy'], 240, '1280, rang Saint-Gabriel Nord', 'Sainte-Marie', 'Québec', 'G6E 3A9',
         46.4602, -71.0410, 4.5, true,
         'Avantis', 'full', 'Sylvie Gagné', null, null, 'yes', 'yes', null),
        (v_gendron, 'Ferme Gendron, Saint-Hyacinthe', array['dairy'], 210, '3150, rang Saint-Édouard', 'Saint-Hyacinthe', 'Québec', 'J2R 1B6',
         45.6050, -72.9050, 6.6, true,
         'Agiska', 'full', 'Julie Bergeron', 'Marc-André Pelletier', 'Nadia Ouellet', 'yes', 'yes',
         'Robot de traite commandé pour mars 2027.'),
        (v_gendron, 'Ferme Gendron, Saint-Pie', array['dairy'], 130, '845, rang Double', 'Saint-Pie', 'Québec', 'J0H 1W0',
         45.5050, -72.9100, 6.5, true,
         'Agiska', 'lactascan_only', 'Julie Bergeron', null, 'Nadia Ouellet', 'pending', 'pending',
         'Site acheté en 2025 ; plan de décarbonation en rédaction.');

    -- The project, its verifier, its partner and its farms -------------------------------------------
    insert into public.projects (
        organization_id, name, code, status, description, start_date, end_date, reference_year, adoption_incentive, performance_incentive, verifier_id
    )
    values (v_org, 'Lait carboneutre 2027-2031', 'LC-2027', 'active',
            'Accompagner les fermes laitières dans l’adoption de pratiques de réduction pendant cinq ans. Incitatif à l’adoption versé chaque année dès qu’au moins une pratique prévue est vérifiée ; incitatif de performance versé à la fin, proportionnellement à l’atteinte des objectifs.',
            date '2027-01-01', date '2031-12-31', 2026, 1500, 8500,
            (select id from public.external_parties where organization_id = v_org and name = 'Vérifications Agro-Carbone'))
    returning id into v_project;

    insert into public.project_partners (project_id, partner_id, roles)
    select v_project, pa.id, v.roles
    from (values ('Laiterie Boréale', array['funder', 'processor'])) as v (name, roles)
    join public.partners pa on pa.name = v.name and pa.organization_id = v_org;

    insert into public.project_farms (project_id, farm_id, status, enrolled_on)
    select v_project, f.id, 'enrolled', v.enrolled_on
    from (values
        ('Ferme Lachance', date '2026-10-01'),
        ('Ferme Gendron, Saint-Hyacinthe', date '2026-10-15'),
        ('Ferme Gendron, Saint-Pie', date '2026-10-15')
    ) as v (farm, enrolled_on)
    join public.farms f on f.name = v.farm and f.organization_id = v_org;

    -- Practices (the "Pratiques de réduction" sheet) ------------------------------------------------
    -- An actual year promotes a practice to implemented; a verified year to verified.
    insert into public.farm_practices (
        farm_id, practice_id, project_id, status, planned_year, implemented_year, duration_years,
        estimated_reduction_t, estimated_reduction_pct, follow_up, cost_level, subsidy, performance_eligible,
        estimated_reduction_kg_per_kg_milk
    )
    select f.id, pr.id, v_project, v.status, v.planned, v.implemented, v.duration, v.t, v.pct, v.follow_up, v.cost, v.subsidy, v.perf, v.milk
    from (values
        -- The workbook's two rows, value for value, plus the reduction of the intensity in kg CO2e per kg of
        -- corrected milk: A1 at equal production (1,17 × 50 ÷ 1 791 = 0,033), A3 and A7 (health, a milking
        -- robot) more than that, as they also raise production.
        ('Ferme Lachance', 'A1', 'planned', 2027, 2027, 5, 50::numeric, 4::numeric, 'pending', 'low', 'no', 'yes', 0.033::numeric),
        ('Ferme Lachance', 'A3', 'planned', 2028, 2029, 4, 25, 2, 'pending', 'medium', 'no', 'yes', 0.04),
        ('Ferme Gendron, Saint-Hyacinthe', 'A2', 'planned', 2027, null, 5, 40, 3, 'yes', 'medium', 'yes', null, 0.032),
        ('Ferme Gendron, Saint-Hyacinthe', 'A7', 'in_progress', 2027, null, 5, 30, 2, 'yes', 'high', 'pending', null, 0.055),
        ('Ferme Gendron, Saint-Pie', 'V6', 'planned', 2027, null, 5, 15, 2, 'pending', 'low', 'no', null, 0.025)
    ) as v (farm, code, status, planned, implemented, duration, t, pct, follow_up, cost, subsidy, perf, milk)
    join public.farms f on f.name = v.farm and f.organization_id = v_org
    join public.practices pr on pr.code = v.code and pr.organization_id = v_org;

    -- The workbook's years 2027–2031: observed reduction, proof and the advisor's verification
    -- (the adoption incentive's eligibility follows from them, NA before the practice is in place).
    insert into public.farm_practice_years (farm_practice_id, year, reduction_t, reduction_pct, proof_received, advisor_verified)
    select fp.id, v.year, v.t, v.pct, v.proof, v.verified
    from (values
        ('A1', 2027, 50::numeric, 4::numeric, 'yes', 'yes'),
        ('A1', 2028, 50, 4, 'yes', 'yes'),
        ('A1', 2029, 50, 4, 'yes', 'yes'),
        ('A1', 2030, 50, 4, 'yes', 'yes'),
        ('A1', 2031, 50, 4, 'yes', 'yes'),
        ('A3', 2027, null, null, 'no', 'no'),
        ('A3', 2028, 0, 0, 'no', 'no'),
        ('A3', 2029, 25, 2, 'yes', 'yes'),
        ('A3', 2030, 25, 2, 'yes', 'yes'),
        ('A3', 2031, 25, 2, 'yes', 'yes')
    ) as v (code, year, t, pct, proof, verified)
    join public.practices pr on pr.code = v.code and pr.organization_id = v_org
    join public.farm_practices fp on fp.practice_id = pr.id
    join public.farms f on f.id = fp.farm_id and f.name = 'Ferme Lachance' and f.organization_id = v_org;

    insert into public.farm_practice_notes (farm_practice_id, body)
    select fp.id, v.body
    from (values
        ('Ferme Lachance', 'A1', 'Ration revue avec la nutritionniste : plus de fourrages de première coupe, concentrés ajustés.'),
        ('Ferme Lachance', 'A3', 'Mise en œuvre reportée d’un an : rénovation de l’étable en 2028.'),
        ('Ferme Gendron, Saint-Hyacinthe', 'A7', 'Robot de traite commandé : installation prévue en mars 2027.'),
        ('Ferme Gendron, Saint-Pie', 'V6', 'À confirmer avec le plan de décarbonation : vider la fosse avant les chaleurs.')
    ) as v (farm, code, body)
    join public.farms f on f.name = v.farm and f.organization_id = v_org
    join public.practices pr on pr.code = v.code and pr.organization_id = v_org
    join public.farm_practices fp on fp.farm_id = f.id and fp.practice_id = pr.id;

    -- Carbon assessments ("Bilan carbone - Réf" and "Bilans carbone - Projet") ---------------------------
    insert into public.farm_carbon_assessments (farm_id, kind, year, collection_year, total_t_co2e, intensity_kg_per_kg_milk, report_status)
    select f.id, v.kind, v.year, v.collection, v.total, v.intensity, v.report
    from (values
        -- The workbook's row: reference 2026, then the 2027 and 2028 reports not received yet.
        ('Ferme Lachance', 'reference', 2026, 2026, 1791::numeric, 1.17::numeric, 'yes'),
        ('Ferme Lachance', 'follow_up', 2027, 2027, null, null, 'no'),
        ('Ferme Lachance', 'follow_up', 2028, null, null, null, 'no'),
        ('Ferme Gendron, Saint-Hyacinthe', 'reference', 2026, 2026, 1320, 1.05, 'yes'),
        ('Ferme Gendron, Saint-Pie', 'reference', 2026, 2026, 730, 1.24, 'pending')
    ) as v (farm, kind, year, collection, total, intensity, report)
    join public.farms f on f.name = v.farm and f.organization_id = v_org;

    -- Herds and inputs of 2026, the reference year --------------------------------------------------------
    insert into public.livestock_inventories (farm_id, year, category_code, head_count, manure_system)
    select f.id, 2026, v.category, v.heads, v.system
    from (values
        ('Ferme Lachance', 'dairy_cattle', 150, 'liquid_slurry_crust'),
        ('Ferme Lachance', 'other_cattle', 110, 'deep_bedding'),
        ('Ferme Gendron, Saint-Hyacinthe', 'dairy_cattle', 120, 'liquid_slurry_crust'),
        ('Ferme Gendron, Saint-Hyacinthe', 'other_cattle', 90, 'deep_bedding'),
        ('Ferme Gendron, Saint-Pie', 'dairy_cattle', 60, 'liquid_slurry_crust'),
        ('Ferme Gendron, Saint-Pie', 'other_cattle', 45, 'solid_storage')
    ) as v (farm, category, heads, system)
    join public.farms f on f.name = v.farm and f.organization_id = v_org;

    insert into public.farm_inputs (farm_id, year, synthetic_n_kg, organic_n_kg, urea_t, limestone_t, dolomite_t, diesel_l, gasoline_l, propane_l)
    select f.id, 2026, v.synthetic_n, v.organic_n, v.urea, v.limestone, v.dolomite, v.diesel, v.gasoline, v.propane
    from (values
        ('Ferme Lachance', 11000, 4500, 3, 30, 0, 21000, 0, 2600),
        ('Ferme Gendron, Saint-Hyacinthe', 9200, 3800, 2, 25, 0, 17000, 0, 2200),
        ('Ferme Gendron, Saint-Pie', 4800, 1900, 0, 12, 0, 9500, 0, 1100)
    ) as v (farm, synthetic_n, organic_n, urea, limestone, dolomite, diesel, gasoline, propane)
    join public.farms f on f.name = v.farm and f.organization_id = v_org;

    -- The advisor follows the Gendron farms, when the organization has one ----------------------------------
    select m.user_id into v_advisor
    from public.memberships m
    where m.organization_id = v_org and m.role = 'advisor' and m.status = 'active'
    order by m.created_at
    limit 1;
    if v_advisor is not null then
        insert into public.producer_assignments (producer_id, user_id) values (v_gendron, v_advisor);
    end if;

    -- Three events around the current week (Quebec time) ----------------------------------------------------
    insert into public.calendar_events (organization_id, title, event_type, status, starts_at, ends_at, producer_id, farm_id, location, description)
    select v_org, 'Visite de la Ferme Lachance', 'farm_visit', 'completed',
           ((v_monday + 1) + time '09:30') at time zone 'America/Toronto', ((v_monday + 1) + time '11:30') at time zone 'America/Toronto',
           f.producer_id, f.id, '1280, rang Saint-Gabriel Nord, Sainte-Marie',
           'Tour de l’étable avec Daniel et Sylvie Gagné : point de départ des pratiques A1 et A3.'
    from public.farms f where f.organization_id = v_org and f.name = 'Ferme Lachance'
    returning id into v_event;
    insert into public.calendar_event_members (event_id, user_id) values (v_event, v_admin);

    insert into public.calendar_events (organization_id, title, event_type, status, starts_at, ends_at, producer_id, farm_id, location, description)
    select v_org, 'Plan de décarbonation de Saint-Pie avec Martin Gendron', 'producer_meeting', 'scheduled',
           ((v_monday + 8) + time '10:00') at time zone 'America/Toronto', ((v_monday + 8) + time '11:30') at time zone 'America/Toronto',
           f.producer_id, f.id, '845, rang Double, Saint-Pie',
           'Revoir le plan en rédaction et confirmer la pratique V6 (vider la fosse plus souvent).'
    from public.farms f where f.organization_id = v_org and f.name = 'Ferme Gendron, Saint-Pie'
    returning id into v_event;
    insert into public.calendar_event_members (event_id, user_id)
    select v_event, u from unnest(array[v_admin, v_advisor]) as u where u is not null;

    insert into public.calendar_events (organization_id, title, event_type, status, starts_at, ends_at, location, description)
    values (v_org, 'Comité du projet Lait carboneutre', 'client_meeting', 'confirmed',
            ((v_monday + 10) + time '13:30') at time zone 'America/Toronto', ((v_monday + 10) + time '15:00') at time zone 'America/Toronto',
            'En ligne', 'Point sur les inscriptions et les bilans de référence 2026 avec Laiterie Boréale.')
    returning id into v_event;
    select m.user_id into v_partner_user
    from public.memberships m
    join public.partners pa on pa.id = m.partner_id
    where m.organization_id = v_org and m.role = 'partner' and m.status = 'active' and pa.name = 'Laiterie Boréale'
    order by m.created_at
    limit 1;
    insert into public.calendar_event_members (event_id, user_id)
    select v_event, u from unnest(array[v_admin, v_partner_user]) as u where u is not null;

    raise notice 'showcase loaded: % producers, % farms, % projects, % partners, % farm practices',
        (select count(*) from public.producers where organization_id = v_org),
        (select count(*) from public.farms where organization_id = v_org),
        (select count(*) from public.projects where organization_id = v_org),
        (select count(*) from public.partners where organization_id = v_org),
        (select count(*) from public.farm_practices where organization_id = v_org);
end
$$;
