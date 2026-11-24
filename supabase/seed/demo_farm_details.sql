-- Second part of the demo (after demo.sql): what the whole-farm engine needs
-- (climate, manure systems, yearly inputs), estimates recalculated with it,
-- and a few weeks of calendar events. Runs as the first admin. Each part is
-- skipped when it was already loaded. All values are invented but plausible
-- for Quebec farms (mean annual temperatures from the nearest climate normals).

do $$
declare
    v_organization_id uuid;
    v_admin_id uuid;
    v_farm record;
    v_monday date := date_trunc('week', now())::date;
begin
    -- The organization made by organization.sql, acting as its first admin.
    select id into v_organization_id from public.organizations where name = 'Sollio AG';
    select m.user_id into v_admin_id
    from public.memberships m
    where m.organization_id = v_organization_id and m.role = 'admin' and m.status = 'active'
    order by m.created_at
    limit 1;
    if v_organization_id is null or v_admin_id is null then
        raise exception 'run supabase/seed/organization.sql and demo.sql first';
    end if;
    if not exists (select 1 from public.producers where reference like 'DEMO-%') then
        raise exception 'run supabase/seed/demo.sql first';
    end if;

    perform set_config('request.jwt.claims',
        json_build_object('sub', v_admin_id, 'role', 'authenticated',
                          'email', (select email from auth.users where id = v_admin_id))::text, true);

    -- Climate and position of each farm ------------------------------------------------
    update public.farms f set
        average_temperature_c = c.temperature,
        wet_climate = true,
        latitude = c.latitude,
        longitude = c.longitude
    from (values
        ('Ferme Tremblay', 6.6, 45.6307, -72.9567),
        ('Ferme Gagnon', 5.4, 46.0571, -71.9579),
        ('Élevages Bouchard, maternité', 5.0, 46.8032, -71.1779),
        ('Élevages Bouchard, engraissement', 5.0, 46.6930, -71.0610),
        ('Bergerie Roy', 2.8, 48.5506, -71.6491),
        ('Coop du Lac, Roberval', 2.6, 48.5167, -72.2244),
        ('Coop du Lac, Saint-Prime', 2.5, 48.5867, -72.3353),
        ('Ferme Lavoie', 3.9, 48.4490, -68.5240),
        ('Volailles Côté', 4.5, 46.4419, -71.0144),
        ('Écurie Bergeron', 6.3, 45.4001, -72.7333),
        ('Bergerie des Monts', 3.6, 47.4415, -70.4995),
        ('Ferme Pelletier', 4.3, 46.1176, -70.6709),
        ('Chèvrerie Fortin', 6.0, 45.8833, -72.4833),
        ('Ferme Ouellet', 3.8, 47.8288, -69.5366)
    ) as c (name, temperature, latitude, longitude)
    where f.name = c.name and f.organization_id = v_organization_id and f.average_temperature_c is null;

    -- Manure systems that fit each herd; the maternity unit raises sows -----------------
    if not exists (
        select 1 from public.livestock_inventories li join public.farms f on f.id = li.farm_id
        where f.name = 'Élevages Bouchard, maternité' and li.category_code = 'breeding_swine'
    ) then
        update public.livestock_inventories li set category_code = 'breeding_swine', head_count = 620, manure_system = 'liquid_slurry'
        from public.farms f
        where f.id = li.farm_id and f.name = 'Élevages Bouchard, maternité' and li.category_code = 'swine';

        update public.livestock_inventories li set manure_system = m.system
        from public.farms f, (values
            ('Ferme Tremblay', 'dairy_cattle', 'liquid_slurry_crust'),
            ('Ferme Tremblay', 'other_cattle', 'deep_bedding'),
            ('Ferme Gagnon', 'other_cattle', 'pasture'),
            ('Élevages Bouchard, engraissement', 'swine', 'pit_storage'),
            ('Bergerie Roy', 'sheep', 'pasture'),
            ('Bergerie Roy', 'goats', 'deep_bedding'),
            ('Coop du Lac, Roberval', 'other_cattle', 'solid_storage'),
            ('Coop du Lac, Saint-Prime', 'dairy_cattle', 'anaerobic_digester'),
            ('Ferme Lavoie', 'other_cattle', 'pasture'),
            ('Écurie Bergeron', 'horses', 'solid_storage'),
            ('Bergerie des Monts', 'sheep', 'pasture'),
            ('Ferme Pelletier', 'other_cattle', 'deep_bedding'),
            ('Chèvrerie Fortin', 'goats', 'deep_bedding'),
            ('Ferme Ouellet', 'other_cattle', 'pasture')
        ) as m (farm, category, system)
        where f.id = li.farm_id and f.name = m.farm and li.category_code = m.category;

        insert into public.livestock_inventories (farm_id, year, category_code, head_count, manure_system)
        select f.id, 2025, 'laying_hens', 18000, 'poultry_no_litter'
        from public.farms f where f.name = 'Volailles Côté' and f.organization_id = v_organization_id;
    end if;

    -- Fertilisers, amendments and fuels ------------------------------------------------
    insert into public.farm_inputs (farm_id, year, synthetic_n_kg, organic_n_kg, urea_t, limestone_t, dolomite_t, diesel_l, gasoline_l, propane_l)
    select f.id, i.year, i.synthetic_n, i.organic_n, i.urea, i.limestone, i.dolomite, i.diesel, i.gasoline, i.propane
    from (values
        ('Ferme Tremblay', 2024, 9800, 0, 0, 25, 0, 17500, 0, 2200),
        ('Ferme Tremblay', 2025, 9500, 4200, 4, 30, 0, 18000, 0, 2500),
        ('Ferme Gagnon', 2025, 3200, 0, 0, 15, 0, 9000, 600, 0),
        ('Élevages Bouchard, maternité', 2025, 0, 0, 0, 0, 0, 2500, 0, 9000),
        ('Élevages Bouchard, engraissement', 2025, 1800, 6500, 0, 0, 0, 4000, 0, 12000),
        ('Coop du Lac, Roberval', 2025, 21000, 8000, 10, 60, 20, 42000, 3000, 6000),
        ('Coop du Lac, Saint-Prime', 2025, 7500, 3000, 2, 20, 0, 15000, 0, 1800),
        ('Volailles Côté', 2025, 0, 0, 0, 0, 0, 3000, 0, 38000),
        ('Bergerie des Monts', 2025, 0, 1200, 0, 8, 0, 4500, 400, 0),
        ('Ferme Pelletier', 2025, 6000, 2500, 0, 20, 5, 12000, 0, 1500)
    ) as i (farm, year, synthetic_n, organic_n, urea, limestone, dolomite, diesel, gasoline, propane)
    join public.farms f on f.name = i.farm and f.organization_id = v_organization_id
    on conflict (farm_id, year) do nothing;

    -- Estimates with the whole-farm engine; each replaces the earlier one -------------
    if not exists (
        select 1 from public.emission_estimates e join public.producers p on p.id = e.producer_id
        where p.reference like 'DEMO-%' and e.method_code = 'ipcc2006_tier1_farm'
    ) then
        for v_farm in
            select farm_id, year from (
                select li.farm_id, li.year from public.livestock_inventories li
                join public.producers p on p.id = li.producer_id where p.reference like 'DEMO-%'
                union
                select fi.farm_id, fi.year from public.farm_inputs fi
                join public.producers p on p.id = fi.producer_id where p.reference like 'DEMO-%'
            ) as years
            order by year, farm_id
        loop
            perform public.create_emission_estimate(v_farm.farm_id, v_farm.year);
        end loop;
    end if;

    -- Two weeks of calendar, starting last Monday ---------------------------------------
    if not exists (select 1 from public.calendar_events where organization_id = v_organization_id) then
        with planned (title, event_type, status, day, start_time, hours, all_day, farm, location, description) as (
            values
                ('Bilan carbone 2025 avec la famille Tremblay', 'producer_meeting', 'completed', 0, time '09:30', 1.5, false, 'Ferme Tremblay', null, 'Présenter l’estimation 2025 et les pistes de réduction (gestion du lisier, fertilisation).'),
                ('Visite de l’étable et de la fosse', 'farm_visit', 'completed', 1, time '13:30', 2.5, false, 'Ferme Gagnon', '2150, rang 7, Victoriaville', null),
                ('Saisie des intrants 2025', 'data_collection', 'completed', 2, time '10:00', 2, false, 'Coop du Lac, Roberval', null, 'Factures d’engrais, de chaux et de carburant.'),
                ('Réunion d’équipe', 'internal', 'confirmed', 3, time '08:30', 1, false, null, 'Bureau de Saint-Hyacinthe', null),
                ('Mise à jour du dossier Bouchard', 'report_review', 'scheduled', 4, time '14:00', 1.5, false, 'Élevages Bouchard, engraissement', null, 'Vérifier le passage de la maternité en truies reproductrices.'),
                ('Rencontre avec la Coop du Lac', 'client_meeting', 'confirmed', 7, time '10:00', 2, false, 'Coop du Lac, Roberval', 'Salle du conseil, Roberval', 'Programme de réduction pour les membres.'),
                ('Tournée Saguenay–Lac-Saint-Jean', 'farm_visit', 'scheduled', 8, time '08:00', 9, false, 'Bergerie Roy', 'Alma, Roberval, Saint-Prime', null),
                ('Formation : méthodes du GIEC niveau 1', 'training', 'confirmed', 9, time '13:00', 3, false, null, 'En ligne', 'Facteurs d’émission, fumier, sols agricoles.'),
                ('Congé', 'out_of_office', 'confirmed', 10, time '00:00', 0, true, null, null, null),
                ('Appel : nouveau prospect', 'producer_meeting', 'scheduled', 11, time '11:00', 0.5, false, 'Ferme Ouellet', null, null),
                ('Collecte des données de la bergerie', 'data_collection', 'scheduled', 14, time '09:00', 3, false, 'Bergerie des Monts', null, null)
        ),
        created as (
            insert into public.calendar_events (organization_id, title, event_type, status, starts_at, ends_at, all_day, producer_id, farm_id, location, description)
            select v_organization_id, p.title, p.event_type, p.status,
                   -- Local (Quebec) times; an all-day event ends at the next midnight.
                   ((v_monday + p.day) + p.start_time) at time zone 'America/Toronto',
                   case when p.all_day then ((v_monday + p.day + 1)::timestamp) at time zone 'America/Toronto'
                        else ((v_monday + p.day) + p.start_time) at time zone 'America/Toronto' + make_interval(mins => (p.hours * 60)::int) end,
                   p.all_day, f.producer_id, f.id, p.location, p.description
            from planned p
            left join public.farms f on f.name = p.farm and f.organization_id = v_organization_id
            returning id
        )
        insert into public.calendar_event_members (event_id, user_id)
        select id, v_admin_id from created;
    end if;

    -- A welcome in each member's notifications -----------------------------------------
    insert into public.notifications (user_id, organization_id, kind, data, link)
    select m.user_id, m.organization_id, 'welcome', jsonb_build_object('organization_name', o.name), '/'
    from public.memberships m
    join public.organizations o on o.id = m.organization_id
    where m.organization_id = v_organization_id and m.status = 'active'
      and not exists (select 1 from public.notifications n where n.user_id = m.user_id and n.kind = 'welcome');
end
$$;
