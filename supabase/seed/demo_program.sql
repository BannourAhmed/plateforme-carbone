-- Demo data for the decarbonization program, after demo.sql and
-- demo_farm_details.sql. It follows the program's workbook (plateforme.xlsx)
-- and uses every option of its lists, so each screen has something to show:
--
--   the workbook's own example, Ferme Test (Daniel), value for value:
--     dashboard row (Avantis, Sylvie Gagné, 100 % client, reference 2026:
--     1 791 t, 1,17 kg/kg, reports) and its two practices A1 and A3 with
--     their years 2027–2031 (325 t observed for 350 t estimated);
--   five partners (funder, processor, public body, research, advisory,
--     cooperative; one inactive) and two external parties: an auditor, named
--     on three projects as their third-party verifier, and a laboratory;
--   four projects: active (2027–2031, 1 500 $ and 8 500 $ as in the guide),
--     planned, completed (a pilot with its final results) and cancelled;
--   farm enrollments enrolled, withdrawn and completed (one site of a
--     two-site producer only, both sites of another);
--   a handover: Ferme Lavoie, withdrawn from its project during the family
--     succession, taken over by Sophie Lavoie's son on 15 November 2026, with
--     its data and its enrollment;
--   practices in every progress state, with every yes / no / pending value,
--     every cost level, a field practice with its fields and area, and one
--     without project;
--   farms whose "Pratiques de réduction" is yes, pending, no and not answered;
--   reference and yearly carbon assessments, reports yes / no / pending.
--
-- Names, people, figures and e-mails (.example) are invented. Runs as the
-- organization's first admin; does nothing if it was already loaded.
do $$
declare
    v_org uuid;
    v_admin uuid;
    v_daniel uuid;
    v_gabriel uuid;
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
    if not exists (select 1 from public.producers where organization_id = v_org and reference = 'DEMO-01') then
        raise exception 'run supabase/seed/demo.sql and demo_farm_details.sql first';
    end if;
    if exists (select 1 from public.partners where organization_id = v_org and reference = 'DEMO-P01') then
        raise notice 'program demo data already loaded';
        return;
    end if;

    -- Act as the admin: authorship and history look like real use.
    perform set_config('request.jwt.claims',
        json_build_object('sub', v_admin, 'role', 'authenticated',
                          'email', (select email from auth.users where id = v_admin))::text, true);

    -- The workbook's example: Ferme Test, producer Daniel ------------------------------------------
    insert into public.producers (organization_id, reference, kind, status, first_name, city, region, postal_code, joined_on, notes)
    values (v_org, 'DEMO-13', 'individual', 'active', 'Daniel', 'Saint-Hyacinthe', 'Québec', 'J2R 1A1', date '2026-09-15',
            'La ferme d’exemple du fichier du programme (onglets « Tableau de bord » et « Pratiques de réduction »).')
    returning id into v_daniel;
    insert into public.farms (producer_id, name, production_types, total_area_ha, city, region, wet_climate, average_temperature_c)
    values (v_daniel, 'Ferme Test', array['dairy'], 150, 'Saint-Hyacinthe', 'Québec', true, 6.6);

    -- A field practice, to show the "Champs" and "Superficie" columns (the guide's are all herd or manure).
    insert into public.practices (organization_id, code, name, description, color, sort_order, scope)
    values (v_org, 'C1', 'Implanter des cultures de couverture',
            'Semer une culture après la récolte pour couvrir le sol l’hiver : elle retient l’azote et stocke du carbone dans le sol. Pratique de démonstration, ajoutée au catalogue par les données fictives.',
            '#4d6b1d', 90, 'fields')
    on conflict (organization_id, code) do nothing;

    -- The program's view of each farm (the "Tableau de bord" columns) -----------------------------------
    update public.farms f set
        address_line1 = d.address,
        cooperative = d.coop,
        client_type = d.client_type,
        expert_agro = d.agro,
        expert_crops = d.crops,
        expert_dairy = d.dairy,
        decarbonization_plan = d.plan,
        reduction_practices = d.practices,
        notes = coalesce(d.comment, f.notes)
    from (values
        ('Ferme Test', null::text, 'Avantis', 'full', 'Sylvie Gagné', null::text, null::text, 'yes', 'yes', null::text),
        ('Ferme Tremblay', '1250, rang Saint-Pierre', 'Avantis', 'full', 'Julie Bergeron', 'Marc-André Pelletier', 'Nadia Ouellet', 'yes', 'yes',
         'Robot de traite depuis 2022 ; ration suivie de près. A terminé le projet pilote en 2025.'),
        ('Coop du Lac, Roberval', '900, boulevard Marcotte', 'Agiska', 'lactascan_only', 'Éric Lapointe', 'Éric Lapointe', 'Karine Dufour', 'pending', 'pending',
         'Plan de décarbonation en rédaction ; pratiques à confirmer à l’assemblée de janvier.'),
        ('Coop du Lac, Saint-Prime', '44, rang Saint-Paul', 'Agiska', 'paef_only', null, 'Éric Lapointe', 'Karine Dufour', 'no', 'yes',
         'Client seulement pour le PAEF ; Bovaer abandonné faute de subvention.'),
        ('Ferme Lavoie', '1530, route du Fleuve', 'Novago', 'full', null, null, 'Nadia Ouellet', 'no', 'no',
         'Retirée du projet pendant la relève familiale.'),
        ('Ferme Pelletier', '2210, 1re Avenue', 'Novago', 'paef_only', 'Julie Bergeron', 'Simon Gauthier', null, 'pending', null,
         'Inscrite en novembre ; la question des pratiques reste à poser.'),
        ('Élevages Bouchard, engraissement', '18, rang de la Montagne', 'Avantis', 'full', 'Julie Bergeron', null, null, 'yes', 'yes',
         'Fosse vidée deux fois par an ; essai de vidanges plus fréquentes en 2027.'),
        ('Ferme Gagnon', '88, chemin du Moulin', 'Agiska', 'full', 'Éric Lapointe', 'Simon Gauthier', null, 'pending', 'yes', null),
        ('Chèvrerie Fortin', '615, rang Sainte-Anne', 'Novago', 'full', 'Julie Bergeron', null, 'Nadia Ouellet', 'yes', 'yes',
         'Projet pilote terminé ; résultats meilleurs que prévu.')
    ) as d (farm, address, coop, client_type, agro, crops, dairy, plan, practices, comment)
    where f.name = d.farm and f.organization_id = v_org;

    -- Partners ---------------------------------------------------------------------------------------
    insert into public.partners (
        organization_id, reference, name, legal_name, partner_types, status, website, email, phone,
        contact_name, contact_title, contact_email, contact_phone, address_line1, city, region, postal_code, description
    ) values
        (v_org, 'DEMO-P01', 'Laiterie Boréale', 'Laiterie Boréale inc.', array['funder', 'processor'], 'active',
         'laiterieboreale.example', 'info@laiterieboreale.example', '450-555-0201',
         'Marie Côté', 'Directrice, développement durable', 'marie.cote@laiterieboreale.example', '450-555-0202',
         '400, boulevard Laurier', 'Saint-Hyacinthe', 'Québec', 'J2S 3T4',
         'Transformateur laitier régional. Cofinance les incitatifs des fermes qui lui livrent leur lait.'),
        (v_org, 'DEMO-P03', 'Fonds Terre & Climat', null, array['funder', 'government'], 'active',
         'terreetclimat.example', 'programmes@terreetclimat.example', '418-555-0204',
         'Hélène Morin', 'Chargée de programme', 'helene.morin@terreetclimat.example', null,
         '1000, route de l’Église', 'Québec', 'Québec', 'G1V 3V9',
         'Programme public qui finance les pratiques de réduction et les projets pilotes.'),
        (v_org, 'DEMO-P04', 'Laboratoire Sol-Vivant', null, array['research'], 'active',
         'solvivant.example', null, '819-555-0205',
         'Amélie Roy', 'Chercheuse en agroenvironnement', 'amelie.roy@solvivant.example', null,
         '2500, boulevard de l’Université', 'Sherbrooke', 'Québec', 'J1K 2R1',
         'Mesure l’effet des pratiques au champ (cultures de couverture, gestion des effluents).'),
        (v_org, 'DEMO-P05', 'Services-conseils Horizon', null, array['advisory', 'other'], 'active',
         null, 'bonjour@horizon-conseils.example', '819-555-0206',
         'François Leclerc', 'Agronome', null, null,
         null, 'Drummondville', 'Québec', null,
         'Accompagne les fermes dans la mise en œuvre de leur plan de décarbonation.'),
        (v_org, 'DEMO-P06', 'Coopérative des Moulins', null, array['cooperative'], 'inactive',
         null, null, null, null, null, null, null, null, 'Victoriaville', 'Québec', null,
         'Ancien partenaire, inactif depuis 2025.');

    -- External parties: outside organizations that are not partners (20261128235000). The auditor is
    -- named on the projects it verifies below, never one of their partners.
    insert into public.external_parties (
        organization_id, reference, name, party_types, status, website, email, phone,
        contact_name, contact_title, contact_email, address_line1, city, region, postal_code, description
    ) values
        (v_org, 'DEMO-E01', 'Vérifications Agro-Carbone', array['verifier'], 'active',
         'agrocarbone.example', 'verification@agrocarbone.example', '418-555-0203',
         'Paul Ouellet', 'Vérificateur principal', 'paul.ouellet@agrocarbone.example',
         '75, rue des Forges', 'Lévis', 'Québec', 'G6V 4R2',
         'Vérifie chaque année les preuves d’adoption et les bilans carbone déclarés.'),
        (v_org, 'DEMO-E02', 'Laboratoire Agro-Analyses', array['laboratory'], 'active',
         'agroanalyses.example', 'labo@agroanalyses.example', '450-555-0207',
         'Sophie Tanguay', 'Responsable des analyses', 'sophie.tanguay@agroanalyses.example',
         '1200, rue des Érables', 'Saint-Hyacinthe', 'Québec', 'J2S 8E3',
         'Analyses de sols, de fourrages et de fumiers pour les fermes du programme.');

    -- Projects, each with its partners and farms ----------------------------------------------------------
    insert into public.projects (organization_id, name, code, status, description, start_date, end_date, reference_year, adoption_incentive, performance_incentive, notes)
    values
        (v_org, 'Lait carboneutre 2027-2031', 'LC-2027', 'active',
         'Accompagner les fermes laitières dans l’adoption de pratiques de réduction pendant cinq ans. Incitatif à l’adoption versé chaque année dès qu’au moins une pratique prévue est vérifiée ; incitatif de performance versé à la fin, proportionnellement à l’atteinte des objectifs.',
         date '2027-01-01', date '2031-12-31', 2026, 1500, 8500, null),
        (v_org, 'Effluents et cultures 2027-2029', 'EC-2027', 'planned',
         'Gestion des effluents d’élevage et couverture des sols.', date '2027-01-01', date '2029-12-31', 2026, 1000, 5000, null),
        (v_org, 'Projet pilote laitier 2024-2025', 'PP-2024', 'completed',
         'Premier essai du programme sur deux fermes.', date '2024-01-01', date '2025-12-31', 2023, 1000, 4000,
         'Résultats présentés en janvier 2026.'),
        (v_org, 'Biométhanisation collective', 'BM-2026', 'cancelled',
         'Étude d’un biométhaniseur partagé.', date '2026-04-01', date '2028-03-31', null, null, null,
         'Annulé : coûts trop élevés pour le volume de lisier disponible.');

    -- A démarche volontaire: an independent farm asks for the service itself, without partner (and without
    -- a partner's incentives).
    insert into public.projects (organization_id, name, code, kind, status, description, start_date, end_date, reference_year)
    values (v_org, 'Démarche volontaire, Ferme Ouellet', 'DV-2027', 'voluntary', 'active',
            'La ferme a demandé le service d’elle-même : bilan de référence, plan de décarbonation et suivi de ses pratiques, sans partenaire.',
            date '2027-01-01', date '2029-12-31', 2026);

    insert into public.project_partners (project_id, partner_id, roles)
    select pj.id, pa.id, v.roles
    from (values
        ('LC-2027', 'DEMO-P01', array['funder', 'processor']),
        ('LC-2027', 'DEMO-P03', array['funder', 'government']),
        ('EC-2027', 'DEMO-P03', array['funder']), ('EC-2027', 'DEMO-P04', array['research']),
        ('PP-2024', 'DEMO-P05', array['advisory']),
        ('BM-2026', 'DEMO-P05', array['advisory'])
    ) as v (project, partner, roles)
    join public.projects pj on pj.code = v.project and pj.organization_id = v_org
    join public.partners pa on pa.reference = v.partner and pa.organization_id = v_org;

    -- The projects the verifier verifies.
    update public.projects
    set verifier_id = (select id from public.external_parties where organization_id = v_org and reference = 'DEMO-E01')
    where organization_id = v_org and code in ('LC-2027', 'EC-2027', 'PP-2024');

    insert into public.project_farms (project_id, farm_id, status, enrolled_on, notes)
    select pj.id, f.id, v.status, v.enrolled_on, v.notes
    from (values
        ('LC-2027', 'Ferme Test', 'enrolled', date '2026-10-01', null::text),
        ('LC-2027', 'Ferme Tremblay', 'enrolled', date '2026-10-15', null),
        ('LC-2027', 'Coop du Lac, Roberval', 'enrolled', date '2026-11-01', 'Site principal de la coopérative.'),
        ('LC-2027', 'Coop du Lac, Saint-Prime', 'enrolled', date '2026-11-01', 'Deuxième site, inscrit avec le premier.'),
        ('LC-2027', 'Ferme Lavoie', 'withdrawn', date '2026-10-20', 'Retirée pendant la relève familiale.'),
        ('LC-2027', 'Ferme Pelletier', 'enrolled', date '2026-11-10', null),
        -- Élevages Bouchard enrolls its finishing site; the farrowing site stays out.
        ('EC-2027', 'Élevages Bouchard, engraissement', 'enrolled', date '2026-11-05', 'Le site de maternité n’est pas inscrit.'),
        ('EC-2027', 'Ferme Gagnon', 'enrolled', date '2026-11-05', null),
        ('PP-2024', 'Ferme Tremblay', 'completed', date '2023-11-20', null),
        ('PP-2024', 'Chèvrerie Fortin', 'completed', date '2023-11-20', null),
        ('BM-2026', 'Coop du Lac, Roberval', 'withdrawn', date '2026-03-15', null),
        ('DV-2027', 'Ferme Ouellet', 'enrolled', date '2026-11-20', 'Venue d’elle-même, sans partenaire.')
    ) as v (project, farm, status, enrolled_on, notes)
    join public.projects pj on pj.code = v.project and pj.organization_id = v_org
    join public.farms f on f.name = v.farm and f.organization_id = v_org;

    -- Practices (the "Pratiques de réduction" columns) -------------------------------------------------------
    -- An actual year promotes a practice to implemented; a verified year to verified (see the rules migration).
    insert into public.farm_practices (
        farm_id, practice_id, project_id, status, planned_year, implemented_year, duration_years, fields, area_ha,
        estimated_reduction_t, estimated_reduction_pct, follow_up, cost_level, subsidy, performance_eligible,
        estimated_reduction_kg_per_kg_milk, estimated_reduction_kg_per_kg_meat
    )
    select f.id, pr.id, pj.id, v.status, v.planned, v.implemented, v.duration, v.fields, v.area,
           v.t, v.pct, v.follow_up, v.cost, v.subsidy, v.perf, v.milk, v.meat
    from (values
        -- The workbook's two rows, value for value, plus the reduction of the intensity (kg CO2e per kg of
        -- corrected milk; per kg of meat on the beef farm): A1 at equal production, 1,17 × 50 ÷ 1 791 = 0,033;
        -- A3 and A7 (health, milkings) more than that, as they also raise production.
        ('Ferme Test', 'A1', 'LC-2027', 'planned', 2027, 2027, 5, null::text, null::numeric, 50::numeric, 4::numeric, 'pending', 'low', 'no', 'yes', 0.033::numeric, null::numeric),
        ('Ferme Test', 'A3', 'LC-2027', 'planned', 2028, 2029, 4, null, null, 25, 2, 'pending', 'medium', 'no', 'yes', 0.04, null),
        -- Ferme Tremblay: a lipid supplement under way, more milkings started, Bovaer planned.
        ('Ferme Tremblay', 'A2', 'LC-2027', 'planned', 2027, 2027, 5, null, null, 40, 3.5, 'yes', 'medium', 'yes', 'pending', 0.042, null),
        ('Ferme Tremblay', 'A7', 'LC-2027', 'in_progress', 2027, null, 5, null, null, 30, 2.5, 'yes', 'high', 'pending', null, 0.06, null),
        ('Ferme Tremblay', 'A8', 'LC-2027', 'planned', 2028, null, 4, null, null, 90, 8, 'yes', 'high', 'pending', null, 0.094, null),
        -- The finished pilot.
        ('Ferme Tremblay', 'A4', 'PP-2024', 'planned', 2024, 2024, 2, null, null, 20, 2, 'yes', 'low', 'no', 'yes', 0.021, null),
        ('Chèvrerie Fortin', 'A1', 'PP-2024', 'planned', 2024, 2024, 2, null, null, 12, 3, 'yes', 'low', 'yes', 'yes', 0.042, null),
        -- Coop du Lac: one site still deciding, the other gave up Bovaer and optimises its ration.
        ('Coop du Lac, Roberval', 'A6', 'LC-2027', 'planned', 2027, null, 5, null, null, 15, 1, 'pending', 'low', 'pending', null, 0.008, null),
        ('Coop du Lac, Roberval', 'C1', 'LC-2027', 'planned', 2027, null, 5, 'Champs 4, 7 et 12', 38.5, 22, 1, 'yes', 'medium', 'yes', null, 0.011, null),
        ('Coop du Lac, Saint-Prime', 'A8', 'LC-2027', 'abandoned', 2027, null, 5, null, null, 60, 6, 'no', 'high', 'no', 'no', 0.062, null),
        ('Coop du Lac, Saint-Prime', 'A1', 'LC-2027', 'planned', 2027, 2027, 5, null, null, 18, 1.6, 'yes', 'low', 'no', 'pending', 0.019, null),
        -- Manure and fields.
        ('Élevages Bouchard, engraissement', 'V6', 'EC-2027', 'planned', 2027, null, 3, null, null, 35, 3, 'yes', 'medium', 'yes', null, null, null),
        ('Ferme Gagnon', 'C1', 'EC-2027', 'planned', 2028, null, 2, 'Prairies du rang 2', 24, 15, 2, 'pending', 'low', 'pending', null, null, 0.39),
        -- Without project: followed all the same, no incentive.
        ('Ferme Gagnon', 'A6', null, 'in_progress', 2026, null, 3, null, null, 8, 1, 'yes', 'low', 'no', null, null, 0.21)
    ) as v (farm, code, project, status, planned, implemented, duration, fields, area, t, pct, follow_up, cost, subsidy, perf, milk, meat)
    join public.farms f on f.name = v.farm and f.organization_id = v_org
    join public.practices pr on pr.code = v.code and pr.organization_id = v_org
    left join public.projects pj on pj.code = v.project and pj.organization_id = v_org;

    -- Year by year: the observed reduction, the proof and the advisor's verification. The adoption
    -- incentive's eligibility follows from them (NA before the practice is in place).
    insert into public.farm_practice_years (farm_practice_id, year, reduction_t, reduction_pct, proof_received, advisor_verified, notes)
    select fp.id, v.year, v.t, v.pct, v.proof, v.verified, v.notes
    from (values
        ('Ferme Test', 'A1', 2027, 50::numeric, 4::numeric, 'yes', 'yes', null::text),
        ('Ferme Test', 'A1', 2028, 50, 4, 'yes', 'yes', null),
        ('Ferme Test', 'A1', 2029, 50, 4, 'yes', 'yes', null),
        ('Ferme Test', 'A1', 2030, 50, 4, 'yes', 'yes', null),
        ('Ferme Test', 'A1', 2031, 50, 4, 'yes', 'yes', null),
        ('Ferme Test', 'A3', 2027, null, null, 'no', 'no', null),
        ('Ferme Test', 'A3', 2028, 0, 0, 'no', 'no', null),
        ('Ferme Test', 'A3', 2029, 25, 2, 'yes', 'yes', null),
        ('Ferme Test', 'A3', 2030, 25, 2, 'yes', 'yes', null),
        ('Ferme Test', 'A3', 2031, 25, 2, 'yes', 'yes', null),
        ('Ferme Tremblay', 'A2', 2027, 38, 3.3, 'yes', 'yes', null),
        ('Ferme Tremblay', 'A2', 2028, 41, 3.6, 'yes', 'pending', 'Visite de vérification prévue en janvier.'),
        ('Ferme Tremblay', 'A2', 2029, null, null, 'pending', null, null),
        ('Ferme Tremblay', 'A4', 2024, 18, 1.9, 'yes', 'yes', null),
        ('Ferme Tremblay', 'A4', 2025, 22, 2.3, 'yes', 'yes', null),
        ('Chèvrerie Fortin', 'A1', 2024, 13, 3.2, 'yes', 'yes', null),
        ('Chèvrerie Fortin', 'A1', 2025, 15, 3.7, 'yes', 'yes', 'Au-delà de l’objectif.'),
        ('Coop du Lac, Saint-Prime', 'A1', 2027, 12, 1.1, 'yes', 'no', 'Ration non conforme à la visite de vérification : à reprendre en 2028.'),
        ('Coop du Lac, Saint-Prime', 'A8', 2027, null, null, 'no', 'no', 'Pratique abandonnée en cours d’année.')
    ) as v (farm, code, year, t, pct, proof, verified, notes)
    join public.farms f on f.name = v.farm and f.organization_id = v_org
    join public.practices pr on pr.code = v.code and pr.organization_id = v_org
    join public.farm_practices fp on fp.farm_id = f.id and fp.practice_id = pr.id;

    insert into public.farm_practice_notes (farm_practice_id, body)
    select fp.id, v.body
    from (values
        ('Ferme Test', 'A1', 'Ration revue avec la nutritionniste : plus de fourrages de première coupe, concentrés ajustés.'),
        ('Ferme Test', 'A1', 'Preuve 2027 reçue (analyse de ration et relevés de production).'),
        ('Ferme Test', 'A3', 'Mise en œuvre reportée d’un an : rénovation de l’étable en 2028.'),
        ('Ferme Tremblay', 'A8', 'Soumission demandée pour le Bovaer ; attendre la réponse du Fonds Terre & Climat avant de commander.'),
        ('Coop du Lac, Saint-Prime', 'A8', 'Abandon décidé en assemblée : coût trop élevé sans subvention.'),
        ('Coop du Lac, Roberval', 'C1', 'Semis de seigle d’automne prévu après le maïs-ensilage.')
    ) as v (farm, code, body)
    join public.farms f on f.name = v.farm and f.organization_id = v_org
    join public.practices pr on pr.code = v.code and pr.organization_id = v_org
    join public.farm_practices fp on fp.farm_id = f.id and fp.practice_id = pr.id;

    -- Carbon assessments: the reference, then one per project year ---------------------------------------------
    insert into public.farm_carbon_assessments (
        farm_id, kind, year, collection_year, total_t_co2e, intensity_kg_per_kg_milk, intensity_kg_per_kg_meat, report_status, notes
    )
    select f.id, v.kind, v.year, v.collection, v.total, v.intensity, v.meat, v.report, v.notes
    from (values
        -- The workbook's row: reference 2026, then the 2027 and 2028 reports not received yet.
        ('Ferme Test', 'reference', 2026, 2026, 1791::numeric, 1.17::numeric, null::numeric, 'yes', null::text),
        ('Ferme Test', 'follow_up', 2027, 2027, null, null, null, 'no', null),
        ('Ferme Test', 'follow_up', 2028, null, null, null, null, 'no', null),
        ('Ferme Tremblay', 'reference', 2023, 2024, 1010, 1.08, null, 'yes', 'Référence du projet pilote.'),
        ('Ferme Tremblay', 'follow_up', 2024, 2025, 985, 1.04, null, 'yes', null),
        ('Ferme Tremblay', 'follow_up', 2025, 2026, 962, 1.01, null, 'yes', null),
        ('Ferme Tremblay', 'reference', 2026, 2026, 952, 0.99, null, 'yes', 'Référence du projet Lait carboneutre.'),
        ('Ferme Tremblay', 'follow_up', 2027, 2027, 918, 0.95, null, 'pending', 'Rapport en révision chez le vérificateur.'),
        ('Coop du Lac, Roberval', 'reference', 2026, 2026, 2380, 1.21, null, 'pending', null),
        ('Coop du Lac, Saint-Prime', 'reference', 2026, 2026, 1105, 1.15, null, 'yes', null),
        ('Ferme Lavoie', 'reference', 2026, 2026, 640, 1.32, null, 'no', null),
        ('Ferme Pelletier', 'reference', 2026, 2026, null, null, null, 'pending', 'Données de 2026 en cours de collecte.'),
        ('Élevages Bouchard, engraissement', 'reference', 2026, 2026, 3120, null, null, 'yes', 'Ferme porcine : pas d’intensité par kg de lait.'),
        ('Chèvrerie Fortin', 'reference', 2023, 2024, 410, 1.45, null, 'yes', null),
        ('Chèvrerie Fortin', 'follow_up', 2024, 2025, 396, 1.38, null, 'yes', null),
        ('Chèvrerie Fortin', 'follow_up', 2025, 2026, 381, 1.31, null, 'yes', null),
        -- A beef farm: its intensity is per kg of meat.
        ('Ferme Gagnon', 'reference', 2026, 2026, 820, null, 21.4, 'yes', 'Bovins de boucherie : intensité par kg de viande.')
    ) as v (farm, kind, year, collection, total, intensity, meat, report, notes)
    join public.farms f on f.name = v.farm and f.organization_id = v_org;

    -- A handover: the next generation takes Ferme Lavoie over, with its data and enrollment --------------
    insert into public.producers (organization_id, reference, kind, status, first_name, last_name, city, region, postal_code, joined_on, notes)
    values (v_org, 'DEMO-14', 'individual', 'onboarding', 'Gabriel', 'Lavoie', 'Rimouski', 'Québec', 'G5L 1A1', date '2026-11-15',
            'Relève de Sophie Lavoie : a repris la ferme familiale le 15 novembre 2026.')
    returning id into v_gabriel;
    perform public.transfer_farm(
        (select id from public.farms where organization_id = v_org and name = 'Ferme Lavoie'),
        v_gabriel, date '2026-11-15', 'succession',
        'Sophie Lavoie cède la ferme à son fils Gabriel. La réinscription au projet Lait carboneutre sera discutée en 2027.');

    raise notice 'program demo data loaded: % partners, % projects, % farm practices',
        (select count(*) from public.partners where organization_id = v_org),
        (select count(*) from public.projects where organization_id = v_org),
        (select count(*) from public.farm_practices where organization_id = v_org);
end
$$;
