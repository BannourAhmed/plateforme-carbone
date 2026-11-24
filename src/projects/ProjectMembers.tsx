import { useState, type ReactNode } from 'react';
import {
    Autocomplete,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    IconButton,
    MenuItem,
    Stack,
    TextField,
    Tooltip,
    Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';
import {
    useCanAccess,
    useCreate,
    useDelete,
    useGetList,
    useLocaleState,
    useNotify,
    useRecordContext,
    useRefresh,
    useTranslate,
    useUpdate,
    type RaRecord,
} from 'react-admin';
import { Link } from 'react-router-dom';
import { SectionCard } from '../common/SectionCard';
import { ToneChip } from '../common/fields';
import { ENROLLMENT_STATUS_COLORS, ENROLLMENT_STATUSES, type EnrollmentStatus, type PartnerType } from '../domain';
import { PartnersIcon, ProducersIcon } from '../icons';
import { formatCalendarDate } from '../lib/format';
import { PartnerLogo, type PartnerLike } from '../partners/PartnerLogo';
import { ProducerAvatar } from '../producers/ProducerAvatar';
import { tokens } from '../theme';
import { RoleChips, RolePicker, SavedRolePicker, rolesInOrder, rolesOf } from './PartnerRoles';
import type { ProjectRecord } from './ProjectCard';

type PartnerRow = RaRecord & {
    project_id: string;
    partner_id: string;
    roles?: PartnerType[];
    partner: (PartnerLike & { partner_types: PartnerType[]; city: string | null; status: string }) | null;
};
type ProducerRow = RaRecord & {
    project_id: string;
    producer_id: string;
    status: EnrollmentStatus;
    enrolled_on: string | null;
    producer: { id: string; organization_id: string; display_name: string; avatar_path: string | null; city: string | null; region: string | null } | null;
};
type PartnerOption = PartnerLike & { partner_types: PartnerType[]; status: string };
type ProducerOption = { id: string; organization_id: string; display_name: string; avatar_path: string | null; city: string | null };

const useFailed = () => {
    const notify = useNotify();
    return (error: unknown) => notify(error instanceof Error ? error.message : 'ra.notification.http_error', { type: 'error' });
};

const Row = ({ children }: { children: ReactNode }) => (
    <Stack
        direction={{ xs: 'column', sm: 'row' }}
        gap={1.25}
        alignItems={{ sm: 'center' }}
        sx={{ p: 1.5, borderRadius: 3, border: `1px solid ${tokens.divider}`, bgcolor: 'background.paper' }}
    >
        {children}
    </Stack>
);

const AddPartnerDialog = ({ project, taken, onClose }: { project: ProjectRecord; taken: Set<string>; onClose: () => void }) => {
    const translate = useTranslate();
    const [create, { isPending }] = useCreate();
    const failed = useFailed();
    const [picked, setPicked] = useState<PartnerOption | null>(null);
    const [roles, setRoles] = useState<PartnerType[]>([]);
    const { data: partners = [] } = useGetList<PartnerOption>('partners', { pagination: { page: 1, perPage: 1000 }, sort: { field: 'name', order: 'ASC' } });
    const options = partners.filter((partner) => !taken.has(String(partner.id)) && partner.status === 'active');
    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="sm">
            <DialogTitle>{translate('app.projects.add_partner')}</DialogTitle>
            <DialogContent>
                <Autocomplete
                    options={options}
                    value={picked}
                    getOptionLabel={(partner) => partner.name}
                    isOptionEqualToValue={(option, value) => option.id === value.id}
                    onChange={(_event, value) => {
                        setPicked(value);
                        setRoles(rolesInOrder(value?.partner_types));
                    }}
                    renderOption={({ key, ...props }, partner) => (
                        <li key={key} {...props}>
                            <Stack direction="row" gap={1.25} alignItems="center">
                                <PartnerLogo partner={partner} size={28} />
                                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                    {partner.name}
                                </Typography>
                            </Stack>
                        </li>
                    )}
                    renderInput={(params) => <TextField {...params} label={translate('resources.project_partners.fields.partner_id')} />}
                />
                {picked && <RolePicker value={roles} onChange={setRoles} sx={{ mt: 1 }} />}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button onClick={onClose} color="inherit">
                    {translate('ra.action.cancel')}
                </Button>
                <Button
                    variant="contained"
                    disabled={!picked || isPending}
                    onClick={() =>
                        create(
                            'project_partners',
                            { data: { project_id: project.id, partner_id: picked?.id, roles } },
                            { onSuccess: onClose, onError: failed },
                        )
                    }
                >
                    {translate('ra.action.add')}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

/** A partner of the project: who it is (a link to its page), and what it does in the project. */
const ProjectPartnerItem = ({ row, editable, onRemove }: { row: PartnerRow; editable: boolean; onRemove: () => void }) => {
    const translate = useTranslate();
    const who = (
        <Stack direction="row" gap={1.25} alignItems="center" sx={{ flex: 1, minWidth: 0 }} component={Link} to={`/partners/${row.partner_id}/show`} style={{ color: 'inherit', textDecoration: 'none' }}>
            {row.partner && <PartnerLogo partner={row.partner} size={44} />}
            <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 800 }} noWrap>
                    {row.partner?.name}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap component="p">
                    {(row.partner?.partner_types ?? []).map((type) => translate(`app.partner_type.${type}`)).join(' · ') || row.partner?.city || ''}
                </Typography>
            </Box>
        </Stack>
    );
    if (!editable) {
        return (
            <Row>
                {who}
                <RoleChips roles={rolesOf(row)} />
            </Row>
        );
    }
    return (
        <Box sx={{ p: 1.5, borderRadius: 3, border: `1px solid ${tokens.divider}`, bgcolor: 'background.paper' }}>
            <Stack direction="row" gap={1} alignItems="center">
                {who}
                <Tooltip title={translate('app.projects.remove')}>
                    <IconButton onClick={onRemove}>
                        <CloseIcon />
                    </IconButton>
                </Tooltip>
            </Stack>
            <SavedRolePicker row={row} sx={{ mt: 1.25 }} />
        </Box>
    );
};

/** The project's partners, their roles, and (for managers) adding and removing them. */
export const ProjectPartnersPanel = () => {
    const project = useRecordContext<ProjectRecord>();
    const translate = useTranslate();
    const refresh = useRefresh();
    const failed = useFailed();
    const [adding, setAdding] = useState(false);
    const [remove] = useDelete();
    const { canAccess } = useCanAccess({ resource: 'project_partners', action: 'edit' });
    const { data: rows = [], refetch } = useGetList<PartnerRow>(
        'project_partners',
        { filter: { project_id: project?.id }, pagination: { page: 1, perPage: 200 }, sort: { field: 'created_at', order: 'ASC' } },
        { enabled: Boolean(project) },
    );
    if (!project) return null;
    const changed = () => {
        refetch();
        refresh();
    };

    return (
        <SectionCard
            title="app.tabs.partners"
            icon={<PartnersIcon />}
            action={
                canAccess ? (
                    <Button variant="contained" startIcon={<AddIcon />} onClick={() => setAdding(true)}>
                        {translate('app.projects.add_partner')}
                    </Button>
                ) : null
            }
        >
            <Stack gap={1}>
                {rows.map((row) => (
                    <ProjectPartnerItem
                        key={row.id}
                        row={row}
                        editable={canAccess === true}
                        onRemove={() => {
                            if (!window.confirm(translate('app.projects.confirm_remove_partner', { name: row.partner?.name ?? '' }))) return;
                            remove('project_partners', { id: row.id, previousData: row }, { mutationMode: 'pessimistic', onSuccess: changed, onError: failed });
                        }}
                    />
                ))}
            </Stack>
            {adding && (
                <AddPartnerDialog
                    project={project}
                    taken={new Set(rows.map((row) => row.partner_id))}
                    onClose={() => {
                        setAdding(false);
                        changed();
                    }}
                />
            )}
        </SectionCard>
    );
};

const AddProducerDialog = ({ project, taken, onClose }: { project: ProjectRecord; taken: Set<string>; onClose: () => void }) => {
    const translate = useTranslate();
    const [create, { isPending }] = useCreate();
    const failed = useFailed();
    const [picked, setPicked] = useState<ProducerOption | null>(null);
    const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
    const { data: producers = [] } = useGetList<ProducerOption>('producers', { pagination: { page: 1, perPage: 2000 }, sort: { field: 'display_name', order: 'ASC' } });
    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="sm">
            <DialogTitle>{translate('app.projects.add_producer')}</DialogTitle>
            <DialogContent>
                <Autocomplete
                    options={producers.filter((producer) => !taken.has(producer.id))}
                    value={picked}
                    getOptionLabel={(producer) => producer.display_name}
                    isOptionEqualToValue={(option, value) => option.id === value.id}
                    onChange={(_event, value) => setPicked(value)}
                    renderOption={({ key, ...props }, producer) => (
                        <li key={key} {...props}>
                            <Stack direction="row" gap={1.25} alignItems="center">
                                <ProducerAvatar producer={producer as never} size={28} />
                                <Box>
                                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                        {producer.display_name}
                                    </Typography>
                                    {producer.city && (
                                        <Typography variant="caption" color="text.secondary">
                                            {producer.city}
                                        </Typography>
                                    )}
                                </Box>
                            </Stack>
                        </li>
                    )}
                    renderInput={(params) => <TextField {...params} label={translate('resources.project_producers.fields.producer_id')} />}
                />
                <TextField
                    type="date"
                    label={translate('resources.project_producers.fields.enrolled_on')}
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                    slotProps={{ inputLabel: { shrink: true } }}
                />
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button onClick={onClose} color="inherit">
                    {translate('ra.action.cancel')}
                </Button>
                <Button
                    variant="contained"
                    disabled={!picked || isPending}
                    onClick={() =>
                        create(
                            'project_producers',
                            { data: { project_id: project.id, producer_id: picked?.id, enrolled_on: date || null } },
                            { onSuccess: onClose, onError: failed },
                        )
                    }
                >
                    {translate('app.projects.add_producer')}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

/** Who is enrolled, since when, and where they stand. */
export const ProjectProducersPanel = () => {
    const project = useRecordContext<ProjectRecord>();
    const translate = useTranslate();
    const refresh = useRefresh();
    const failed = useFailed();
    const [locale] = useLocaleState();
    const [adding, setAdding] = useState(false);
    const [update] = useUpdate();
    const [remove] = useDelete();
    const { canAccess } = useCanAccess({ resource: 'project_producers', action: 'edit' });
    const { data: rows = [], refetch } = useGetList<ProducerRow>(
        'project_producers',
        { filter: { project_id: project?.id }, pagination: { page: 1, perPage: 1000 }, sort: { field: 'created_at', order: 'ASC' } },
        { enabled: Boolean(project) },
    );
    if (!project) return null;
    const changed = () => {
        refetch();
        refresh();
    };

    return (
        <SectionCard
            title="app.tabs.producers"
            icon={<ProducersIcon />}
            action={
                canAccess ? (
                    <Button variant="contained" startIcon={<AddIcon />} onClick={() => setAdding(true)}>
                        {translate('app.projects.add_producer')}
                    </Button>
                ) : null
            }
        >
            <Stack gap={1}>
                {rows.map((row) => (
                    <Row key={row.id}>
                        <Stack direction="row" gap={1.25} alignItems="center" sx={{ flex: 1, minWidth: 0 }} component={Link} to={`/producers/${row.producer_id}/show/practices`} style={{ color: 'inherit', textDecoration: 'none' }}>
                            {row.producer && <ProducerAvatar producer={row.producer as never} size={44} />}
                            <Box sx={{ minWidth: 0 }}>
                                <Typography sx={{ fontWeight: 800 }} noWrap>
                                    {row.producer?.display_name}
                                </Typography>
                                <Typography variant="caption" color="text.secondary" noWrap component="p">
                                    {[
                                        [row.producer?.city, row.producer?.region].filter(Boolean).join(', '),
                                        row.enrolled_on ? translate('app.projects.enrolled_on', { date: formatCalendarDate(row.enrolled_on, locale) }) : null,
                                    ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </Typography>
                            </Box>
                        </Stack>
                        {canAccess ? (
                            <Stack direction="row" gap={0.5} alignItems="center">
                                <TextField
                                    select
                                    size="small"
                                    label={translate('resources.project_producers.fields.status')}
                                    value={row.status}
                                    onChange={(event) =>
                                        update(
                                            'project_producers',
                                            { id: row.id, data: { status: event.target.value }, previousData: row },
                                            { mutationMode: 'pessimistic', onSuccess: changed, onError: failed },
                                        )
                                    }
                                    sx={{ minWidth: 160, m: 0 }}
                                >
                                    {ENROLLMENT_STATUSES.map((status) => (
                                        <MenuItem key={status} value={status}>
                                            {translate(`app.enrollment_status.${status}`)}
                                        </MenuItem>
                                    ))}
                                </TextField>
                                <Tooltip title={translate('app.projects.remove')}>
                                    <IconButton
                                        onClick={() => {
                                            if (!window.confirm(translate('app.projects.confirm_remove_producer', { name: row.producer?.display_name ?? '' }))) return;
                                            remove('project_producers', { id: row.id, previousData: row }, { mutationMode: 'pessimistic', onSuccess: changed, onError: failed });
                                        }}
                                    >
                                        <CloseIcon />
                                    </IconButton>
                                </Tooltip>
                            </Stack>
                        ) : (
                            <ToneChip color={ENROLLMENT_STATUS_COLORS[row.status]} label={translate(`app.enrollment_status.${row.status}`)} />
                        )}
                    </Row>
                ))}
            </Stack>
            {adding && (
                <AddProducerDialog
                    project={project}
                    taken={new Set(rows.map((row) => row.producer_id))}
                    onClose={() => {
                        setAdding(false);
                        changed();
                    }}
                />
            )}
        </SectionCard>
    );
};
