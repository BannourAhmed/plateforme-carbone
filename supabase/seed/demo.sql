-- Demo producers for trying the app: twelve fictional producers (references
-- DEMO-01 … DEMO-12), their farms, livestock for 2024–2025 and estimates.
-- Runs as the first admin, so authorship and history look like real use.
-- Creation dates are spread out so the date filters have something to show.
-- Does nothing if the demo data is already there. Names, e-mails (.example)
-- and phone numbers (555) are invented.
do $$
declare
    v_organization_id uuid;
    v_admin_id uuid;
    v_farm record;
begin
    -- The organization made by organization.sql, acting as its first admin.
    select id into v_organization_id from public.organizations where name = 'Sollio AG';
    select m.user_id into v_admin_id
    from public.memberships m
    where m.organization_id = v_organization_id and m.role = 'admin' and m.status = 'active'
    order by m.created_at
    limit 1;
    if v_organization_id is null or v_admin_id is null then
        raise exception 'run supabase/seed/organization.sql first';
    end if;
    if exists (select 1 from public.producers where reference like 'DEMO-%') then
        raise notice 'demo data already loaded';
        return;
    end if;

    -- Act as the admin: auth.uid() fills created_by and the history's author.
    perform set_config('request.jwt.claims',
        json_build_object('sub', v_admin_id, 'role', 'authenticated',
                          'email', (select email from auth.users where id = v_admin_id))::text, true);

    insert into public.producers (
        organization_id, reference, kind, status, first_name, last_name, legal_name, trade_name,
        business_number, contact_name, email, phone, address_line1, city, region, postal_code,
        joined_on, notes, created_at, updated_at
    )
    select v_organization_id, d.reference, d.kind, d.status, d.first_name, d.last_name, d.legal_name, d.trade_name,
           d.business_number, d.contact_name, d.email, d.phone, d.address, d.city, d.region, d.postal_code,
           d.joined_on, d.notes, d.created_at, d.created_at
    from (values
        ('DEMO-01', 'company', 'active', null, null, 'Ferme laitière Tremblay inc.', 'Ferme Tremblay',
         '1160000001', 'Sylvie Tremblay', 'info@fermetremblay.example', '450-555-0101',
         '1250, rang Saint-Pierre', 'Saint-Hyacinthe', 'Québec', 'J2R 1B5',
         date '2023-04-12', 'Troupeau Holstein, robot de traite depuis 2022.', timestamptz '2025-02-03 14:20-05'),
        ('DEMO-02', 'individual', 'active', 'Marie-Ève', 'Gagnon', null, null,
         null, null, 'me.gagnon@courriel.example', '819-555-0102',
         '88, chemin du Moulin', 'Victoriaville', 'Québec', 'G6P 4K2',
         date '2024-01-20', 'Vaches-veaux, pâturage en rotation.', timestamptz '2025-03-11 09:05-05'),
        ('DEMO-03', 'company', 'onboarding', null, null, 'Les Élevages Bouchard SENC', 'Élevages Bouchard',
         '1160000003', 'Martin Bouchard', 'admin@elevagesbouchard.example', '418-555-0103',
         '412, route Monseigneur-Bourget', 'Lévis', 'Québec', 'G6V 9T2',
         date '2026-09-01', 'Deux sites : maternité et engraissement.', timestamptz '2026-08-15 16:40-04'),
        ('DEMO-04', 'individual', 'prospect', 'Jean-François', 'Roy', null, null,
         null, null, 'jf.roy@courriel.example', '418-555-0104',
         '27, rang 3 Ouest', 'Alma', 'Québec', 'G8B 5V3',
         null, 'Premier contact au salon agricole de Saint-Bruno.', timestamptz '2026-10-28 11:15-04'),
        ('DEMO-05', 'company', 'active', null, null, 'Coopérative agricole du Lac', 'Coop du Lac',
         '1160000005', 'Annie Girard', 'contact@coopdulac.example', '418-555-0105',
         '900, boulevard Marcotte', 'Roberval', 'Québec', 'G8H 1Z5',
         date '2023-06-05', 'Coopérative de quatre familles, deux sites laitiers.', timestamptz '2024-11-19 10:30-05'),
        ('DEMO-06', 'individual', 'paused', 'Sophie', 'Lavoie', null, null,
         null, null, 's.lavoie@courriel.example', '418-555-0106',
         '1530, route du Fleuve', 'Rimouski', 'Québec', 'G5L 7B9',
         date '2023-09-15', 'Programme en pause pendant la relève familiale.', timestamptz '2025-01-08 13:00-05'),
        ('DEMO-07', 'company', 'active', null, null, 'Ferme avicole Côté ltée', 'Volailles Côté',
         '1160000007', 'Pierre Côté', 'pierre@volaillescote.example', '418-555-0107',
         '75, rang Saint-Gabriel', 'Sainte-Marie', 'Québec', 'G6E 3B4',
         date '2024-05-02', 'Poulets de chair, quatre poulaillers.', timestamptz '2025-05-27 15:45-04'),
        ('DEMO-08', 'individual', 'former', 'Michel', 'Bergeron', null, null,
         null, null, 'm.bergeron@courriel.example', '450-555-0108',
         '340, chemin Denison Est', 'Granby', 'Québec', 'J2H 2R6',
         date '2023-03-01', 'A quitté le programme en 2025 (vente de l’écurie).', timestamptz '2024-10-02 08:50-04'),
        ('DEMO-09', 'company', 'prospect', null, null, 'Bergerie des Monts inc.', 'Bergerie des Monts',
         '1160000009', 'Julie Simard', 'bonjour@bergeriedesmonts.example', '418-555-0109',
         '12, rang Saint-Antoine', 'Baie-Saint-Paul', 'Québec', 'G3Z 2A8',
         null, 'Intéressée par un bilan carbone pour la marque.', timestamptz '2026-11-10 10:10-05'),
        ('DEMO-10', 'company', 'onboarding', null, null, 'Ferme Pelletier et Fils inc.', 'Ferme Pelletier',
         '1160000010', 'Luc Pelletier', 'luc@fermepelletier.example', '418-555-0110',
         '2210, 1re Avenue', 'Saint-Georges', 'Québec', 'G5Y 3P4',
         date '2026-10-01', null, timestamptz '2026-09-22 14:00-04'),
        ('DEMO-11', 'individual', 'active', 'Nathalie', 'Fortin', null, null,
         null, null, 'n.fortin@courriel.example', '819-555-0111',
         '615, rang Sainte-Anne', 'Drummondville', 'Québec', 'J2B 7T5',
         date '2024-08-19', 'Chèvrerie laitière, fromagerie à la ferme.', timestamptz '2025-08-30 09:40-04'),
        ('DEMO-12', 'individual', 'prospect', 'Mathieu', 'Ouellet', null, null,
         null, null, 'mathieu.ouellet@courriel.example', '418-555-0112',
         '9, route de la Station', 'Rivière-du-Loup', 'Québec', 'G5R 4H3',
         null, 'Rappel prévu après les récoltes.', now() - interval '2 hours')
    ) as d (reference, kind, status, first_name, last_name, legal_name, trade_name, business_number,
            contact_name, email, phone, address, city, region, postal_code, joined_on, notes, created_at);

    insert into public.farms (producer_id, name, production_types, total_area_ha, city, region, postal_code, created_at, updated_at)
    select p.id, f.name, f.production_types, f.area, f.city, 'Québec', p.postal_code,
           p.created_at + interval '1 day', p.created_at + interval '1 day'
    from (values
        ('DEMO-01', 'Ferme Tremblay', array['dairy'], 210.0, 'Saint-Hyacinthe'),
        ('DEMO-02', 'Ferme Gagnon', array['beef'], 160.0, 'Victoriaville'),
        ('DEMO-03', 'Élevages Bouchard, maternité', array['swine'], 35.0, 'Lévis'),
        ('DEMO-03', 'Élevages Bouchard, engraissement', array['swine'], 48.0, 'Saint-Henri'),
        ('DEMO-04', 'Bergerie Roy', array['sheep_goats'], 75.0, 'Alma'),
        ('DEMO-05', 'Coop du Lac, Roberval', array['dairy', 'crops'], 420.0, 'Roberval'),
        ('DEMO-05', 'Coop du Lac, Saint-Prime', array['dairy'], 190.0, 'Saint-Prime'),
        ('DEMO-06', 'Ferme Lavoie', array['dairy'], 98.0, 'Rimouski'),
        ('DEMO-07', 'Volailles Côté', array['poultry'], 22.0, 'Sainte-Marie'),
        ('DEMO-08', 'Écurie Bergeron', array['other'], 30.0, 'Granby'),
        ('DEMO-09', 'Bergerie des Monts', array['sheep_goats'], 140.0, 'Baie-Saint-Paul'),
        ('DEMO-10', 'Ferme Pelletier', array['dairy', 'crops'], 175.0, 'Saint-Georges'),
        ('DEMO-11', 'Chèvrerie Fortin', array['sheep_goats'], 45.0, 'Drummondville'),
        ('DEMO-12', 'Ferme Ouellet', array['beef'], 120.0, 'Rivière-du-Loup')
    ) as f (reference, name, production_types, area, city)
    join public.producers p on p.reference = f.reference and p.organization_id = v_organization_id;

    insert into public.livestock_inventories (farm_id, year, category_code, head_count)
    select f.id, l.year, l.category_code, l.heads
    from (values
        ('Ferme Tremblay', 2024, 'dairy_cattle', 118), ('Ferme Tremblay', 2024, 'other_cattle', 92),
        ('Ferme Tremblay', 2025, 'dairy_cattle', 124), ('Ferme Tremblay', 2025, 'other_cattle', 96),
        ('Ferme Gagnon', 2024, 'other_cattle', 170), ('Ferme Gagnon', 2025, 'other_cattle', 182),
        ('Élevages Bouchard, maternité', 2025, 'swine', 1200),
        ('Élevages Bouchard, engraissement', 2025, 'swine', 3400),
        ('Bergerie Roy', 2025, 'sheep', 340), ('Bergerie Roy', 2025, 'goats', 35),
        ('Coop du Lac, Roberval', 2024, 'dairy_cattle', 280), ('Coop du Lac, Roberval', 2024, 'other_cattle', 205),
        ('Coop du Lac, Roberval', 2025, 'dairy_cattle', 290), ('Coop du Lac, Roberval', 2025, 'other_cattle', 210),
        ('Coop du Lac, Saint-Prime', 2025, 'dairy_cattle', 140), ('Coop du Lac, Saint-Prime', 2025, 'other_cattle', 100),
        ('Ferme Lavoie', 2024, 'dairy_cattle', 58), ('Ferme Lavoie', 2024, 'other_cattle', 40),
        ('Volailles Côté', 2025, 'poultry', 42000),
        ('Écurie Bergeron', 2024, 'horses', 14),
        ('Bergerie des Monts', 2025, 'sheep', 480),
        ('Ferme Pelletier', 2025, 'dairy_cattle', 86), ('Ferme Pelletier', 2025, 'other_cattle', 61),
        ('Chèvrerie Fortin', 2024, 'goats', 150), ('Chèvrerie Fortin', 2025, 'goats', 160),
        ('Ferme Ouellet', 2025, 'other_cattle', 88)
    ) as l (farm, year, category_code, heads)
    join public.farms f on f.name = l.farm and f.organization_id = v_organization_id;

    -- Estimates through the real engine, oldest year first so 2025 is the latest.
    for v_farm in
        select distinct li.farm_id, li.year
        from public.livestock_inventories li
        join public.producers p on p.id = li.producer_id
        where p.reference like 'DEMO-%'
        order by li.year, li.farm_id
    loop
        perform public.create_emission_estimate(v_farm.farm_id, v_farm.year);
    end loop;
end
$$;
