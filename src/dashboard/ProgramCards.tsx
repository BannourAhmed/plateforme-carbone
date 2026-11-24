import { Fragment } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Box, Button, Link, Stack, Typography } from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import { useLocaleState, useTranslate } from 'react-admin';
import { SectionCard } from '../common/SectionCard';
import { TRI_STATE_COLORS } from '../domain';
import { PracticesIcon, ProgramIcon, TodoIcon } from '../icons';
import { formatNumber, formatPercent } from '../lib/format';
import { PracticeChip } from '../practices/PracticeChip';
import { tokens } from '../theme';
import { STEP_STATES, TODO_KINDS, type ProgramFigures, type StepCounts, type StepState, type TodoItem } from './figures';
import { Hint, PROGRESS_COLOR, SegmentedBar, Swatch } from './parts';

const STEP_COLORS: Record<StepState, string> = { yes: TRI_STATE_COLORS.yes, pending: TRI_STATE_COLORS.pending, no: TRI_STATE_COLORS.no, none: tokens.borderStrong };

const useStateLabel = () => {
    const translate = useTranslate();
    const [locale] = useLocaleState();
    return (state: StepState) => (state === 'none' ? translate('app.dashboard.unanswered') : translate(`app.tri_state.${state}`)).toLocaleLowerCase(locale);
};

const SeeTracking = () => {
    const translate = useTranslate();
    return (
        <Button size="small" component={RouterLink} to="/tracking">
            {translate('app.dashboard.see_tracking')}
        </Button>
    );
};

/**
 * Where the farms are in the program's first steps: the workbook's three
 * yes / no / pending columns (reference GHG report, decarbonization plan,
 * reduction practices), one bar each over the farms taking part.
 */
export const StepsCard = ({ figures }: { figures: ProgramFigures }) => {
    const translate = useTranslate();
    const [locale] = useLocaleState();
    const stateLabel = useStateLabel();
    const rows: { key: keyof ProgramFigures['steps']; label: string }[] = [
        { key: 'report', label: translate('app.dashboard.step.report') },
        { key: 'plan', label: translate('app.dashboard.step.plan') },
        { key: 'practices', label: translate('app.dashboard.step.practices') },
    ];
    const describe = (counts: StepCounts) =>
        STEP_STATES.filter((state) => counts[state] > 0).map((state) => `${formatNumber(counts[state], locale)} ${stateLabel(state)}`);
    return (
        <SectionCard
            title="app.dashboard.steps_title"
            subtitle={translate('app.dashboard.farms_taking_part', { smart_count: figures.farms })}
            icon={<ProgramIcon />}
            action={<SeeTracking />}
        >
            <Stack gap={2.25}>
                {rows.map((row) => {
                    const counts = figures.steps[row.key];
                    return (
                        <Box key={row.key}>
                            <Stack direction="row" alignItems="baseline" gap={1} sx={{ mb: 0.75 }}>
                                <Typography variant="body2" sx={{ fontWeight: 700, flex: 1 }}>
                                    {row.label}
                                </Typography>
                                <Typography variant="body2" sx={{ fontWeight: 800 }}>
                                    {formatNumber(counts.yes, locale)}
                                    <Box component="span" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                                        {' '}/ {formatNumber(figures.farms, locale)}
                                    </Box>
                                </Typography>
                            </Stack>
                            <SegmentedBar
                                label={`${row.label} : ${describe(counts).join(', ')}`}
                                parts={STEP_STATES.map((state) => ({
                                    key: state,
                                    value: counts[state],
                                    color: STEP_COLORS[state],
                                    label: `${stateLabel(state)} · ${formatNumber(counts[state], locale)} · ${formatPercent(counts[state] / Math.max(1, figures.farms), locale)}`,
                                }))}
                            />
                            <Stack direction="row" columnGap={1.5} rowGap={0.25} flexWrap="wrap" sx={{ mt: 0.75, typography: 'caption', color: 'text.secondary' }}>
                                {STEP_STATES.filter((state) => counts[state] > 0).map((state) => (
                                    <Swatch key={state} color={STEP_COLORS[state]}>
                                        {formatNumber(counts[state], locale)} {stateLabel(state)}
                                    </Swatch>
                                ))}
                            </Stack>
                        </Box>
                    );
                })}
            </Stack>
        </SectionCard>
    );
};

const SHOWN = 3;

/** What is waiting, farm by farm: assessments and reports, then each practice's yearly follow-up. */
export const TodoCard = ({ figures }: { figures: ProgramFigures }) => {
    const translate = useTranslate();
    const kinds = TODO_KINDS.filter((kind) => figures.todo[kind].length > 0);
    const detail = (item: TodoItem) =>
        item.code
            ? `${item.code} · ${item.year}`
            : item.reference
              ? translate('app.dashboard.todo.reference', { year: item.year ?? '' }).trim()
              : String(item.year ?? '');
    return (
        <SectionCard title="app.dashboard.todo_title" icon={<TodoIcon />} action={<SeeTracking />}>
            {kinds.length === 0 ? (
                <Stack direction="row" gap={1} alignItems="center" sx={{ color: 'text.secondary', py: 1 }}>
                    <CheckCircleOutlineIcon sx={{ color: TRI_STATE_COLORS.yes }} />
                    <Typography variant="body2">{translate('app.dashboard.todo_empty')}</Typography>
                </Stack>
            ) : (
                <Stack component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }}>
                    {kinds.map((kind, index) => {
                        const items = figures.todo[kind];
                        return (
                            <Box
                                component="li"
                                key={kind}
                                sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start', py: 1.25, borderTop: index === 0 ? 0 : `1px solid ${tokens.divider}` }}
                            >
                                <Box
                                    sx={{
                                        minWidth: 34,
                                        height: 30,
                                        px: 0.75,
                                        borderRadius: '9px',
                                        display: 'grid',
                                        placeItems: 'center',
                                        bgcolor: tokens.surface,
                                        border: `1px solid ${tokens.divider}`,
                                        fontWeight: 800,
                                        fontSize: 15,
                                    }}
                                >
                                    {items.length}
                                </Box>
                                <Box sx={{ minWidth: 0, flex: 1 }}>
                                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                        {translate(`app.dashboard.todo.${kind}`)}
                                        <Hint title={translate(`app.dashboard.todo.${kind}_hint`)} />
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.25 }}>
                                        {items.slice(0, SHOWN).map((item, position) => (
                                            <Fragment key={item.key}>
                                                {position > 0 && ' · '}
                                                <Link component={RouterLink} to={item.to} color="inherit" underline="hover" sx={{ fontWeight: 600, color: 'text.primary' }}>
                                                    {item.farm}
                                                </Link>{' '}
                                                ({detail(item)})
                                            </Fragment>
                                        ))}
                                        {items.length > SHOWN && (
                                            <>
                                                {' · '}
                                                <Link component={RouterLink} to="/tracking" color="inherit" underline="hover">
                                                    {translate('app.dashboard.todo.more', { smart_count: items.length - SHOWN })}
                                                </Link>
                                            </>
                                        )}
                                    </Typography>
                                </Box>
                            </Box>
                        );
                    })}
                </Stack>
            )}
        </SectionCard>
    );
};

/** The practices the program's farms rely on, ranked by the reduction they are expected to bring each year. */
export const LeversCard = ({ figures }: { figures: ProgramFigures }) => {
    const translate = useTranslate();
    const [locale] = useLocaleState();
    const { levers } = figures;
    const total = levers.reduce((sum, lever) => sum + lever.yearly, 0);
    const largest = levers[0]?.yearly || 1;
    return (
        <SectionCard
            title="app.dashboard.levers_title"
            subtitle={translate('app.dashboard.levers_hint')}
            icon={<PracticesIcon />}
            action={
                total > 0 ? (
                    <Typography variant="body2" sx={{ fontWeight: 800, whiteSpace: 'nowrap' }}>
                        {formatNumber(total, locale, 1)}{' '}
                        <Box component="span" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                            {translate('app.units.t_co2e')}
                        </Box>
                    </Typography>
                ) : undefined
            }
        >
            {levers.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                    {translate('app.dashboard.no_levers')}
                </Typography>
            ) : (
                <Stack gap={1.25}>
                    {levers.map((lever) => (
                        <Box
                            key={lever.practice.id}
                            sx={{
                                display: 'grid',
                                alignItems: 'center',
                                columnGap: 1.5,
                                rowGap: 0.5,
                                gridTemplateColumns: { xs: 'minmax(0, 1fr) auto', sm: 'minmax(240px, 420px) minmax(0, 1fr) auto' },
                                gridTemplateAreas: { xs: '"name value" "bar bar"', sm: '"name bar value"' },
                            }}
                        >
                            <Box sx={{ gridArea: 'name', minWidth: 0 }}>
                                <PracticeChip practice={lever.practice} size="small" />
                                <Typography variant="caption" color="text.secondary" component="p">
                                    {translate('app.farm.count', { smart_count: lever.farms })}
                                    {lever.verified > 0 ? ` · ${translate('app.dashboard.verified', { smart_count: lever.verified })}` : ''}
                                </Typography>
                            </Box>
                            <Box sx={{ gridArea: 'bar', height: 10 }}>
                                <Box sx={{ width: `${(lever.yearly / largest) * 100}%`, minWidth: 4, height: '100%', bgcolor: PROGRESS_COLOR, borderRadius: '0 4px 4px 0' }} />
                            </Box>
                            <Typography variant="body2" sx={{ gridArea: 'value', textAlign: 'right', fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>
                                {formatNumber(lever.yearly, locale, 1)}{' '}
                                <Box component="span" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                                    {translate('app.units.t_co2e')}
                                </Box>
                            </Typography>
                        </Box>
                    ))}
                    {figures.abandoned > 0 && (
                        <Typography variant="caption" color="text.secondary">
                            {translate('app.dashboard.abandoned', { smart_count: figures.abandoned })}
                        </Typography>
                    )}
                </Stack>
            )}
        </SectionCard>
    );
};
