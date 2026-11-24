import { useMemo } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, ButtonBase, Card, Stack, Typography } from '@mui/material';
import { LinearProgress, Title, useCanAccess, useGetIdentity, useGetList, useLocaleState, usePermissions, useTranslate, type RaRecord } from 'react-admin';
import { EVENT_TYPE_COLORS, EVENT_TYPE_EMOJI, type EventType } from '../domain';
import type { FarmPractice } from '../farmPractices/incentives';
import { CalendarIcon, EmissionsIcon, FarmsIcon, IncentivesIcon, PracticesIcon, ProjectsIcon } from '../icons';
import { formatDate, formatMoney, formatNumber, formatPercent } from '../lib/format';
import type { ProjectRecord } from '../projects/ProjectCard';
import { SectionCard } from '../common/SectionCard';
import { callRpc } from '../providers/dataProvider';
import { tokens } from '../theme';
import { programFigures, type OverviewAssessment, type OverviewFarm, type ProgramFigures } from './figures';
import { SectionHeading, StatTile } from './parts';
import { ProjectProgressCard } from './ProjectProgressCard';
import { LeversCard, StepsCard, TodoCard } from './ProgramCards';

type Summary = { producers_total: number; farms_total: number };

// The same lists as "Suivi du programme": both pages share what is loaded.
const MANY = { pagination: { page: 1, perPage: 5000 } };
const SHOWN_PROJECTS = 6;

/** The program as the overview tells it, from what the user may see (RLS decides). */
const useProgram = () => {
    const projects = useGetList<ProjectRecord>('projects', { ...MANY, sort: { field: 'start_date', order: 'DESC' } });
    const farms = useGetList<OverviewFarm>('farms', { ...MANY, sort: { field: 'name', order: 'ASC' } });
    const assessments = useGetList<OverviewAssessment>('farm_carbon_assessments', { ...MANY, sort: { field: 'year', order: 'ASC' } });
    const practices = useGetList<FarmPractice>('farm_practices', { ...MANY, sort: { field: 'created_at', order: 'ASC' } });
    const isPending = projects.isPending || farms.isPending || assessments.isPending || practices.isPending;
    const figures = useMemo(
        () =>
            isPending
                ? null
                : programFigures(
                      { projects: projects.data ?? [], farms: farms.data ?? [], assessments: assessments.data ?? [], practices: practices.data ?? [] },
                      new Date(),
                  ),
        [isPending, projects.data, farms.data, assessments.data, practices.data],
    );
    return { figures, isPending, error: projects.error ?? farms.error ?? assessments.error ?? practices.error };
};

const HeroStat = ({ label, value, to }: { label: string; value: number; to: string }) => {
    const [locale] = useLocaleState();
    return (
        <ButtonBase
            component={RouterLink}
            to={to}
            sx={{
                display: 'block',
                textAlign: 'left',
                px: 2,
                py: 1.25,
                borderRadius: 3,
                minWidth: 112,
                bgcolor: 'rgba(255,255,255,0.14)',
                '&:hover, &:focus-visible': { bgcolor: 'rgba(255,255,255,0.22)' },
            }}
        >
            <Typography variant="caption" sx={{ opacity: 0.85, fontWeight: 600, display: 'block' }}>
                {label}
            </Typography>
            <Typography sx={{ fontSize: 20, fontWeight: 800, lineHeight: 1.25 }}>{formatNumber(value, locale)}</Typography>
        </ButtonBase>
    );
};

const Hero = ({ summary, partners }: { summary: Summary; partners: number | undefined }) => {
    const translate = useTranslate();
    const [locale] = useLocaleState();
    const { identity } = useGetIdentity();
    return (
        <Box
            sx={{
                mb: 2.5,
                p: { xs: 2.5, md: 3 },
                borderRadius: '18px',
                color: '#fff',
                position: 'relative',
                overflow: 'hidden',
                background: tokens.hero,
            }}
        >
            <Box aria-hidden sx={{ position: 'absolute', right: 24, bottom: -8, fontSize: 92, opacity: 0.16 }}>
                🌾
            </Box>
            <Stack direction={{ xs: 'column', md: 'row' }} gap={2} alignItems={{ md: 'flex-end' }} sx={{ position: 'relative' }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="h5" sx={{ fontWeight: 800 }}>
                        {translate('app.dashboard.hello', { name: String(identity?.fullName ?? '') })}
                    </Typography>
                    <Typography sx={{ opacity: 0.85, mt: 0.5, '&::first-letter': { textTransform: 'uppercase' } }}>
                        {formatDate(new Date(), locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                        {identity?.organizationName ? ` · ${identity.organizationName}` : ''}
                    </Typography>
                </Box>
                <Stack direction="row" gap={1} flexWrap="wrap">
                    <HeroStat label={translate('app.dashboard.producers')} value={summary.producers_total} to="/producers" />
                    <HeroStat label={translate('app.dashboard.farms')} value={summary.farms_total} to="/farms" />
                    {partners !== undefined && <HeroStat label={translate('app.dashboard.partners')} value={partners} to="/partners" />}
                </Stack>
            </Stack>
        </Box>
    );
};

/** The program in four numbers: its farms, the emissions they start from, the reductions and incentives so far. */
const Headline = ({ figures }: { figures: ProgramFigures }) => {
    const translate = useTranslate();
    const [locale] = useLocaleState();
    const { reference, reductions, incentives } = figures;
    const earned = incentives.adoption + incentives.performance;
    const change = reference.change;
    return (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' }, mb: 3 }}>
            <StatTile
                icon={<FarmsIcon size={26} />}
                label={translate('app.dashboard.farms_program')}
                value={formatNumber(figures.farms, locale)}
                detail={`${translate('app.projects.producer_count', { smart_count: figures.producers })} · ${translate('app.projects.partner_count', { smart_count: figures.partners })}`}
                hint={translate('app.dashboard.farms_program_hint')}
                to="/tracking"
            />
            <StatTile
                icon={<EmissionsIcon size={26} />}
                label={translate('app.dashboard.reference')}
                value={formatNumber(reference.total, locale)}
                unit={translate('app.units.t_co2e')}
                hint={translate('app.dashboard.reference_hint', { smart_count: reference.assessed, farms: figures.farms })}
                to="/tracking"
                detail={
                    <>
                        {reference.intensity !== null && (
                            <Box component="span" sx={{ display: 'block' }}>
                                {formatNumber(reference.intensity, locale, 2)} {translate('app.units.kg_per_kg_milk')}
                            </Box>
                        )}
                        {change && (
                            <Box component="span" sx={{ display: 'block', fontWeight: 700, color: change.ratio <= 0 ? 'success.dark' : 'error.main' }}>
                                {change.ratio <= 0 ? '▼' : '▲'}{' '}
                                {translate('app.dashboard.reference_change', {
                                    change: formatPercent(Math.abs(change.ratio), locale, 1),
                                    smart_count: change.farms,
                                })}
                            </Box>
                        )}
                    </>
                }
            />
            <StatTile
                icon={<PracticesIcon size={26} />}
                label={translate('app.dashboard.reductions_observed')}
                value={formatNumber(reductions.observed, locale, reductions.observed < 100 ? 1 : 0)}
                unit="t CO₂e"
                hint={translate('app.dashboard.reductions_hint')}
                meter={reductions.estimated > 0 ? { value: reductions.observed / reductions.estimated, label: translate('app.projects.achievement') } : null}
                detail={
                    reductions.estimated > 0
                        ? translate('app.dashboard.reductions_detail', {
                              share: formatPercent(reductions.observed / reductions.estimated, locale),
                              target: formatNumber(reductions.estimated, locale),
                          })
                        : translate('app.dashboard.no_practices')
                }
                to="/tracking"
            />
            <StatTile
                icon={<IncentivesIcon size={26} />}
                label={translate('app.dashboard.incentives')}
                value={formatMoney(earned, locale)}
                hint={translate('app.dashboard.incentives_hint', {
                    adoption: formatMoney(incentives.adoption, locale),
                    performance: formatMoney(incentives.performance, locale),
                })}
                meter={incentives.max ? { value: earned / incentives.max, label: translate('app.dashboard.incentives') } : null}
                detail={
                    incentives.max
                        ? translate('app.dashboard.incentives_detail', { share: formatPercent(earned / incentives.max, locale), max: formatMoney(incentives.max, locale) })
                        : undefined
                }
                to="/projects"
            />
        </Box>
    );
};

const ProjectsSection = ({ figures }: { figures: ProgramFigures }) => {
    const translate = useTranslate();
    const statuses = (['active', 'planned', 'completed'] as const)
        .filter((status) => (figures.byStatus[status] ?? 0) > 0)
        .map((status) => translate(`app.dashboard.projects_${status}`, { smart_count: figures.byStatus[status] ?? 0 }));
    return (
        <Box sx={{ mb: 3 }}>
            <SectionHeading
                icon={<ProjectsIcon />}
                title={translate('app.dashboard.projects')}
                subtitle={statuses.join(' · ')}
                action={
                    <Button size="small" component={RouterLink} to="/projects">
                        {translate('app.dashboard.see_all')}
                    </Button>
                }
            />
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(min(340px, 100%), 1fr))' }}>
                {figures.projects.slice(0, SHOWN_PROJECTS).map((entry) => (
                    <ProjectProgressCard key={entry.project.id} figures={entry} />
                ))}
            </Box>
        </Box>
    );
};

type EventRow = RaRecord & { title: string; event_type: EventType; starts_at: string; all_day: boolean; producer?: { display_name?: string } | null };

const UpcomingEvents = () => {
    const translate = useTranslate();
    const [locale] = useLocaleState();
    // Fixed once per visit: a window recomputed on every render would refetch forever.
    const window = useMemo(() => {
        const now = new Date();
        now.setSeconds(0, 0);
        return { from: now.toISOString(), until: new Date(now.getTime() + 14 * 86_400_000).toISOString() };
    }, []);
    const { data: events = [] } = useGetList<EventRow>('calendar_events', {
        filter: { 'ends_at@gte': window.from, 'starts_at@lte': window.until, 'status@neq': 'cancelled' },
        pagination: { page: 1, perPage: 6 },
        sort: { field: 'starts_at', order: 'ASC' },
    });
    return (
        <SectionCard
            title="app.dashboard.upcoming"
            icon={<CalendarIcon />}
            action={
                <Button size="small" component={RouterLink} to="/calendar">
                    {translate('app.dashboard.open_calendar')}
                </Button>
            }
        >
            {events.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                    {translate('app.dashboard.no_upcoming')}
                </Typography>
            ) : (
                <Stack component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }} gap={0.75}>
                    {events.map((event) => {
                        const color = EVENT_TYPE_COLORS[event.event_type] ?? EVENT_TYPE_COLORS.other;
                        const start = new Date(event.starts_at);
                        return (
                            <li key={event.id}>
                                <ButtonBase
                                    component={RouterLink}
                                    to={`/calendar?event=${event.id}`}
                                    sx={{ width: '100%', justifyContent: 'flex-start', gap: 1.25, p: 1, borderRadius: 2, textAlign: 'left', '&:hover': { bgcolor: tokens.surface } }}
                                >
                                    <Box sx={{ width: 46, flexShrink: 0, textAlign: 'center', borderRadius: 2, py: 0.5, bgcolor: color.bg, color: color.text }}>
                                        <Typography sx={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', lineHeight: 1.2 }}>
                                            {formatDate(start, locale, { month: 'short' }).replace('.', '')}
                                        </Typography>
                                        <Typography sx={{ fontSize: 18, fontWeight: 800, lineHeight: 1.1 }}>{start.getDate()}</Typography>
                                    </Box>
                                    <Box sx={{ minWidth: 0, flex: 1 }}>
                                        <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>
                                            {EVENT_TYPE_EMOJI[event.event_type]} {event.title}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary" noWrap component="p">
                                            {event.all_day
                                                ? translate('app.calendar.all_day')
                                                : formatDate(start, locale, { weekday: 'short', hour: '2-digit', minute: '2-digit' })}
                                            {event.producer?.display_name ? ` · ${event.producer.display_name}` : ''}
                                        </Typography>
                                    </Box>
                                </ButtonBase>
                            </li>
                        );
                    })}
                </Stack>
            )}
        </SectionCard>
    );
};

const EmptyCard = ({ emoji, title, body, action }: { emoji: string; title: string; body: string; action?: { to: string; label: string } }) => (
    <Card sx={{ textAlign: 'center', py: 6, px: 2 }}>
        <Typography sx={{ fontSize: 40, lineHeight: 1 }} aria-hidden>
            {emoji}
        </Typography>
        <Typography variant="h6" component="h2" sx={{ mt: 1 }}>
            {title}
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 1, mb: action ? 3 : 0 }}>
            {body}
        </Typography>
        {action && (
            <Button component={RouterLink} to={action.to} variant="contained">
                {action.label}
            </Button>
        )}
    </Card>
);

/**
 * The overview: the program first (its projects and their farms, the
 * emissions they start from, the reductions and incentives so far, where the
 * farms stand and what is waiting), then the coming meetings.
 */
export const Dashboard = () => {
    const translate = useTranslate();
    // Partner users have no calendar (organization.read is the team's).
    const { permissions } = usePermissions<string[]>();
    const team = Array.isArray(permissions) && permissions.includes('organization.read');
    const { canAccess: canAddProducer } = useCanAccess({ resource: 'producers', action: 'create' });
    const { canAccess: canAddProject } = useCanAccess({ resource: 'projects', action: 'create' });
    const summary = useQuery({ queryKey: ['dashboard_summary'], queryFn: () => callRpc<Summary>('dashboard_summary') });
    const partners = useGetList('partners', { pagination: { page: 1, perPage: 1 }, sort: { field: 'name', order: 'ASC' } });
    const program = useProgram();

    if (summary.isPending || program.isPending) return <LinearProgress />;
    if (summary.error || !summary.data || program.error || !program.figures) return <Alert severity="error">{translate('app.dashboard.load_error')}</Alert>;

    const figures = program.figures;
    const inProgram = figures.projects.length > 0;
    return (
        <Box>
            <Title title="app.dashboard.title" />
            <Hero summary={summary.data} partners={partners.total} />

            {summary.data.producers_total === 0 ? (
                <EmptyCard
                    emoji="🌱"
                    title={translate('app.dashboard.empty_title')}
                    body={translate('app.dashboard.empty_body')}
                    action={canAddProducer ? { to: '/producers/create', label: translate('app.dashboard.add_producer') } : undefined}
                />
            ) : (
                <>
                    {inProgram ? (
                        <>
                            <Headline figures={figures} />
                            <ProjectsSection figures={figures} />
                        </>
                    ) : (
                        <Box sx={{ mb: 3 }}>
                            <EmptyCard
                                emoji="🚩"
                                title={translate('app.projects.empty_title')}
                                body={translate('app.projects.empty_body')}
                                action={canAddProject ? { to: '/projects/create', label: translate('app.projects.add') } : undefined}
                            />
                        </Box>
                    )}
                    <Box
                        sx={{
                            display: 'grid',
                            gap: 2.5,
                            alignItems: 'start',
                            gridTemplateColumns: {
                                xs: 'minmax(0, 1fr)',
                                md: 'repeat(2, minmax(0, 1fr))',
                                lg: `repeat(${inProgram && team ? 3 : 2}, minmax(0, 1fr))`,
                            },
                        }}
                    >
                        {inProgram && <StepsCard figures={figures} />}
                        {inProgram && <TodoCard figures={figures} />}
                        {team && (
                            <Box sx={{ gridColumn: inProgram ? { md: '1 / -1', lg: 'auto' } : undefined, minWidth: 0 }}>
                                <UpcomingEvents />
                            </Box>
                        )}
                        {inProgram && (
                            <Box sx={{ gridColumn: '1 / -1', minWidth: 0 }}>
                                <LeversCard figures={figures} />
                            </Box>
                        )}
                    </Box>
                </>
            )}
        </Box>
    );
};
