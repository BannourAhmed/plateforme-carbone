import { Box, Chip, Stack, Typography } from '@mui/material';
import { useGetList, useLocaleState, useRecordContext, useTranslate } from 'react-admin';
import { Link, useNavigate } from 'react-router-dom';
import { SectionCard } from '../common/SectionCard';
import { farmIncentives, practiceTotals, type FarmPractice } from '../farmPractices/incentives';
import { IncentivesCard, PracticeSummary } from '../farmPractices/parts';
import { FarmsIcon, PracticesIcon } from '../icons';
import { formatMoney, formatNumber, formatPercent } from '../lib/format';
import { areaTint, tokens } from '../theme';
import type { ProjectRecord } from './ProjectCard';

/** Every farm's practices under the project, with each farm's totals and incentives. */
export const useProjectPractices = (projectId: ProjectRecord['id'] | undefined) =>
    useGetList<FarmPractice>(
        'farm_practices',
        { filter: { project_id: projectId }, pagination: { page: 1, perPage: 2000 }, sort: { field: 'created_at', order: 'ASC' } },
        { enabled: Boolean(projectId) },
    );

const byFarm = (practices: FarmPractice[]) => {
    const farms = new Map<string, { name: string; producerId: string; rows: FarmPractice[] }>();
    for (const practice of practices) {
        const entry = farms.get(practice.farm_id) ?? { name: practice.farm?.name ?? '', producerId: practice.producer_id, rows: [] };
        entry.rows.push(practice);
        farms.set(practice.farm_id, entry);
    }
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

export const ProjectPracticesPanel = () => {
    const project = useRecordContext<ProjectRecord>();
    const translate = useTranslate();
    const navigate = useNavigate();
    const [locale] = useLocaleState();
    const { practices, totals, farms, incentives } = useProjectFigures(project);
    if (!project) return null;
    const producers = new Map((project.producers ?? []).map((row) => [row.producer_id, row.producer?.display_name ?? '']));

    return (
        <SectionCard title="app.tabs.practices" icon={<PracticesIcon />} subtitle={translate('app.projects.practices_hint')}>
            {practices.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                    {translate('app.projects.no_practices')}
                </Typography>
            ) : (
                <Stack gap={3}>
                    <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' } }}>
                        {[
                            { label: translate('app.farm_practices.estimated_total'), value: `${formatNumber(totals.estimated, locale, 1)} t` },
                            {
                                label: translate('app.farm_practices.observed_total'),
                                value: `${formatNumber(totals.observed, locale, 1)} t${totals.ratio !== null ? ` · ${formatPercent(totals.ratio, locale)}` : ''}`,
                            },
                            { label: translate('app.farm_practices.adoption_incentive'), value: formatMoney(incentives.adoption, locale) },
                            { label: translate('app.farm_practices.performance_incentive'), value: formatMoney(incentives.performance, locale) },
                        ].map((figure) => (
                            <Box key={figure.label} sx={{ p: 1.5, borderRadius: 3, bgcolor: tokens.surface, border: `1px solid ${tokens.divider}` }}>
                                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                                    {figure.label}
                                </Typography>
                                <Typography sx={{ fontSize: 19, fontWeight: 800 }}>{figure.value}</Typography>
                            </Box>
                        ))}
                    </Box>
                    {farms.map(([farmId, farm]) => (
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
                                    <PracticeSummary
                                        key={practice.id}
                                        practice={practice}
                                        onClick={() => navigate(`/farms/${farmId}/show/practices?practice=${practice.id}`)}
                                    />
                                ))}
                            </Stack>
                            <Box sx={{ mt: 1.25 }}>
                                <IncentivesCard practices={farm.rows} project={project} />
                            </Box>
                        </Box>
                    ))}
                </Stack>
            )}
        </SectionCard>
    );
};
