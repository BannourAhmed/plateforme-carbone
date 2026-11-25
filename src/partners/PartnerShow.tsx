import type { ReactNode } from 'react';
import { Box, Card, CardActionArea, Chip, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import LanguageIcon from '@mui/icons-material/Language';
import MailOutlineIcon from '@mui/icons-material/MailOutline';
import PhoneOutlinedIcon from '@mui/icons-material/PhoneOutlined';
import {
    DeleteButton,
    Show,
    TabbedShowLayout,
    TabbedShowLayoutTabs,
    useCanAccess,
    useGetList,
    useGetMany,
    useLocaleState,
    useRecordContext,
    useTranslate,
    type RaRecord,
} from 'react-admin';
import { useNavigate } from 'react-router-dom';
import { countryName } from '../address/countries';
import { InlineEditSection } from '../common/InlineEditSection';
import { Info, InfoGrid, SectionCard } from '../common/SectionCard';
import { ToneChip } from '../common/fields';
import { ENROLLMENT_STATUS_COLORS, PARTNER_TYPE_EMOJI, type EnrollmentStatus, type PartnerType } from '../domain';
import { ContactIcon, IdentityIcon, LocationIcon, NotesIcon, PartnersIcon, ProducersIcon, ProjectsIcon, TeamIcon } from '../icons';
import { ProducerAvatar } from '../producers/ProducerAvatar';
import { ProjectCard, ProjectGrid, type ProjectRecord } from '../projects/ProjectCard';
import { RoleChips, rolesOf } from '../projects/PartnerRoles';
import { tokens } from '../theme';
import {
    PartnerAboutInputs,
    PartnerAddressInputs,
    PartnerContactPersonInputs,
    PartnerCoordinatesInputs,
    PartnerIdentityInputs,
    PartnerNotesInputs,
    websiteHref,
} from './PartnerForm';
import { EditablePartnerLogo, type PartnerLike } from './PartnerLogo';

type Partner = PartnerLike & {
    legal_name: string | null;
    partner_types: PartnerType[];
    status: 'active' | 'inactive';
    reference: string | null;
    business_number: string | null;
    website: string | null;
    email: string | null;
    phone: string | null;
    contact_name: string | null;
    contact_title: string | null;
    contact_email: string | null;
    contact_phone: string | null;
    city: string | null;
    region: string | null;
    description: string | null;
    notes: string | null;
};

type Participation = RaRecord & { project_id: string; partner_id: string; roles?: PartnerType[] };
type Enrollment = RaRecord & {
    project_id: string;
    farm_id: string;
    producer_id: string;
    status: EnrollmentStatus;
    farm: { id: string; name: string } | null;
    producer: { id: string; organization_id: string; display_name: string; avatar_path: string | null; city: string | null; region: string | null } | null;
    project: { id: string; name: string; code: string | null } | null;
};

const PartnerTitle = () => {
    const record = useRecordContext();
    return <span>{record?.name ?? ''}</span>;
};

/** The projects this partner takes part in, and its role in each. */
const useParticipations = (partnerId: RaRecord['id'] | undefined) => {
    const { data: rows = [] } = useGetList<Participation>(
        'project_partners',
        { filter: { partner_id: partnerId }, pagination: { page: 1, perPage: 500 }, sort: { field: 'created_at', order: 'DESC' } },
        { enabled: Boolean(partnerId) },
    );
    const projectIds = [...new Set(rows.map((row) => row.project_id))];
    const { data: projects = [] } = useGetMany<ProjectRecord>('projects', { ids: projectIds }, { enabled: projectIds.length > 0 });
    return { rows, projects, projectIds };
};

/** The producers whose farms take part in those projects (each with its farms in the projects it shares with the partner). */
const usePartnerProducers = (projectIds: string[]) => {
    const { data: enrollments = [] } = useGetList<Enrollment>(
        'project_farms',
        { filter: { project_id: projectIds }, pagination: { page: 1, perPage: 1000 }, sort: { field: 'created_at', order: 'ASC' } },
        { enabled: projectIds.length > 0 },
    );
    const producers = new Map<string, { producer: NonNullable<Enrollment['producer']>; enrollments: Enrollment[] }>();
    for (const enrollment of enrollments) {
        if (!enrollment.producer) continue;
        const entry = producers.get(enrollment.producer_id) ?? { producer: enrollment.producer, enrollments: [] };
        entry.enrollments.push(enrollment);
        producers.set(enrollment.producer_id, entry);
    }
    return [...producers.values()].sort((a, b) => a.producer.display_name.localeCompare(b.producer.display_name));
};

const HeroStat = ({ label, value }: { label: string; value: ReactNode }) => (
    <Box sx={{ px: 2, py: 1.25, borderRadius: 3, bgcolor: tokens.surface, border: `1px solid ${tokens.divider}`, minWidth: 110 }}>
        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }} component="div">
            {label}
        </Typography>
        <Typography sx={{ fontSize: 21, fontWeight: 800, lineHeight: 1.25 }}>{value}</Typography>
    </Box>
);

const PartnerHero = () => {
    const partner = useRecordContext<Partner>();
    const translate = useTranslate();
    const { projectIds } = useParticipations(partner?.id);
    const producers = usePartnerProducers(projectIds);
    if (!partner) return null;
    return (
        <Card sx={{ mb: 2.5, overflow: 'visible' }}>
            <Box
                sx={{
                    height: 104,
                    borderRadius: '14px 14px 0 0',
                    position: 'relative',
                    overflow: 'hidden',
                    background: 'linear-gradient(115deg, #123f4d 0%, #1c7c99 55%, #6fb3c4 100%)',
                }}
            >
                <Box aria-hidden sx={{ position: 'absolute', right: 28, top: -6, opacity: 0.18 }}>
                    <PartnersIcon size={120} />
                </Box>
            </Box>
            <Stack direction={{ xs: 'column', md: 'row' }} gap={{ xs: 1.5, md: 2.5 }} sx={{ px: { xs: 2, md: 3 }, pb: 2.5 }} alignItems={{ md: 'flex-end' }}>
                <Box sx={{ mt: -7 }}>
                    <EditablePartnerLogo partner={partner} />
                </Box>
                <Box sx={{ flex: 1, minWidth: 0, pt: { md: 1.5 } }}>
                    <Typography variant="h4" sx={{ fontWeight: 800, lineHeight: 1.15, wordBreak: 'break-word' }}>
                        {partner.name}
                    </Typography>
                    {partner.legal_name && partner.legal_name !== partner.name && (
                        <Typography variant="body2" color="text.secondary">
                            {partner.legal_name}
                        </Typography>
                    )}
                    <Stack direction="row" gap={0.75} flexWrap="wrap" alignItems="center" sx={{ mt: 1 }}>
                        <ToneChip
                            color={partner.status === 'active' ? '#1baf7a' : '#868d96'}
                            label={translate(`app.partner_status.${partner.status}`)}
                        />
                        {partner.partner_types.map((type) => (
                            <Chip key={type} size="small" variant="outlined" label={`${PARTNER_TYPE_EMOJI[type]} ${translate(`app.partner_type.${type}`)}`} />
                        ))}
                        {(partner.city || partner.region) && (
                            <Chip size="small" variant="outlined" label={`📍 ${[partner.city, partner.region].filter(Boolean).join(', ')}`} />
                        )}
                        {partner.website && (
                            <Tooltip title={partner.website}>
                                <IconButton size="small" component="a" href={websiteHref(partner.website)} target="_blank" rel="noreferrer" sx={{ border: `1px solid ${tokens.divider}` }}>
                                    <LanguageIcon fontSize="small" />
                                </IconButton>
                            </Tooltip>
                        )}
                        {partner.email && (
                            <Tooltip title={partner.email}>
                                <IconButton size="small" component="a" href={`mailto:${partner.email}`} sx={{ border: `1px solid ${tokens.divider}` }}>
                                    <MailOutlineIcon fontSize="small" />
                                </IconButton>
                            </Tooltip>
                        )}
                        {partner.phone && (
                            <Tooltip title={partner.phone}>
                                <IconButton size="small" component="a" href={`tel:${partner.phone}`} sx={{ border: `1px solid ${tokens.divider}` }}>
                                    <PhoneOutlinedIcon fontSize="small" />
                                </IconButton>
                            </Tooltip>
                        )}
                    </Stack>
                </Box>
                <Stack direction="row" gap={1} flexWrap="wrap">
                    <HeroStat label={translate('app.tabs.projects')} value={projectIds.length} />
                    <HeroStat label={translate('app.tabs.producers')} value={producers.length} />
                </Stack>
            </Stack>
        </Card>
    );
};

const IdentityView = () => {
    const partner = useRecordContext<Partner>();
    const translate = useTranslate();
    if (!partner) return null;
    return (
        <InfoGrid>
            <Info label="resources.partners.fields.name">{partner.name}</Info>
            <Info label="resources.partners.fields.legal_name">{partner.legal_name}</Info>
            <Info label="resources.partners.fields.partner_types" full>
                {partner.partner_types.length > 0
                    ? partner.partner_types.map((type) => translate(`app.partner_type.${type}`)).join(' · ')
                    : null}
            </Info>
            <Info label="resources.partners.fields.reference">{partner.reference}</Info>
            <Info label="resources.partners.fields.business_number">{partner.business_number}</Info>
        </InfoGrid>
    );
};

const ContactPersonView = () => {
    const partner = useRecordContext<Partner>();
    if (!partner) return null;
    return (
        <InfoGrid>
            <Info label="resources.partners.fields.contact_name">{partner.contact_name}</Info>
            <Info label="resources.partners.fields.contact_title">{partner.contact_title}</Info>
            <Info label="resources.partners.fields.contact_email">
                {partner.contact_email ? (
                    <Box component="a" href={`mailto:${partner.contact_email}`} sx={{ color: 'primary.main' }}>
                        {partner.contact_email}
                    </Box>
                ) : null}
            </Info>
            <Info label="resources.partners.fields.contact_phone">
                {partner.contact_phone ? (
                    <Box component="a" href={`tel:${partner.contact_phone}`} sx={{ color: 'primary.main' }}>
                        {partner.contact_phone}
                    </Box>
                ) : null}
            </Info>
        </InfoGrid>
    );
};

const CoordinatesView = () => {
    const partner = useRecordContext<Partner>();
    if (!partner) return null;
    return (
        <InfoGrid>
            <Info label="resources.partners.fields.website" full>
                {partner.website ? (
                    <Box component="a" href={websiteHref(partner.website)} target="_blank" rel="noreferrer" sx={{ color: 'primary.main', fontWeight: 600 }}>
                        {partner.website} ↗
                    </Box>
                ) : null}
            </Info>
            <Info label="resources.partners.fields.email">
                {partner.email ? (
                    <Box component="a" href={`mailto:${partner.email}`} sx={{ color: 'primary.main' }}>
                        {partner.email}
                    </Box>
                ) : null}
            </Info>
            <Info label="resources.partners.fields.phone">
                {partner.phone ? (
                    <Box component="a" href={`tel:${partner.phone}`} sx={{ color: 'primary.main' }}>
                        {partner.phone}
                    </Box>
                ) : null}
            </Info>
        </InfoGrid>
    );
};

const AddressView = () => {
    const partner = useRecordContext();
    const [locale] = useLocaleState();
    if (!partner) return null;
    return (
        <InfoGrid>
            <Info label="resources.partners.fields.address_line1" full>
                {[partner.address_line1, partner.address_line2].filter(Boolean).join(', ') || null}
            </Info>
            <Info label="resources.partners.fields.city">{partner.city}</Info>
            <Info label="resources.partners.fields.postal_code">{partner.postal_code}</Info>
            <Info label="resources.partners.fields.region">{partner.region}</Info>
            <Info label="resources.partners.fields.country_code">
                {countryName(partner.country_code, locale) || null}
            </Info>
        </InfoGrid>
    );
};

const TextView = ({ source }: { source: 'description' | 'notes' }) => {
    const partner = useRecordContext();
    return partner?.[source] ? (
        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
            {partner[source]}
        </Typography>
    ) : (
        <Typography variant="body2" color="text.disabled">
            —
        </Typography>
    );
};

/** The people of this partner who have access (partner users), for those who manage users. */
const PartnerUsersCard = () => {
    const partner = useRecordContext<Partner>();
    const translate = useTranslate();
    const { canAccess } = useCanAccess({ resource: 'memberships', action: 'list' });
    const { data: members = [] } = useGetList<RaRecord & { status: string; profile: { full_name: string | null; email: string } | null }>(
        'memberships',
        { filter: { partner_id: partner?.id }, pagination: { page: 1, perPage: 100 }, sort: { field: 'created_at', order: 'ASC' } },
        { enabled: Boolean(partner) && canAccess },
    );
    if (!partner || !canAccess) return null;
    return (
        <SectionCard title="app.partners.users" icon={<TeamIcon />} subtitle={translate('app.partners.users_hint')}>
            {members.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                    {translate('app.partners.no_users')}
                </Typography>
            ) : (
                <Stack gap={0.75}>
                    {members.map((member) => (
                        <Stack key={member.id} direction="row" gap={1} alignItems="center">
                            <Typography variant="body2" sx={{ fontWeight: 700, flex: 1, minWidth: 0 }} noWrap>
                                {member.profile?.full_name || member.profile?.email}
                            </Typography>
                            {member.status !== 'active' && <Chip size="small" label={translate(`app.member_status.${member.status}`)} />}
                        </Stack>
                    ))}
                </Stack>
            )}
        </SectionCard>
    );
};

const PartnerProfile = () => {
    const partner = useRecordContext<Partner>();
    if (!partner) return null;
    return (
        <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) 360px' }, alignItems: 'start' }}>
            <Stack gap={2.5}>
                <InlineEditSection title="app.sections.identity" icon={<PartnersIcon />} view={<IdentityView />} form={<PartnerIdentityInputs />} />
                <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' }, alignItems: 'start' }}>
                    <InlineEditSection title="app.partners.contact" icon={<IdentityIcon />} view={<ContactPersonView />} form={<PartnerContactPersonInputs />} />
                    <InlineEditSection title="app.sections.contact" icon={<ContactIcon />} view={<CoordinatesView />} form={<PartnerCoordinatesInputs />} />
                </Box>
                <InlineEditSection title="app.sections.address" icon={<LocationIcon />} view={<AddressView />} form={<PartnerAddressInputs />} />
                <InlineEditSection title="app.partners.about" icon={<NotesIcon />} view={<TextView source="description" />} form={<PartnerAboutInputs />} />
                <InlineEditSection title="app.sections.notes" icon={<NotesIcon />} view={<TextView source="notes" />} form={<PartnerNotesInputs />} />
            </Stack>
            <Stack gap={2.5}>
                <PartnerUsersCard />
                <DeleteButton
                    mutationMode="pessimistic"
                    redirect="list"
                    confirmTitle="app.partners.delete_title"
                    confirmContent="app.partners.delete_body"
                    label="app.partners.delete"
                    sx={{ alignSelf: 'flex-start' }}
                />
            </Stack>
        </Box>
    );
};

const PartnerProjects = () => {
    const partner = useRecordContext<Partner>();
    const translate = useTranslate();
    const { rows, projects } = useParticipations(partner?.id);
    if (!partner) return null;
    return (
        <SectionCard title="app.tabs.projects" icon={<ProjectsIcon />}>
            {projects.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                    {translate('app.partners.no_projects')}
                </Typography>
            ) : (
                <ProjectGrid>
                    {projects.map((project) => {
                        const roles = rolesOf(rows.find((row) => row.project_id === project.id));
                        return (
                            <ProjectCard
                                key={project.id}
                                project={project}
                                extra={
                                    roles.length > 0 ? (
                                        <Box>
                                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontWeight: 600, mb: 0.5 }}>
                                                {translate('app.projects.roles')}
                                            </Typography>
                                            <RoleChips roles={roles} />
                                        </Box>
                                    ) : null
                                }
                            />
                        );
                    })}
                </ProjectGrid>
            )}
        </SectionCard>
    );
};

const PartnerProducers = () => {
    const partner = useRecordContext<Partner>();
    const translate = useTranslate();
    const navigate = useNavigate();
    const { projectIds } = useParticipations(partner?.id);
    const producers = usePartnerProducers(projectIds);
    if (!partner) return null;
    return (
        <SectionCard title="app.tabs.producers" icon={<ProducersIcon />} subtitle={translate('app.partners.producers_hint')}>
            {producers.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                    {translate('app.partners.no_producers')}
                </Typography>
            ) : (
                <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(min(300px, 100%), 1fr))' }}>
                    {producers.map(({ producer, enrollments }) => (
                        <Card key={producer.id} sx={{ boxShadow: 'none' }}>
                            <CardActionArea onClick={() => navigate(`/producers/${producer.id}/show/projects`)} sx={{ p: 2, height: '100%' }}>
                                <Stack direction="row" gap={1.25} alignItems="center">
                                    <ProducerAvatar producer={producer as never} size={44} />
                                    <Box sx={{ minWidth: 0 }}>
                                        <Typography sx={{ fontWeight: 700 }} noWrap>
                                            {producer.display_name}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary" noWrap component="p">
                                            {[producer.city, producer.region].filter(Boolean).join(', ') || '—'}
                                        </Typography>
                                    </Box>
                                </Stack>
                                <Stack direction="row" gap={0.5} flexWrap="wrap" sx={{ mt: 1.25 }}>
                                    {enrollments.map((enrollment) => (
                                        <ToneChip
                                            key={enrollment.id}
                                            color={ENROLLMENT_STATUS_COLORS[enrollment.status]}
                                            label={`${enrollment.project?.code ?? enrollment.project?.name ?? ''} · ${enrollment.farm?.name ?? ''} · ${translate(`app.enrollment_status.${enrollment.status}`)}`}
                                        />
                                    ))}
                                </Stack>
                            </CardActionArea>
                        </Card>
                    ))}
                </Box>
            )}
        </SectionCard>
    );
};

export const PartnerShow = () => (
    <Show title={<PartnerTitle />} actions={false} component="div">
        <PartnerHero />
        <TabbedShowLayout tabs={<TabbedShowLayoutTabs variant="scrollable" scrollButtons="auto" allowScrollButtonsMobile />} sx={{ p: 0 }} spacing={0}>
            <TabbedShowLayout.Tab label="app.tabs.profile" icon={<PartnersIcon size={20} />} iconPosition="start">
                <PartnerProfile />
            </TabbedShowLayout.Tab>
            <TabbedShowLayout.Tab label="app.tabs.projects" path="projects" icon={<ProjectsIcon size={20} />} iconPosition="start">
                <PartnerProjects />
            </TabbedShowLayout.Tab>
            <TabbedShowLayout.Tab label="app.tabs.producers" path="producers" icon={<ProducersIcon size={20} />} iconPosition="start">
                <PartnerProducers />
            </TabbedShowLayout.Tab>
        </TabbedShowLayout>
    </Show>
);
