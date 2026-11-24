import { useMemo } from 'react';
import { useGetList, type RaRecord } from 'react-admin';
import type { ClientType, EligibilityState, TriState } from '../domain';
import type { FarmPractice } from '../farmPractices/incentives';
import { yearsBetween } from '../lib/format';

export type Farm = RaRecord & {
    producer_id: string;
    name: string;
    address_line1: string | null;
    city: string | null;
    production_types: string[] | null;
    cooperative: string | null;
    client_type: ClientType | null;
    expert_agro: string | null;
    expert_crops: string | null;
    expert_dairy: string | null;
    decarbonization_plan: TriState | null;
    reduction_practices: TriState | null;
    notes: string | null;
};
export type Producer = RaRecord & { display_name: string };
export type Assessment = RaRecord & {
    farm_id: string;
    kind: 'reference' | 'follow_up';
    year: number;
    collection_year: number | null;
    total_t_co2e: number | string | null;
    intensity_kg_per_kg_milk: number | string | null;
    report_status: TriState | null;
};
export type Project = RaRecord & {
    name: string;
    code: string | null;
    status: string;
    start_date: string | null;
    end_date: string | null;
    adoption_incentive: number | string | null;
    performance_incentive: number | string | null;
    producers?: { producer_id: string; status: string }[];
};

/** A farm's carbon assessments: its latest reference, and one per year followed. */
export type FarmAssessments = { reference?: Assessment; years: Map<number, Assessment> };
/** A farm and its practices in the project: the "Pratiques de réduction" rows down to its total row. */
export type FarmGroup = { farm: Farm; practices: FarmPractice[] };

export const ALL_PROJECTS = 'all';
const NONE: never[] = [];
const NO_ASSESSMENTS: FarmAssessments = { years: new Map() };
const MANY = { pagination: { page: 1, perPage: 5000 } };

/** Practices in code order (A1, A2 … A10, B1), as the program lists them. */
const byCode = (a: FarmPractice, b: FarmPractice) =>
    (a.practice?.code ?? '').localeCompare(b.practice?.code ?? '', 'fr', { numeric: true }) || String(a.created_at).localeCompare(String(b.created_at));

export const practiceYear = (practice: FarmPractice, year: number) => (practice.years ?? []).find((row) => row.year === year);

/** The adoption incentive's eligibility for a year; NA before the practice was in place. */
export const eligibilityOf = (practice: FarmPractice, year: number): EligibilityState | null =>
    practiceYear(practice, year)?.adoption_eligible ?? (practice.implemented_year != null && year < practice.implemented_year ? 'na' : null);

/** Field practices only use "Champs" and "Superficie"; the others show NA. */
export const isFieldPractice = (practice: FarmPractice) => practice.practice?.scope === 'fields';

/**
 * What "Suivi du programme" shows: the farms of one project (or every farm
 * the program follows), their assessments and their practices, and the
 * years the project's columns cover.
 */
export const useTracking = (projectId: string) => {
    const projects = useGetList<Project>('projects', { ...MANY, sort: { field: 'start_date', order: 'DESC' } });
    const farms = useGetList<Farm>('farms', { ...MANY, sort: { field: 'name', order: 'ASC' } });
    const producers = useGetList<Producer>('producers', { ...MANY, sort: { field: 'display_name', order: 'ASC' } });
    const assessments = useGetList<Assessment>('farm_carbon_assessments', { ...MANY, sort: { field: 'year', order: 'ASC' } });
    const practices = useGetList<FarmPractice>('farm_practices', { ...MANY, sort: { field: 'created_at', order: 'ASC' } });

    const projectList = projects.data ?? NONE;
    // The active project first, as the workbook follows one project.
    const selectedId = projectId || projectList.find((project) => project.status === 'active')?.id?.toString() || ALL_PROJECTS;
    const project = projectList.find((entry) => String(entry.id) === selectedId) ?? null;

    const farmRows = farms.data ?? NONE;
    const producerRows = producers.data ?? NONE;
    const assessmentRows = assessments.data ?? NONE;
    const practiceRows = practices.data ?? NONE;
    const derived = useMemo(() => {
        const names = new Map(producerRows.map((producer) => [String(producer.id), producer.display_name]));
        const byFarm = new Map<string, FarmAssessments>();
        for (const row of assessmentRows) {
            const entry = byFarm.get(row.farm_id) ?? { years: new Map<number, Assessment>() };
            if (row.kind === 'reference') {
                if (!entry.reference || row.year > entry.reference.year) entry.reference = row;
            } else {
                entry.years.set(row.year, row);
            }
            byFarm.set(row.farm_id, entry);
        }

        let shown: Farm[];
        if (project) {
            const enrolled = new Set((project.producers ?? []).map((row) => row.producer_id));
            shown = farmRows.filter((farm) => enrolled.has(farm.producer_id));
        } else {
            // Every farm the program deals with: enrolled in a project, assessed, or with practices or program answers.
            const followed = new Set([...assessmentRows.map((row) => row.farm_id), ...practiceRows.map((row) => row.farm_id)]);
            const enrolled = new Set(projectList.flatMap((entry) => (entry.producers ?? []).map((row) => row.producer_id)));
            shown = farmRows.filter(
                (farm) => followed.has(String(farm.id)) || enrolled.has(farm.producer_id) || farm.cooperative || farm.reduction_practices || farm.decarbonization_plan,
            );
        }

        const perFarm = new Map<string, FarmPractice[]>();
        for (const practice of practiceRows) {
            if (project && practice.project_id !== String(project.id)) continue;
            perFarm.set(practice.farm_id, [...(perFarm.get(practice.farm_id) ?? []), practice]);
        }
        const groups: FarmGroup[] = shown
            .map((farm) => ({ farm, practices: (perFarm.get(String(farm.id)) ?? []).sort(byCode) }))
            .filter((group) => group.practices.length > 0);

        const shownIds = new Set(shown.map((farm) => String(farm.id)));
        const sortedYears = (years: number[]) => [...new Set(years)].sort((a, b) => a - b);
        const projectYears = project ? yearsBetween(project.start_date, project.end_date) : null;
        return {
            farms: shown,
            groups,
            dashboardYears:
                projectYears ?? sortedYears(assessmentRows.filter((row) => row.kind === 'follow_up' && shownIds.has(row.farm_id)).map((row) => row.year)),
            practiceYears: projectYears ?? sortedYears(groups.flatMap((group) => group.practices.flatMap((practice) => (practice.years ?? []).map((row) => row.year)))),
            producerName: (producerId: string) => names.get(producerId) ?? '',
            assessmentsOf: (farm: Farm) => byFarm.get(String(farm.id)) ?? NO_ASSESSMENTS,
        };
    }, [project, projectList, farmRows, producerRows, assessmentRows, practiceRows]);

    return {
        projects: projectList,
        project,
        selectedId,
        isPending: projects.isPending || farms.isPending || producers.isPending || assessments.isPending || practices.isPending,
        ...derived,
    };
};

export type Tracking = ReturnType<typeof useTracking>;
