import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import {
    useCanAccess,
    useCreate,
    useGetList,
    useGetMany,
    useLocaleState,
    useNotify,
    useRecordContext,
    useRefresh,
    useTranslate,
    type RaRecord,
} from 'react-admin';
import { useNavigate } from 'react-router-dom';
import { SectionCard } from '../common/SectionCard';
import { ToneChip } from '../common/fields';
import { ENROLLMENT_STATUS_COLORS, type EnrollmentStatus } from '../domain';
import { ProjectsIcon } from '../icons';
import { formatCalendarDate } from '../lib/format';
import { ProjectCard, ProjectGrid, type ProjectRecord } from '../projects/ProjectCard';

type Enrollment = RaRecord & { project_id: string; producer_id: string; status: EnrollmentStatus; enrolled_on: string | null };

const today = () => new Date().toISOString().slice(0, 10);

const EnrollDialog = ({ producerId, enrolled, onClose }: { producerId: RaRecord['id']; enrolled: Set<string>; onClose: () => void }) => {
    const translate = useTranslate();
    const notify = useNotify();
    const [create, { isPending }] = useCreate();
    const [projectId, setProjectId] = useState('');
    const [date, setDate] = useState(today());
    const { data: projects = [] } = useGetList<ProjectRecord>('projects', { pagination: { page: 1, perPage: 500 }, sort: { field: 'name', order: 'ASC' } });
    const available = projects.filter((project) => !enrolled.has(String(project.id)) && project.status !== 'cancelled' && project.status !== 'completed');

    const save = () =>
        create(
            'project_producers',
            { data: { project_id: projectId, producer_id: producerId, enrolled_on: date || null } },
            {
                onSuccess: () => {
                    notify('app.projects.enrolled', { type: 'success' });
                    onClose();
                },
                onError: (error) => notify(error instanceof Error ? error.message : 'ra.notification.http_error', { type: 'error' }),
            },
        );

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="xs">
            <DialogTitle>{translate('app.projects.enroll')}</DialogTitle>
            <DialogContent>
                <TextField select label={translate('resources.project_producers.fields.project_id')} value={projectId} onChange={(event) => setProjectId(event.target.value)}>
                    {available.map((project) => (
                        <MenuItem key={project.id} value={project.id}>
                            {project.code ? `${project.code} · ${project.name}` : project.name}
                        </MenuItem>
                    ))}
                </TextField>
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
                <Button variant="contained" disabled={!projectId || isPending} onClick={save}>
                    {translate('app.projects.enroll')}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

/** The projects a producer takes part in, as cards; managers enroll them in another one. */
export const ProducerProjectsPanel = () => {
    const producer = useRecordContext();
    const translate = useTranslate();
    const navigate = useNavigate();
    const refresh = useRefresh();
    const [locale] = useLocaleState();
    const [enrolling, setEnrolling] = useState(false);
    const { canAccess } = useCanAccess({ resource: 'projects', action: 'create' });
    const { data: enrollments = [], isPending } = useGetList<Enrollment>(
        'project_producers',
        { filter: { producer_id: producer?.id }, pagination: { page: 1, perPage: 200 }, sort: { field: 'created_at', order: 'DESC' } },
        { enabled: Boolean(producer) },
    );
    const ids = enrollments.map((enrollment) => enrollment.project_id);
    const { data: projects = [] } = useGetMany<ProjectRecord>('projects', { ids }, { enabled: ids.length > 0 });
    if (!producer || isPending) return null;

    return (
        <SectionCard
            title="app.tabs.projects"
            icon={<ProjectsIcon />}
            subtitle={translate('app.projects.of_producer_hint')}
            action={
                canAccess ? (
                    <Stack direction="row" gap={1}>
                        <Button
                            color="inherit"
                            onClick={() => navigate('/projects/create', { state: { record: { producer_list: [{ producer_id: producer.id }] } } })}
                            sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
                        >
                            {translate('app.projects.add')}
                        </Button>
                        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setEnrolling(true)}>
                            {translate('app.projects.enroll')}
                        </Button>
                    </Stack>
                ) : null
            }
        >
            {enrollments.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                    {translate('app.projects.none_for_producer')}
                </Typography>
            ) : (
                <ProjectGrid>
                    {enrollments.map((enrollment) => {
                        const project = projects.find((entry) => entry.id === enrollment.project_id);
                        if (!project) return null;
                        return (
                            <ProjectCard
                                key={enrollment.id}
                                project={project}
                                extra={
                                    <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
                                        <ToneChip color={ENROLLMENT_STATUS_COLORS[enrollment.status]} label={translate(`app.enrollment_status.${enrollment.status}`)} />
                                        {enrollment.enrolled_on && (
                                            <Typography variant="caption" color="text.secondary">
                                                {translate('app.projects.enrolled_on', { date: formatCalendarDate(enrollment.enrolled_on, locale) })}
                                            </Typography>
                                        )}
                                    </Stack>
                                }
                            />
                        );
                    })}
                </ProjectGrid>
            )}
            {enrolling && (
                <EnrollDialog
                    producerId={producer.id}
                    enrolled={new Set(ids)}
                    onClose={() => {
                        setEnrolling(false);
                        refresh();
                    }}
                />
            )}
        </SectionCard>
    );
};
