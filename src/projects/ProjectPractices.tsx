import { Box, Chip, Stack, Typography } from '@mui/material';
import { useGetList, useRecordContext, useTranslate } from 'react-admin';
import { Link, useSearchParams } from 'react-router-dom';
import { SectionCard } from '../common/SectionCard';
import { usePracticesView, ViewToggle } from '../common/ViewToggle';
import { farmIncentives, practiceTotals, type FarmPractice } from '../farmPractices/incentives';
import { IncentivesCard, PracticeSummary } from '../farmPractices/parts';
import { PracticeDialog } from '../farmPractices/PracticeDialog';
import { practiceColumns, PracticeStats, PracticesTable, type PracticeGroup } from '../farmPractices/PracticesTable';
import { FarmsIcon, PracticesIcon } from '../icons';
import { areaTint, tokens } from '../theme';
import { countedYears, preparationYears } from './period';
import type { ProjectRecord } from './ProjectCard';

/** Every farm's practices under the project, with each farm's totals and incentives. */
export const useProjectPractices = (projectId: ProjectRecord['id'] | undefined) =>
    useGetList<FarmPractice>(
        'farm_practices',
        { filter: { project_id: projectId }, pagination: { page: 1, perPage: 2000 }, sort: { field: 'created_at', order: 'ASC' } },
        { enabled: Boolean(projectId) },
    );

/** Practices in code order (A1, A2 … A10, B1), as the program lists them. */
const byCode = (a: FarmPractice, b: FarmPractice) => (a.practice?.code ?? '').localeCompare(b.practice?.code ?? '', 'fr', { numeric: true });

const byFarm = (practices: FarmPractice[]) => {
    const farms = new Map<string, { name: string; producerId: string; rows: FarmPractice[] }>();
    for (const practice of practices) {
        const entry = farms.get(practice.farm_id) ?? { name: practice.farm?.name ?? '', producerId: practice.producer_id, rows: [] };
        entry.rows.push(practice);
        farms.set(practice.farm_id, entry);
    }
    for (const farm of farms.values()) farm.rows.sort(byCode);
    return [...farms.entries()].sort(([, a], [, b]) => a.name.localeCompare(b.name));
};

/** The project's totals: reductions, and incentives added up over its farms. */
export const useProjectFigures = (project: ProjectRecord | undefined) => {
    const { data: practices = [] } = useProjectPractices(project?.id);
    const totals = practiceTotals(practices);
    const farms = byFarm(practices);
    const incentives = farms.reduce(
        (sum, [, farm]) => {
            const result = farmIncentives(farm.rows, project ?? null);
            return { adoption: sum.adoption + result.adoption, performance: sum.performance + result.performance };
        },
        { adoption: 0, performance: 0 },
    );
    return { practices, totals, farms, incentives };
};

/**
 * The project's practices, farm by farm: a table with each farm's totals and
 * incentives by default, or one card per practice ("Vue détaillée"). A
 * practice opens over the page.
 */
export const ProjectPracticesPanel = () => {
    const project = useRecordContext<ProjectRecord>();
    const translate = useTranslate();
    const [view, setView] = usePracticesView();
    const [params, setParams] = useSearchParams();
    const { practices, farms } = useProjectFigures(project);
    if (!project) return null;
    const producers = new Map((project.farms ?? []).map((row) => [row.producer_id, row.producer?.display_name ?? '']));
    const groups: PracticeGroup[] = farms.map(([farmId, farm]) => ({
        id: farmId,
        title: farm.name,
        subtitle: producers.get(farm.producerId) || undefined,
        to: `/farms/${farmId}/show/practices`,
        toLabel: translate('app.tracking.simple.open_farm'),
        practices: farm.rows,
        project,
    }));
    // The years the project counts; a preparation year shows only if a follow-up was entered for it (as NA).
    const recorded = new Set(practices.flatMap((practice) => (practice.years ?? []).map((row) => row.year)));
    const projectYears = countedYears(project);
    const shownYears = [...preparationYears(project).filter((year) => recorded.has(year)), ...projectYears];
    const practiceId = params.get('practice');
    const selected = practiceId ? (practices.find((practice) => String(practice.id) === practiceId) ?? null) : null;
    const open = (practice: FarmPractice) =>
        setParams((current) => {
            const next = new URLSearchParams(current);
            next.set('practice', String(practice.id));
            return next;
        });
    const close = () =>
        setParams((current) => {
            const next = new URLSearchParams(current);
            next.delete('practice');
            return next;
        });

    return (
        <SectionCard
            title="app.tabs.practices"
            icon={<PracticesIcon />}
            subtitle={translate('app.projects.practices_hint')}
            action={practices.length > 0 ? <ViewToggle value={view} views={['simple', 'detailed']} onChange={setView} /> : undefined}
        >
            {practices.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                    {translate('app.projects.no_practices')}
                </Typography>
            ) : (
                <Stack gap={2.5}>
                    <PracticeStats groups={groups} />
                    {view === 'simple' ? (
                        <PracticesTable groups={groups} years={projectYears.length > 0 ? shownYears : practiceColumns(practices)} onOpen={open} />
                    ) : (
                        farms.map(([farmId, farm]) => (
                            <Box key={farmId}>
                                <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 1.25 }} flexWrap="wrap">
                                    <Chip
                                        icon={<FarmsIcon size={18} />}
                                        label={farm.name}
                                        component={Link}
                                        to={`/farms/${farmId}/show/practices`}
                                        clickable
                                        sx={{ fontWeight: 800, bgcolor: areaTint('farms') }}
                                    />
                                    {producers.get(farm.producerId) && (
                                        <Typography variant="body2" color="text.secondary">
                                            {producers.get(farm.producerId)}
                                        </Typography>
                                    )}
                                    <Box sx={{ flex: 1, borderTop: `1px dashed ${tokens.divider}` }} />
                                </Stack>
                                <Stack gap={1.25}>
                                    {farm.rows.map((practice) => (
                                        <PracticeSummary key={practice.id} practice={practice} onClick={() => open(practice)} />
                                    ))}
                                </Stack>
                                <Box sx={{ mt: 1.25 }}>
                                    <IncentivesCard practices={farm.rows} project={project} />
                                </Box>
                            </Box>
                        ))
                    )}
                </Stack>
            )}
            <PracticeDialog practice={selected} onClose={close} />
        </SectionCard>
    );
};
