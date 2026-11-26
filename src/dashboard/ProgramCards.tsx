import { Fragment, useId, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Box, Button, ButtonBase, Collapse, Link, Stack, Typography } from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import { useLocaleState, useTranslate } from 'react-admin';
import { SectionCard } from '../common/SectionCard';
import { useCompact } from '../compact/useCompact';
import { TRI_STATE_COLORS } from '../domain';
import { PracticesIcon, ProgramIcon, TodoIcon } from '../icons';
import { formatNumber, formatPercent } from '../lib/format';
import { PracticeChip } from '../practices/PracticeChip';
import { tokens } from '../theme';
import { STEP_STATES, TODO_KINDS, type Lever, type ProgramFigures, type StepCounts, type StepState, type TodoItem, type TodoKind } from './figures';
import { Hint, PROGRESS_COLOR, SegmentedBar, Swatch, Turning } from './parts';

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

type StepRow = { key: keyof ProgramFigures['steps']; label: string };

/** On a phone: the three steps side by side (each its count, its bar and its parts), one legend under them. */
const StepColumns = ({ figures, rows, describe }: { figures: ProgramFigures; rows: StepRow[]; describe: (counts: StepCounts) => string[] }) => {
    const [locale] = useLocaleState();
    const stateLabel = useStateLabel();
    const used = STEP_STATES.filter((state) => rows.some((row) => figures.steps[row.key][state] > 0));
    return (
        <>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', columnGap: 1.5 }}>
                {rows.map((row) => {
                    const counts = figures.steps[row.key];
                    return (
                        <Box key={row.key} sx={{ minWidth: 0 }}>
                            <Typography
                                variant="caption"
                                component="p"
                                sx={{
                                    fontWeight: 600,
                                    color: 'text.secondary',
                                    lineHeight: 1.25,
                                    minHeight: '2.5em',
                                    display: '-webkit-box',
                                    WebkitLineClamp: 2,
                                    WebkitBoxOrient: 'vertical',
                                    overflow: 'hidden',
                                }}
                            >
                                {row.label}
                            </Typography>
                            <Typography sx={{ fontSize: 17, fontWeight: 800, lineHeight: 1.3, mt: 0.25, mb: 0.5, fontVariantNumeric: 'tabular-nums' }}>
                                {formatNumber(counts.yes, locale)}
                                <Box component="span" sx={{ color: 'text.secondary', fontSize: 13, fontWeight: 500 }}>
                                    {' '}/ {formatNumber(figures.farms, locale)}
                                </Box>
                            </Typography>
                            <SegmentedBar
                                label={`${row.label} : ${describe(counts).join(', ')}`}
                                parts={STEP_STATES.map((state) => ({ key: state, value: counts[state], color: STEP_COLORS[state], label: stateLabel(state) }))}
                            />
                            <Stack direction="row" columnGap={0.75} flexWrap="wrap" sx={{ mt: 0.5, typography: 'caption', color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>
                                {STEP_STATES.filter((state) => counts[state] > 0).map((state) => (
                                    <Swatch key={state} color={STEP_COLORS[state]}>
                                        {formatNumber(counts[state], locale)}
                                    </Swatch>
                                ))}
                            </Stack>
                        </Box>
                    );
                })}
            </Box>
            <Stack
                direction="row"
                columnGap={1.5}
                rowGap={0.25}
                flexWrap="wrap"
                sx={{ mt: 1.25, pt: 1, borderTop: `1px solid ${tokens.divider}`, typography: 'caption', color: 'text.secondary' }}
            >
                {used.map((state) => (
                    <Swatch key={state} color={STEP_COLORS[state]}>
                        {stateLabel(state)}
                    </Swatch>
                ))}
            </Stack>
        </>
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
    const compact = useCompact();
    const stateLabel = useStateLabel();
    const rows: StepRow[] = [
        { key: 'report', label: translate('app.dashboard.step.report') },
        { key: 'plan', label: translate('app.dashboard.step.plan') },
        { key: 'practices', label: translate('app.dashboard.step.practices') },
    ];
    const describe = (counts: StepCounts) =>
        STEP_STATES.filter((state) => counts[state] > 0).map((state) => `${formatNumber(counts[state], locale)} ${stateLabel(state)}`);
    if (compact)
        return (
            <SectionCard
                title="app.dashboard.steps_title"
                subtitle={translate('app.dashboard.farms_taking_part', { smart_count: figures.farms })}
                icon={<ProgramIcon />}
                action={<SeeTracking />}
            >
                <StepColumns figures={figures} rows={rows} describe={describe} />
            </SectionCard>
        );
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
                                <Typography variant="body2" sx={{ fontWeight: 600, flex: 1 }}>
                                    {row.label}
                                </Typography>
                                <Typography variant="body2" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                                    {formatNumber(counts.yes, locale)}
                                    <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400 }}>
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
const SHOWN_PHONE = 5;

/** How many things of one kind are waiting, in a small box. */
const CountBadge = ({ count }: { count: number }) => (
    <Box
        sx={{
            minWidth: 34,
            height: 30,
            px: 0.75,
            borderRadius: '9px',
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
            bgcolor: tokens.surface,
            border: `1px solid ${tokens.divider}`,
            fontWeight: 700,
            fontSize: 15,
        }}
    >
        {count}
    </Box>
);

/** On a phone: a line per kind (its count, its name); a tapped one shows why it is waiting and its farms, each a link. One open at a time. */
const TodoLines = ({ figures, kinds, detail }: { figures: ProgramFigures; kinds: TodoKind[]; detail: (item: TodoItem) => string }) => {
    const translate = useTranslate();
    const [open, setOpen] = useState<TodoKind | null>(null);
    const base = useId();
    return (
        <Stack component="ul" sx={{ listStyle: 'none', p: 0, m: 0, mx: -1 }}>
            {kinds.map((kind, index) => {
                const items = figures.todo[kind];
                const isOpen = open === kind;
                const panel = `${base}-${kind}`;
                return (
                    <Box component="li" key={kind} sx={{ borderTop: index === 0 ? 0 : `1px solid ${tokens.divider}` }}>
                        <ButtonBase
                            onClick={() => setOpen(isOpen ? null : kind)}
                            aria-expanded={isOpen}
                            aria-controls={panel}
                            sx={{ width: '100%', justifyContent: 'flex-start', gap: 1.25, px: 1, py: 1, borderRadius: '10px', textAlign: 'left' }}
                        >
                            <CountBadge count={items.length} />
                            <Typography variant="body2" sx={{ fontWeight: 600, flex: 1, minWidth: 0 }}>
                                {translate(`app.dashboard.todo.${kind}`)}
                            </Typography>
                            <Turning open={isOpen} />
                        </ButtonBase>
                        <Collapse in={isOpen} id={panel} unmountOnExit>
                            <Box sx={{ pl: 'calc(8px + 34px + 10px)', pr: 1, pb: 1.25 }}>
                                <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 0.25 }}>
                                    {translate(`app.dashboard.todo.${kind}_hint`)}
                                </Typography>
                                <Stack component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }}>
                                    {items.slice(0, SHOWN_PHONE).map((item) => (
                                        <li key={item.key}>
                                            <Link
                                                component={RouterLink}
                                                to={item.to}
                                                underline="none"
                                                sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minHeight: 36, typography: 'body2', fontWeight: 600, color: 'text.primary' }}
                                            >
                                                <Box component="span" sx={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                    {item.farm}
                                                </Box>
                                                <Box component="span" sx={{ typography: 'caption', color: 'text.secondary', whiteSpace: 'nowrap' }}>
                                                    {detail(item)}
                                                </Box>
                                                <ChevronRightRoundedIcon aria-hidden sx={{ ml: 'auto', fontSize: 18, color: 'text.secondary' }} />
                                            </Link>
                                        </li>
                                    ))}
                                </Stack>
                                {items.length > SHOWN_PHONE && (
                                    <Link component={RouterLink} to="/tracking" variant="caption" underline="hover" sx={{ fontWeight: 600 }}>
                                        {translate('app.dashboard.todo.more', { smart_count: items.length - SHOWN_PHONE })}
                                    </Link>
                                )}
                            </Box>
                        </Collapse>
                    </Box>
                );
            })}
        </Stack>
    );
};

/** What is waiting, farm by farm: assessments and reports, then each practice's yearly follow-up. */
export const TodoCard = ({ figures }: { figures: ProgramFigures }) => {
    const translate = useTranslate();
    const compact = useCompact();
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
            ) : compact ? (
                <TodoLines figures={figures} kinds={kinds} detail={detail} />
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
                                <CountBadge count={items.length} />
                                <Box sx={{ minWidth: 0, flex: 1 }}>
                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                        {translate(`app.dashboard.todo.${kind}`)}
                                        <Hint title={translate(`app.dashboard.todo.${kind}_hint`)} />
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.25 }}>
                                        {items.slice(0, SHOWN).map((item, position) => (
                                            <Fragment key={item.key}>
                                                {position > 0 && ' · '}
                                                <Link component={RouterLink} to={item.to} color="inherit" underline="hover" sx={{ fontWeight: 500, color: 'text.primary' }}>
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

const SHOWN_LEVERS_PHONE = 3;

/** The practices the program's farms rely on, ranked by the reduction they are expected to bring each year. On a phone, the first three, then the rest on demand. */
export const LeversCard = ({ figures }: { figures: ProgramFigures }) => {
    const translate = useTranslate();
    const [locale] = useLocaleState();
    const compact = useCompact();
    const [all, setAll] = useState(false);
    const restId = useId();
    const { levers } = figures;
    const total = levers.reduce((sum, lever) => sum + lever.yearly, 0);
    const largest = levers[0]?.yearly || 1;
    const totalText =
        total > 0 ? (
            <Typography variant="body2" component="span" sx={{ fontWeight: 700, whiteSpace: 'nowrap', color: 'text.primary' }}>
                {formatNumber(total, locale, 1)}{' '}
                <Box component="span" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                    {translate('app.units.t_co2e')}
                </Box>
            </Typography>
        ) : undefined;
    const first = compact ? levers.slice(0, SHOWN_LEVERS_PHONE) : levers;
    const rest = compact ? levers.slice(SHOWN_LEVERS_PHONE) : [];
    const line = (lever: Lever) => (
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
    );
    return (
        <SectionCard
            title="app.dashboard.levers_title"
            // On a phone the total opens the subtitle: beside the title, it would push the title onto two lines.
            subtitle={
                compact && totalText ? (
                    <>
                        {totalText} · {translate('app.dashboard.levers_hint')}
                    </>
                ) : (
                    translate('app.dashboard.levers_hint')
                )
            }
            icon={<PracticesIcon />}
            action={compact ? undefined : totalText}
        >
            {levers.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                    {translate('app.dashboard.no_levers')}
                </Typography>
            ) : (
                <Stack gap={1.25}>
                    {first.map(line)}
                    {rest.length > 0 && (
                        <Box>
                            <Collapse in={all} id={restId}>
                                <Stack gap={1.25} sx={{ pb: 1 }}>
                                    {rest.map(line)}
                                </Stack>
                            </Collapse>
                            <Button
                                size="small"
                                onClick={() => setAll(!all)}
                                aria-expanded={all}
                                aria-controls={restId}
                                endIcon={<Turning open={all} sx={{ color: 'inherit' }} />}
                                sx={{ ml: -1 }}
                            >
                                {all ? translate('app.dashboard.levers_less') : translate('app.dashboard.levers_more', { smart_count: rest.length })}
                            </Button>
                        </Box>
                    )}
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
