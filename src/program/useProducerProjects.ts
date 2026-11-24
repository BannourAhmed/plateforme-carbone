import { useGetList, type RaRecord } from 'react-admin';
import type { EnrollmentStatus, ProjectStatus } from '../domain';

export type EnrollmentWithProject = RaRecord & {
    project_id: string;
    producer_id: string;
    status: EnrollmentStatus;
    enrolled_on: string | null;
    project: {
        id: string;
        name: string;
        code: string | null;
        status: ProjectStatus;
        start_date: string | null;
        end_date: string | null;
        reference_year: number | null;
        adoption_incentive: number | null;
        performance_incentive: number | null;
    } | null;
};

const yearOf = (date: string | null | undefined) => (date ? Number(date.slice(0, 4)) : null);

/**
 * The projects a producer is enrolled in, current ones first: what a farm's
 * practices can be filed under, and where the follow-up years come from.
 */
export const useProducerProjects = (producerId: RaRecord['id'] | undefined) => {
    const { data = [], isPending } = useGetList<EnrollmentWithProject>(
        'project_producers',
        { filter: { producer_id: producerId }, pagination: { page: 1, perPage: 100 }, sort: { field: 'created_at', order: 'DESC' } },
        { enabled: Boolean(producerId) },
    );
    const rank = (row: EnrollmentWithProject) =>
        (row.status === 'enrolled' ? 0 : 2) + (row.project?.status === 'active' ? 0 : row.project?.status === 'planned' ? 0.5 : 1);
    const enrollments = [...data].filter((row) => row.project).sort((a, b) => rank(a) - rank(b));
    return { enrollments, isPending };
};

/** A practice's default years from its project: it starts with the project and runs to its end. */
export const projectDefaults = (project: EnrollmentWithProject['project'] | undefined) => {
    const start = yearOf(project?.start_date);
    const end = yearOf(project?.end_date);
    const thisYear = new Date().getFullYear();
    const planned = start ?? thisYear + 1;
    return { planned_year: planned, duration_years: end && end >= planned ? end - planned + 1 : null };
};

export { yearOf };
