import { useMemo, useState } from 'react';
import {
    Alert,
    Box,
    Button,
    ButtonBase,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    MenuItem,
    Stack,
    TextField,
    Tooltip,
    Typography,
} from '@mui/material';
import { useDataProvider, useGetList, useGetMany, useNotify, useRefresh, useTranslate, useUpdate, type RaRecord } from 'react-admin';
import { useCompact } from '../compact/useCompact';
import type { TriState } from '../domain';
import { FarmsIcon } from '../icons';
import { usePracticeCatalogue } from '../practices/usePracticeCatalogue';
import { projectDefaults } from '../program/useFarmProjects';
import type { ProjectRecord } from '../projects/ProjectCard';
import { tint, tokens } from '../theme';
import type { FarmPractice } from './incentives';
import { PracticeTile } from './PracticeTile';

type Counted = RaRecord & { farm_practice_id: string | null };
type FarmAnswer = RaRecord & { reduction_practices: TriState | null };
type ProjectFarm = NonNullable<ProjectRecord['farms']>[number];

/** No practice has this id: `farm_practice_id@neq` it keeps the documents tied to a practice (null is never "not equal"). */
const NO_PRACTICE = '00000000-0000-0000-0000-000000000000';

/** Enrolled farms first, then those withdrawn or done; each by name. */
const sortFarms = (farms: ProjectFarm[]) =>
    [...farms].sort(
        (a, b) => Number(a.status !== 'enrolled') - Number(b.status !== 'enrolled') || (a.farm?.name ?? '').localeCompare(b.farm?.name ?? '', 'fr'),
    );

const hasYears = (practice: FarmPractice) => (practice.years ?? []).length > 0;

/** The farm's "Pratiques de réduction" answer lets it follow practices (yes, or pending). */
const followsPractices = (answer: TriState | null | undefined) => answer === 'yes' || answer === 'pending';

const sameSet = (a: ReadonlySet<string>, b: ReadonlySet<string>) => a.size === b.size && [...a].every((id) => b.has(id));

/** A farm in the list on the left: its name, its producer, how many practices are ticked, a dot when changed. */
const FarmItem = ({
    row,
    count,
    changed,
    selected,
    onSelect,
}: {
    row: ProjectFarm;
    count: number;
    changed: boolean;
    selected: boolean;
    onSelect: () => void;
}) => {
    const translate = useTranslate();
    const countText = translate('app.tracking.organized.practices_count', { smart_count: count });
    return (
        <ButtonBase
            onClick={onSelect}
            aria-current={selected ? 'true' : undefined}
            aria-label={`${row.farm?.name ?? ''} · ${countText}${changed ? ` · ${translate('app.farm_practices.unsaved')}` : ''}`}
            sx={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                px: 1.25,
                py: 1,
                textAlign: 'left',
                borderRadius: 2,
                bgcolor: selected ? tint(tokens.primary, 12, tokens.paper) : 'transparent',
                '&:hover': { bgcolor: selected ? tint(tokens.primary, 16, tokens.paper) : tokens.surfaceSunken },
            }}
        >
            <Box sx={{ minWidth: 0, flex: 1 }}>
                {/* The whole name: two farms often differ only at the end ("Ferme Gendron, Saint-Pie"). */}
                <Typography variant="body2" sx={{ fontWeight: selected ? 700 : 600, color: selected ? 'primary.main' : 'text.primary', overflowWrap: 'anywhere' }}>
                    {row.farm?.name}
                </Typography>
                <Typography variant="caption" color="text.secondary" component="div" noWrap>
                    {row.producer?.display_name}
                    {row.status !== 'enrolled' ? ` · ${translate(`app.enrollment_status.${row.status}`)}` : ''}
                </Typography>
            </Box>
            {changed && (
                <Tooltip title={translate('app.farm_practices.unsaved')}>
                    <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'primary.main', flexShrink: 0 }} />
                </Tooltip>
            )}
            <Tooltip title={countText}>
                <Box
                    component="span"
                    sx={{
                        minWidth: 24,
                        px: 0.75,
                        borderRadius: 999,
                        textAlign: 'center',
                        fontSize: 12.5,
                        fontWeight: 700,
                        lineHeight: '22px',
                        fontVariantNumeric: 'tabular-nums',
                        flexShrink: 0,
                        bgcolor: count > 0 ? tint(tokens.primary, 14, tokens.paper) : 'transparent',
                        color: count > 0 ? 'primary.main' : 'text.secondary',
                    }}
                >
                    {count > 0 ? count : '–'}
                </Box>
            </Tooltip>
        </ButtonBase>
    );
};

/** The farm being chosen for, above its practices: name and producer. */
const FarmLine = ({ row }: { row: ProjectFarm }) => {
    const translate = useTranslate();
    return (
        <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 1.25, minWidth: 0 }}>
            <FarmsIcon size={18} />
            <Typography sx={{ fontWeight: 700 }} noWrap>
                {row.farm?.name}
            </Typography>
            <Typography variant="body2" color="text.secondary" noWrap>
                {row.producer?.display_name}
                {row.status !== 'enrolled' ? ` · ${translate(`app.enrollment_status.${row.status}`)}` : ''}
            </Typography>
        </Stack>
    );
};

/**
 * "Which practices do the project's farms adopt?", from the project: the
 * farm's picker for each of its farms. Pick a farm (a list on the left, a
 * select on phones), tick its practices, go on to the next one: the choices
 * stay until one save files them all under the project. As on the farm, a
 * ticked practice is created with the project's years and an unticked one is
 * removed, unless it is already followed (years, notes or documents); a farm
 * whose "Pratiques de réduction" answer was no or empty now answers yes.
 */
export const ProjectPracticePicker = ({ project, initialFarmId, onClose }: { project: ProjectRecord; initialFarmId?: string; onClose: () => void }) => {
    const translate = useTranslate();
    const notify = useNotify();
    const refresh = useRefresh();
    const dataProvider = useDataProvider();
    // Through react-admin, so the farm's page shows its new answer at once (its record is cached).
    const [updateFarm] = useUpdate<FarmAnswer>();
    const phone = useCompact();
    const { practices: catalogue, isPending: cataloguePending } = usePracticeCatalogue();
    const farms = useMemo(() => sortFarms(project.farms ?? []), [project.farms]);
    const farmIds = farms.map((row) => row.farm_id);
    const [farmId, setFarmId] = useState(
        () => farms.find((row) => row.farm_id === initialFarmId)?.farm_id ?? farms.find((row) => row.status === 'enrolled')?.farm_id ?? farms[0]?.farm_id ?? '',
    );
    const row = farms.find((entry) => entry.farm_id === farmId);

    // The project's practices, every farm: what is saved, and the counts of the list.
    const {
        data: existing = [],
        isPending,
        refetch,
    } = useGetList<FarmPractice>('farm_practices', {
        filter: { project_id: project.id },
        pagination: { page: 1, perPage: 2000 },
        sort: { field: 'created_at', order: 'ASC' },
    });
    // The open farm's practices in every project (the same practice elsewhere is worth a word), its notes and documents.
    const enabled = Boolean(farmId);
    const { data: farmPractices = [] } = useGetList<FarmPractice>(
        'farm_practices',
        { filter: { farm_id: farmId }, pagination: { page: 1, perPage: 500 }, sort: { field: 'created_at', order: 'ASC' } },
        { enabled },
    );
    const { data: notes = [] } = useGetList<Counted>(
        'farm_practice_notes',
        { filter: { farm_id: farmId }, pagination: { page: 1, perPage: 2000 }, sort: { field: 'created_at', order: 'DESC' } },
        { enabled },
    );
    const { data: documents = [] } = useGetList<Counted>(
        'documents',
        { filter: { farm_id: farmId, 'farm_practice_id@neq': NO_PRACTICE }, pagination: { page: 1, perPage: 2000 }, sort: { field: 'created_at', order: 'DESC' } },
        { enabled },
    );
    // Each farm's "Pratiques de réduction" answer: choosing practices makes it yes.
    const { data: answers = [] } = useGetMany<FarmAnswer>('farms', { ids: farmIds }, { enabled: farmIds.length > 0 });

    // What is ticked on each farm the user changed; the others show what is saved.
    const [picked, setPicked] = useState<Record<string, ReadonlySet<string>>>({});
    const [saving, setSaving] = useState(false);

    const savedOf = (id: string) => existing.filter((practice) => practice.farm_id === id);
    const savedIds = (id: string): ReadonlySet<string> => new Set(savedOf(id).map((practice) => practice.practice_id));
    const selectionOf = (id: string) => picked[id] ?? savedIds(id);
    const isChanged = (id: string) => Boolean(picked[id]) && !sameSet(picked[id], savedIds(id));
    const changedFarms = farmIds.filter(isChanged);

    const selected = selectionOf(farmId);
    // A practice already followed cannot be unticked here (remove it from its own window).
    const followed = new Set(
        savedOf(farmId)
            .filter(
                (practice) =>
                    hasYears(practice) ||
                    notes.some((note) => note.farm_practice_id === practice.id) ||
                    documents.some((document) => document.farm_practice_id === practice.id),
            )
            .map((practice) => practice.practice_id),
    );
    const offered = catalogue.filter((entry) => entry.active || selected.has(entry.id));
    const elsewhere = farmPractices.filter((practice) => practice.farm_id === farmId && practice.project_id !== project.id);
    const noteFor = (practiceId: string) => {
        const other = elsewhere.find((practice) => practice.practice_id === practiceId);
        if (!other) return undefined;
        if (!other.project_id) return translate('app.farm_practices.also_no_project');
        const name = other.project?.code ? `${other.project.code} · ${other.project.name}` : (other.project?.name ?? '…');
        return translate('app.farm_practices.also_in_project', { name });
    };
    const answer = answers.find((farm) => String(farm.id) === farmId);

    const toggle = (practiceId: string) => {
        if (!farmId || followed.has(practiceId)) return;
        const next = new Set(selected);
        if (next.has(practiceId)) next.delete(practiceId);
        else next.add(practiceId);
        setPicked((current) => ({ ...current, [farmId]: next }));
    };

    /** Of these practices, those with notes or documents: they stay, even if the window did not show it yet. */
    const withHistory = async (ids: string[]) => {
        if (ids.length === 0) return new Set<string>();
        const query = { filter: { farm_practice_id: ids }, pagination: { page: 1, perPage: 1000 }, sort: { field: 'created_at', order: 'DESC' as const } };
        const [withNotes, withDocuments] = await Promise.all([
            dataProvider.getList<Counted>('farm_practice_notes', query),
            dataProvider.getList<Counted>('documents', query),
        ]);
        return new Set([...withNotes.data, ...withDocuments.data].map((entry) => String(entry.farm_practice_id)));
    };

    const save = async () => {
        setSaving(true);
        const defaults = projectDefaults(project);
        const counts = { added: 0, removed: 0 };
        const failed: Record<string, ReadonlySet<string>> = {};
        let problem: unknown = null;
        try {
            const unticked = changedFarms.flatMap((id) => savedOf(id).filter((practice) => !selectionOf(id).has(practice.practice_id) && !hasYears(practice)));
            const kept = await withHistory(unticked.map((practice) => String(practice.id)));
            for (const id of changedFarms) {
                const selection = selectionOf(id);
                const saved = savedOf(id);
                const before = savedIds(id);
                const toAdd = [...selection].filter((practiceId) => !before.has(practiceId));
                const toRemove = saved.filter((practice) => !selection.has(practice.practice_id) && !hasYears(practice) && !kept.has(String(practice.id)));
                try {
                    for (const practiceId of toAdd) {
                        await dataProvider.create('farm_practices', {
                            data: { farm_id: id, practice_id: practiceId, project_id: project.id, status: 'planned', ...defaults },
                        });
                        counts.added += 1;
                    }
                    for (const practice of toRemove) {
                        await dataProvider.delete('farm_practices', { id: practice.id, previousData: practice });
                        counts.removed += 1;
                    }
                    // The farm now adopts practices: its "Pratiques de réduction" answer says so.
                    const farm = answers.find((entry) => String(entry.id) === id);
                    if (toAdd.length > 0 && farm && !followsPractices(farm.reduction_practices)) {
                        await updateFarm('farms', { id, data: { reduction_practices: 'yes' }, previousData: farm }, { mutationMode: 'pessimistic', returnPromise: true });
                    }
                } catch (error) {
                    problem ??= error;
                    failed[id] = selection;
                }
            }
        } catch (error) {
            // Nothing was saved: the check before removing failed.
            problem = error;
            Object.assign(failed, picked);
        }
        refresh();
        if (problem) {
            // Keep what is left to save, against what is saved now.
            await refetch();
            setPicked(failed);
            setSaving(false);
            notify(problem instanceof Error ? problem.message : 'ra.notification.http_error', { type: 'error' });
            return;
        }
        setSaving(false);
        notify('app.farm_practices.farms_saved', { type: 'success', messageArgs: { ...counts, smart_count: changedFarms.length } });
        onClose();
    };

    const several = farms.length > 1;
    // The farm list on the left takes room: wider, so the practices still show two by two.
    const withList = several && !phone;
    const busy = isPending || cataloguePending;
    const tiles = (
        <>
            {answer && !followsPractices(answer.reduction_practices) && (
                <Alert severity="info" variant="outlined" sx={{ mb: 1.5, py: 0 }}>
                    {translate(answer.reduction_practices === 'no' ? 'app.farm_practices.answer_no' : 'app.farm_practices.answer_unset')}
                </Alert>
            )}
            {busy ? (
                <Box sx={{ py: 4, display: 'grid', placeItems: 'center' }}>
                    <CircularProgress size={26} />
                </Box>
            ) : (
                <Box sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))' }}>
                    {offered.map((entry) => (
                        <PracticeTile
                            key={entry.id}
                            practice={entry}
                            checked={selected.has(entry.id)}
                            locked={followed.has(entry.id)}
                            note={noteFor(entry.id)}
                            onToggle={() => toggle(entry.id)}
                        />
                    ))}
                </Box>
            )}
        </>
    );

    return (
        <Dialog open onClose={saving || changedFarms.length > 0 ? undefined : onClose} fullWidth maxWidth={withList ? 'lg' : 'md'}>
            <DialogTitle>{translate(several ? 'app.farm_practices.project_choose_title' : 'app.farm_practices.choose_title')}</DialogTitle>
            <DialogContent>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    {translate(several ? 'app.farm_practices.project_choose_hint' : 'app.farm_practices.choose_hint')}
                </Typography>
                {withList ? (
                    <Box sx={{ display: 'grid', gridTemplateColumns: '250px minmax(0, 1fr)', gap: 2.5, alignItems: 'start' }}>
                        <Box
                            component="nav"
                            aria-label={translate('app.farm_practices.project_farms')}
                            sx={{ position: 'sticky', top: 0, maxHeight: '62vh', overflowY: 'auto', pr: 0.5 }}
                        >
                            <Typography variant="overline" color="text.secondary" component="div" sx={{ px: 1.25, lineHeight: 2 }}>
                                {translate('app.farm_practices.project_farms')}
                            </Typography>
                            <Stack gap={0.25}>
                                {farms.map((entry) => (
                                    <FarmItem
                                        key={entry.farm_id}
                                        row={entry}
                                        count={selectionOf(entry.farm_id).size}
                                        changed={isChanged(entry.farm_id)}
                                        selected={entry.farm_id === farmId}
                                        onSelect={() => setFarmId(entry.farm_id)}
                                    />
                                ))}
                            </Stack>
                        </Box>
                        <Box sx={{ minWidth: 0 }}>
                            {row && <FarmLine row={row} />}
                            {tiles}
                        </Box>
                    </Box>
                ) : (
                    <>
                        {several ? (
                            <TextField
                                select
                                fullWidth
                                label={translate('resources.farm_practices.fields.farm_id')}
                                value={farmId}
                                onChange={(event) => setFarmId(event.target.value)}
                                sx={{ mb: 1.5 }}
                            >
                                {farms.map((entry) => (
                                    <MenuItem key={entry.farm_id} value={entry.farm_id}>
                                        {entry.farm?.name}
                                        {' · '}
                                        {translate('app.tracking.organized.practices_count', { smart_count: selectionOf(entry.farm_id).size })}
                                        {isChanged(entry.farm_id) ? ` · ${translate('app.farm_practices.unsaved').toLowerCase()}` : ''}
                                    </MenuItem>
                                ))}
                            </TextField>
                        ) : (
                            row && <FarmLine row={row} />
                        )}
                        {tiles}
                    </>
                )}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Stack direction="row" gap={1} sx={{ ml: 'auto' }}>
                    <Button onClick={onClose} color="inherit" disabled={saving}>
                        {translate('ra.action.cancel')}
                    </Button>
                    <Button variant="contained" onClick={save} disabled={saving || busy || changedFarms.length === 0}>
                        {translate('ra.action.save')}
                    </Button>
                </Stack>
            </DialogActions>
        </Dialog>
    );
};
