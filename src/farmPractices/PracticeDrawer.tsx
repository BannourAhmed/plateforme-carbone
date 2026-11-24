import { useState, type ReactNode } from 'react';
import {
    Box,
    Button,
    Chip,
    Drawer,
    IconButton,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    Tooltip,
    Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import AttachFileIcon from '@mui/icons-material/AttachFile';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import CloseIcon from '@mui/icons-material/Close';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import {
    RecordContextProvider,
    ReferenceManyField,
    useCanAccess,
    useCreate,
    useDelete,
    useGetList,
    useGetOne,
    useLocaleState,
    useNotify,
    usePermissions,
    useRefresh,
    useTranslate,
    useUpdate,
    type RaRecord,
} from 'react-admin';
import { Link } from 'react-router-dom';
import { TriStateDot } from '../common/fields';
import { Info, InfoGrid } from '../common/SectionCard';
import { DocumentsTable } from '../documents/DocumentsGrid';
import { UploadDocumentsButton } from '../documents/UploadDocumentsButton';
import type { PracticeStatus } from '../domain';
import { DocumentsIcon, NotesIcon, PracticesIcon, ProjectsIcon } from '../icons';
import { formatNumber, yearsBetween } from '../lib/format';
import { PracticeChip } from '../practices/PracticeChip';
import { tokens } from '../theme';
import { FarmPracticeDialog } from './FarmPracticeDialog';
import { asNumber, estimatedTotal, followedYears, observedTotal, type FarmPractice, type PracticeYear } from './incentives';
import { NotesThread } from './NotesThread';
import { PracticeStatusChip, PracticeSteps } from './parts';
import { YearDialog } from './YearDialog';

const Block = ({ title, icon, action, children }: { title: string; icon: ReactNode; action?: ReactNode; children: ReactNode }) => {
    const translate = useTranslate();
    return (
        <Box sx={{ mt: 3 }}>
            <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 1.25 }}>
                {icon}
                <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 800, flex: 1 }}>
                    {translate(title)}
                </Typography>
                {action}
            </Stack>
            {children}
        </Box>
    );
};

type ProofDocument = RaRecord & { title: string; document_date: string | null; created_at: string };

/** "YYYY-12-31", or today for the current year: the date a year's proof starts with. */
const endOfYear = (year: number) => {
    const today = new Date().toISOString().slice(0, 10);
    const end = `${year}-12-31`;
    return end > today ? today : end;
};

/**
 * The sheet's year columns for one practice: every year of its project (or of
 * its duration), the years before it was in place marked "not in place yet",
 * the proofs of each year, and the eligibility the database derives.
 */
const YearsTable = ({ practice, years, canEdit }: { practice: FarmPractice; years: number[]; canEdit: boolean }) => {
    const translate = useTranslate();
    const notify = useNotify();
    const refresh = useRefresh();
    const [locale] = useLocaleState();
    const [remove] = useDelete();
    const [create] = useCreate();
    const [update] = useUpdate();
    const [editing, setEditing] = useState<{ row: PracticeYear | null; year: number } | null>(null);
    const { data: proofs = [] } = useGetList<ProofDocument>('documents', {
        filter: { farm_practice_id: practice.id, category: 'proof' },
        pagination: { page: 1, perPage: 200 },
        sort: { field: 'document_date', order: 'ASC' },
    });
    const recorded = new Map((practice.years ?? []).map((row) => [row.year, row]));
    const allYears = [...new Set([...years, ...recorded.keys()])].sort((a, b) => a - b);
    const nextYear = allYears.find((year) => !recorded.has(year)) ?? (allYears.length > 0 ? allYears[allYears.length - 1] + 1 : new Date().getFullYear());
    const proofsOf = (year: number) => proofs.filter((proof) => Number((proof.document_date ?? proof.created_at).slice(0, 4)) === year);
    const failed = (error: unknown) => notify(error instanceof Error ? error.message : 'ra.notification.http_error', { type: 'error' });

    // A proof saved for a year: that year's proof is received.
    const proofReceived = (year: number) => () => {
        const row = recorded.get(year);
        if (!row) create('farm_practice_years', { data: { farm_practice_id: practice.id, year, proof_received: 'yes' } }, { onSuccess: () => refresh(), onError: failed });
        else if (row.proof_received !== 'yes') {
            update('farm_practice_years', { id: row.id, data: { proof_received: 'yes' }, previousData: row }, { mutationMode: 'pessimistic', onSuccess: () => refresh(), onError: failed });
        }
    };

    const proofCell = (year: number) => {
        const list = proofsOf(year);
        return (
            <Stack direction="row" alignItems="center" gap={0.5}>
                {list.map((proof) => (
                    <Tooltip key={proof.id} title={proof.title}>
                        <IconButton size="small" component={Link} to={`/documents/${proof.id}/show`} aria-label={proof.title}>
                            <DescriptionOutlinedIcon sx={{ fontSize: 17 }} />
                        </IconButton>
                    </Tooltip>
                ))}
                {canEdit && (
                    <UploadDocumentsButton
                        producerId={practice.producer_id}
                        organizationId={practice.organization_id}
                        farmId={practice.farm_id}
                        farmPracticeId={String(practice.id)}
                        initialCategory="proof"
                        initialDate={endOfYear(year)}
                        label="app.farm_practices.attach_proof"
                        variant="text"
                        size="small"
                        icon={<AttachFileIcon />}
                        onUploaded={proofReceived(year)}
                    />
                )}
            </Stack>
        );
    };

    return (
        <>
            {allYears.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                    {translate('app.farm_practices.no_years')}
                </Typography>
            ) : (
                <Box sx={{ overflowX: 'auto', border: `1px solid ${tokens.divider}`, borderRadius: 2.5 }}>
                    <Table size="small" sx={{ minWidth: 720 }}>
                        <TableHead>
                            <TableRow sx={{ bgcolor: tokens.surface }}>
                                <TableCell>{translate('resources.farm_practice_years.fields.year')}</TableCell>
                                <TableCell align="right">{translate('resources.farm_practice_years.fields.reduction_t')}</TableCell>
                                <TableCell>{translate('resources.farm_practice_years.fields.proof_received')}</TableCell>
                                <TableCell>{translate('resources.farm_practice_years.fields.advisor_verified')}</TableCell>
                                <TableCell>
                                    <Tooltip title={translate('app.farm_practices.eligibility_auto')}>
                                        <span>{translate('resources.farm_practice_years.fields.adoption_eligible')} ⓘ</span>
                                    </Tooltip>
                                </TableCell>
                                <TableCell padding="checkbox" />
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {allYears.map((year) => {
                                const row = recorded.get(year);
                                const before = practice.implemented_year != null && year < practice.implemented_year;
                                return (
                                    <TableRow key={year} hover sx={{ bgcolor: before && !row ? tokens.surface : undefined }}>
                                        <TableCell sx={{ fontWeight: 800 }}>{year}</TableCell>
                                        {row ? (
                                            <>
                                                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                                                    {row.reduction_t != null ? `${formatNumber(asNumber(row.reduction_t), locale, 2)} t` : '—'}
                                                    {row.reduction_pct != null && (
                                                        <Box component="span" sx={{ color: 'text.secondary', ml: 0.75 }}>
                                                            ({formatNumber(asNumber(row.reduction_pct), locale, 1)} %)
                                                        </Box>
                                                    )}
                                                </TableCell>
                                                <TableCell>
                                                    <Stack direction="row" alignItems="center" gap={0.5} flexWrap="wrap">
                                                        <TriStateDot value={row.proof_received} />
                                                        {proofCell(year)}
                                                    </Stack>
                                                </TableCell>
                                                <TableCell>
                                                    <TriStateDot value={row.advisor_verified} />
                                                </TableCell>
                                                <TableCell>
                                                    <TriStateDot value={row.adoption_eligible} />
                                                    {row.notes && (
                                                        <Tooltip title={row.notes}>
                                                            <Box component="span" sx={{ ml: 1, cursor: 'help' }}>
                                                                💬
                                                            </Box>
                                                        </Tooltip>
                                                    )}
                                                </TableCell>
                                                <TableCell padding="checkbox" sx={{ whiteSpace: 'nowrap' }}>
                                                    {canEdit && (
                                                        <>
                                                            <IconButton size="small" onClick={() => setEditing({ row, year })} aria-label={translate('ra.action.edit')}>
                                                                <EditOutlinedIcon sx={{ fontSize: 17 }} />
                                                            </IconButton>
                                                            <IconButton
                                                                size="small"
                                                                aria-label={translate('ra.action.delete')}
                                                                onClick={() => {
                                                                    if (!window.confirm(translate('app.farm_practices.confirm_delete_year', { year }))) return;
                                                                    remove(
                                                                        'farm_practice_years',
                                                                        { id: row.id, previousData: row },
                                                                        { mutationMode: 'pessimistic', onSuccess: () => refresh(), onError: failed },
                                                                    );
                                                                }}
                                                            >
                                                                <DeleteOutlineIcon sx={{ fontSize: 17 }} />
                                                            </IconButton>
                                                        </>
                                                    )}
                                                </TableCell>
                                            </>
                                        ) : before ? (
                                            <TableCell colSpan={5} sx={{ color: 'text.secondary' }}>
                                                <Stack direction="row" alignItems="center" gap={1}>
                                                    <TriStateDot value="na" />
                                                    <span>{translate('app.farm_practices.not_in_place')}</span>
                                                </Stack>
                                            </TableCell>
                                        ) : (
                                            <TableCell colSpan={5} sx={{ color: 'text.disabled' }}>
                                                {canEdit ? (
                                                    <Stack direction="row" alignItems="center" gap={1}>
                                                        <Button size="small" startIcon={<AddIcon />} onClick={() => setEditing({ row: null, year })}>
                                                            {translate('app.farm_practices.add_year')}
                                                        </Button>
                                                        {proofCell(year)}
                                                    </Stack>
                                                ) : (
                                                    '—'
                                                )}
                                            </TableCell>
                                        )}
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </Box>
            )}
            {canEdit && (
                <Button size="small" startIcon={<AddIcon />} onClick={() => setEditing({ row: null, year: nextYear })} sx={{ mt: 1 }}>
                    {translate('app.farm_practices.add_year')}
                </Button>
            )}
            {editing && (
                <YearDialog
                    practice={practice}
                    row={editing.row}
                    defaultYear={editing.year}
                    onClose={() => {
                        setEditing(null);
                        refresh();
                    }}
                />
            )}
        </>
    );
};

/**
 * Everything about one practice of a farm, beside the list: its progress (a
 * click on a step changes it), its details, its yearly follow-up, its notes
 * and its documents.
 */
export const PracticeDrawer = ({ practice, onClose }: { practice: FarmPractice | null; onClose: () => void }) => {
    const translate = useTranslate();
    const notify = useNotify();
    const refresh = useRefresh();
    const [locale] = useLocaleState();
    const [editing, setEditing] = useState(false);
    const [update] = useUpdate();
    const [remove] = useDelete();
    const { canAccess: canEdit = false } = useCanAccess({ resource: 'farm_practices', action: 'edit' });
    // Notes are the team's working notes: partner users do not read them (RLS), so no empty block either.
    const { permissions } = usePermissions<string[]>();
    const readsNotes = Array.isArray(permissions) && permissions.some((permission) => permission.startsWith('producers.read'));
    const { data: project } = useGetOne(
        'projects',
        { id: practice?.project_id ?? '' },
        { enabled: Boolean(practice?.project_id) },
    );

    const failed = (error: unknown) => notify(error instanceof Error ? error.message : 'ra.notification.http_error', { type: 'error' });
    const setStatus = (status: PracticeStatus) => {
        if (!practice || status === practice.status) return;
        // Back to planned or in progress: it is not in place, so no actual year (the database
        // would otherwise move it back to implemented).
        const data = (status === 'planned' || status === 'in_progress') && practice.implemented_year != null ? { status, implemented_year: null } : { status };
        update('farm_practices', { id: practice.id, data, previousData: practice }, { mutationMode: 'pessimistic', onSuccess: () => refresh(), onError: failed });
    };

    const projectYears = project ? yearsBetween(project.start_date, project.end_date) : [];

    return (
        <Drawer
            anchor="right"
            open={Boolean(practice)}
            onClose={onClose}
            slotProps={{ paper: { sx: { width: { xs: '100%', sm: 640, lg: 760 }, maxWidth: '100vw' } } }}
        >
            {practice && (
                <Box sx={{ p: { xs: 2, sm: 3 } }}>
                    <Stack direction="row" alignItems="flex-start" gap={1}>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                            <PracticeChip practice={practice.practice} tooltip={false} />
                            <Stack direction="row" gap={0.75} flexWrap="wrap" sx={{ mt: 1 }}>
                                {practice.farm && <Chip size="small" variant="outlined" label={`🏡 ${practice.farm.name}`} component={Link} to={`/farms/${practice.farm_id}/show/practices`} clickable />}
                                {practice.project ? (
                                    <Chip
                                        size="small"
                                        icon={<ProjectsIcon size={16} />}
                                        label={practice.project.code ? `${practice.project.code} · ${practice.project.name}` : practice.project.name}
                                        component={Link}
                                        to={`/projects/${practice.project_id}/show`}
                                        clickable
                                        variant="outlined"
                                    />
                                ) : (
                                    <Chip size="small" label={translate('app.farm_practices.no_project')} />
                                )}
                                <PracticeStatusChip status={practice.status} />
                            </Stack>
                        </Box>
                        {canEdit && (
                            <Tooltip title={translate('app.farm_practices.edit')}>
                                <IconButton onClick={() => setEditing(true)} aria-label={translate('app.farm_practices.edit')}>
                                    <EditOutlinedIcon />
                                </IconButton>
                            </Tooltip>
                        )}
                        <IconButton onClick={onClose} aria-label={translate('ra.action.close')}>
                            <CloseIcon />
                        </IconButton>
                    </Stack>

                    {practice.practice?.description && (
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
                            {practice.practice.description}
                        </Typography>
                    )}

                    <Box sx={{ mt: 2.5, p: 2, borderRadius: 3, bgcolor: tokens.surface, border: `1px solid ${tokens.divider}` }}>
                        <PracticeSteps status={practice.status} onChange={canEdit ? setStatus : undefined} />
                        <Stack direction="row" alignItems="center" gap={1} sx={{ mt: 1 }}>
                            {canEdit && (
                                <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>
                                    {translate('app.farm_practices.steps_hint')}
                                </Typography>
                            )}
                            {canEdit && (
                                <Button
                                    size="small"
                                    color={practice.status === 'abandoned' ? 'primary' : 'inherit'}
                                    onClick={() => setStatus(practice.status === 'abandoned' ? 'planned' : 'abandoned')}
                                >
                                    {translate(practice.status === 'abandoned' ? 'app.farm_practices.resume' : 'app.farm_practices.abandon')}
                                </Button>
                            )}
                        </Stack>
                    </Box>

                    <Box sx={{ mt: 2.5 }}>
                        <InfoGrid columns={3}>
                            <Info label="resources.farm_practices.fields.planned_year">{practice.planned_year}</Info>
                            <Info label="resources.farm_practices.fields.implemented_year">{practice.implemented_year}</Info>
                            <Info label="resources.farm_practices.fields.duration_years">
                                {practice.duration_years ? translate('app.farm_practices.years', { smart_count: practice.duration_years }) : null}
                            </Info>
                            <Info label="resources.farm_practices.fields.estimated_reduction_t">
                                {practice.estimated_reduction_t != null
                                    ? `${formatNumber(asNumber(practice.estimated_reduction_t), locale, 2)} ${translate('app.units.t_co2e')}`
                                    : null}
                            </Info>
                            <Info label="resources.farm_practices.fields.estimated_reduction_pct">
                                {practice.estimated_reduction_pct != null ? `${formatNumber(asNumber(practice.estimated_reduction_pct), locale, 1)} %` : null}
                            </Info>
                            <Info label="app.farm_practices.estimated_total">
                                {practice.estimated_total_t != null ? `${formatNumber(estimatedTotal(practice), locale, 1)} t CO₂e` : null}
                            </Info>
                            <Info label="app.farm_practices.observed_total">{`${formatNumber(observedTotal(practice), locale, 1)} t CO₂e`}</Info>
                            <Info label="resources.farm_practices.fields.fields">{practice.fields}</Info>
                            <Info label="resources.farm_practices.fields.area_ha">
                                {practice.area_ha != null ? `${formatNumber(asNumber(practice.area_ha), locale, 2)} ha` : null}
                            </Info>
                            <Info label="resources.farm_practices.fields.follow_up">
                                <TriStateDot value={practice.follow_up} />
                            </Info>
                            <Info label="resources.farm_practices.fields.cost_level">
                                {practice.cost_level ? translate(`app.cost_level.${practice.cost_level}`) : null}
                            </Info>
                            <Info label="resources.farm_practices.fields.subsidy">
                                <TriStateDot value={practice.subsidy} />
                            </Info>
                            <Info label="resources.farm_practices.fields.performance_eligible" full>
                                <TriStateDot value={practice.performance_eligible} />
                            </Info>
                        </InfoGrid>
                    </Box>

                    <Block title="app.farm_practices.yearly" icon={<PracticesIcon size={22} />}>
                        <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 1 }}>
                            {translate('app.farm_practices.yearly_hint')}
                        </Typography>
                        <YearsTable practice={practice} years={followedYears(practice, projectYears)} canEdit={canEdit} />
                    </Block>

                    {readsNotes && (
                        <Block title="app.farm_practices.notes" icon={<NotesIcon size={22} />}>
                            <NotesThread farmPracticeId={String(practice.id)} />
                        </Block>
                    )}

                    <Block
                        title="app.tabs.documents"
                        icon={<DocumentsIcon size={22} />}
                        action={
                            <UploadDocumentsButton
                                producerId={practice.producer_id}
                                organizationId={practice.organization_id}
                                farmId={practice.farm_id}
                                farmPracticeId={String(practice.id)}
                                variant="outlined"
                                size="small"
                            />
                        }
                    >
                        <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 1 }}>
                            {translate('app.farm_practices.documents_hint')}
                        </Typography>
                        <RecordContextProvider value={practice}>
                            <ReferenceManyField reference="documents" target="farm_practice_id" sort={{ field: 'created_at', order: 'DESC' }} perPage={50} label={false}>
                                <DocumentsTable />
                            </ReferenceManyField>
                        </RecordContextProvider>
                    </Block>

                    {canEdit && (
                        <Box sx={{ mt: 4, pt: 2, borderTop: `1px solid ${tokens.divider}` }}>
                            <Button
                                color="error"
                                startIcon={<DeleteOutlineIcon />}
                                onClick={() => {
                                    if (!window.confirm(translate('app.farm_practices.confirm_delete', { code: practice.practice?.code ?? '' }))) return;
                                    remove(
                                        'farm_practices',
                                        { id: practice.id, previousData: practice },
                                        {
                                            mutationMode: 'pessimistic',
                                            onSuccess: () => {
                                                notify('app.farm_practices.deleted', { type: 'success' });
                                                onClose();
                                                refresh();
                                            },
                                            onError: failed,
                                        },
                                    );
                                }}
                            >
                                {translate('ra.action.delete')}
                            </Button>
                        </Box>
                    )}

                    {editing && (
                        <FarmPracticeDialog
                            farm={{ id: practice.farm_id, producer_id: practice.producer_id }}
                            practice={practice}
                            onClose={() => {
                                setEditing(false);
                                refresh();
                            }}
                        />
                    )}
                </Box>
            )}
        </Drawer>
    );
};
