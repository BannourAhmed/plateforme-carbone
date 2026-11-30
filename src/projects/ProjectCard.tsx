import type { ReactNode } from 'react';
import { Box, Card, CardActionArea, Chip, Stack, Typography } from '@mui/material';
import { useLocaleState, useTranslate, type RaRecord } from 'react-admin';
import { useNavigate } from 'react-router-dom';
import { Bubbles, partnerBubbles, producerBubbles } from '../common/Bubbles';
import { ToneChip } from '../common/fields';
import { FillGrid } from '../common/FillGrid';
import { PROJECT_STATUS_COLORS, type EnrollmentStatus, type ProjectKind, type ProjectStatus } from '../domain';
import { ProjectsIcon } from '../icons';
import { formatCalendarDate, periodKey } from '../lib/format';
import type { PartnerLike } from '../partners/PartnerLogo';
import { areaTint, tokens } from '../theme';
import { takingPart } from './participation';
import { VoluntaryMark, kindOf } from './ProjectKind';

export type ProjectRecord = RaRecord & {
    organization_id: string;
    name: string;
    code: string | null;
    /** With partners, or a démarche volontaire (none). */
    kind?: ProjectKind;
    status: ProjectStatus;
    description: string | null;
    start_date: string | null;
    end_date: string | null;
    reference_year: number | null;
    /**
     * The first year counted for the follow-up, the incentives and the totals (src/projects/period.ts);
     * null = the year the project starts. Absent on a database before 20261129001000.
     */
    incentives_start_year?: number | null;
    adoption_incentive: number | null;
    performance_incentive: number | null;
    notes: string | null;
    /** Its third-party verifier, if one is named (an external party of type verifier; 20261128235000). */
    verifier_id?: string | null;
    partners?: { id: string; partner_id: string; partner: PartnerLike | null }[];
    /** The farms enrolled, each with its producer (public.project_farms); those taking part are the ones not withdrawn (./participation). */
    farms?: {
        id: string;
        status: EnrollmentStatus;
        farm_id: string;
        producer_id: string;
        farm: { id: string; name: string } | null;
        producer: { id: string; organization_id: string; display_name: string; avatar_path: string | null } | null;
    }[];
};

/** The producers taking part: those of the project's farms that take part (not withdrawn, see ./participation), each once. */
export const projectProducerIds = (project: Pick<ProjectRecord, 'farms'>) => [...new Set(takingPart(project.farms).map((row) => row.producer_id))];

/** Each producer taking part once, with their picture, for the bubbles. */
export const projectProducers = (project: Pick<ProjectRecord, 'farms'>) => [
    ...new Map(
        takingPart(project.farms)
            .filter((row) => row.producer)
            .map((row) => [row.producer_id, row.producer]),
    ).values(),
];

/** "Du 1 janv. 2027 au 31 déc. 2031", "Depuis le …", "Dates à préciser". */
export const usePeriodText = () => {
    const translate = useTranslate();
    const [locale] = useLocaleState();
    return (start: string | null | undefined, end: string | null | undefined) =>
        translate(periodKey(start, end), {
            start: start ? formatCalendarDate(start, locale) : '',
            end: end ? formatCalendarDate(end, locale) : '',
        });
};

export const ProjectStatusChip = ({ status, size }: { status: ProjectStatus; size?: 'small' | 'medium' }) => {
    const translate = useTranslate();
    return <ToneChip color={PROJECT_STATUS_COLORS[status]} label={translate(`app.project_status.${status}`)} size={size} />;
};

/**
 * Who takes part, as bubbles: the partners' logos (a démarche volontaire says
 * so instead), then the pictures of the farms' producers.
 */
export const ProjectPeople = ({ project, size = 30, linked = true }: { project: ProjectRecord; size?: number; linked?: boolean }) => {
    const translate = useTranslate();
    const partners = (project.partners ?? []).map((row) => row.partner);
    const producers = projectProducers(project);
    const farmCount = takingPart(project.farms).length;
    return (
        <Stack direction="row" gap={{ xs: 2, sm: 3 }} flexWrap="wrap" alignItems="center">
            {kindOf(project) === 'voluntary' ? (
                <Box sx={{ minWidth: 0, alignSelf: 'flex-end' }}>
                    <VoluntaryMark size={size} />
                </Box>
            ) : (
                <Box sx={{ minWidth: 0 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.5 }}>
                        {translate('app.projects.partner_count', { smart_count: partners.filter(Boolean).length })}
                    </Typography>
                    <Bubbles items={partnerBubbles(partners)} size={size} linked={linked} />
                </Box>
            )}
            <Box sx={{ minWidth: 0 }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.5 }}>
                    {`${translate('app.projects.producer_count', { smart_count: producers.length })} · ${translate('app.projects.farm_count', { smart_count: farmCount })}`}
                </Typography>
                <Bubbles items={producerBubbles(producers)} size={size} max={5} linked={linked} />
            </Box>
        </Stack>
    );
};

/** A project at a glance; `extra` adds a line (a partner's roles, an enrollment's status). */
export const ProjectCard = ({ project, extra }: { project: ProjectRecord; extra?: ReactNode }) => {
    const navigate = useNavigate();
    const translate = useTranslate();
    const period = usePeriodText();
    return (
        <Card sx={{ height: '100%' }}>
            <CardActionArea
                onClick={() => navigate(`/projects/${project.id}/show`)}
                sx={{ p: 2, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 1.5 }}
            >
                <Stack direction="row" gap={1.25} alignItems="flex-start">
                    <Box sx={{ width: 42, height: 42, borderRadius: '12px', display: 'grid', placeItems: 'center', bgcolor: areaTint('projects'), flexShrink: 0 }}>
                        <ProjectsIcon />
                    </Box>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography sx={{ fontWeight: 800, lineHeight: 1.3 }}>{project.name}</Typography>
                        <Typography variant="caption" color="text.secondary" component="p">
                            {[project.code, period(project.start_date, project.end_date)].filter(Boolean).join(' · ')}
                        </Typography>
                    </Box>
                    <ProjectStatusChip status={project.status} />
                </Stack>
                {extra}
                <Box sx={{ pt: 1.25, borderTop: `1px solid ${tokens.divider}` }}>
                    <ProjectPeople project={project} size={28} linked={false} />
                </Box>
                {project.reference_year && (
                    <Chip size="small" variant="outlined" label={translate('app.projects.reference_year', { year: project.reference_year })} sx={{ alignSelf: 'flex-start' }} />
                )}
            </CardActionArea>
        </Card>
    );
};

/** Project cards side by side, filling their rows: three take the whole width, never a slot left for a fourth. */
export const ProjectGrid = ({ children }: { children: ReactNode }) => <FillGrid min={340}>{children}</FillGrid>;
