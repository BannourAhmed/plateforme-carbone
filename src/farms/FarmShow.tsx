import { Box, Card, Chip, Stack, Typography } from '@mui/material';
import {
    DeleteButton,
    Show,
    TabbedShowLayout,
    TabbedShowLayoutTabs,
    useGetList,
    useGetOne,
    useLocaleState,
    useRecordContext,
    useTranslate,
    type RaRecord,
} from 'react-admin';
import { Link } from 'react-router-dom';
import { InlineEditSection } from '../common/InlineEditSection';
import { Info, InfoGrid, SectionCard } from '../common/SectionCard';
import { LatestDocumentsCard, PhotoCarousel, DocumentsTab } from '../documents';
import { useSignedUrl } from '../documents/storage';
import { PRODUCTION_EMOJI } from '../domain';
import { EstimatesTable } from '../estimates/EstimatesTable';
import { FarmPracticesPanel } from '../farmPractices';
import { latestPerFarm } from '../estimates/formulas';
import { NewEstimateButton } from '../estimates/NewEstimateButton';
import {
    ClimateIcon,
    DocumentsIcon,
    EmissionsIcon,
    FarmsIcon,
    IdentityIcon,
    InputsIcon,
    LivestockIcon,
    LocationIcon,
    NotesIcon,
    PracticesIcon,
    ProducersIcon,
    ProgramIcon,
} from '../icons';
import { formatNumber, formatTonnes } from '../lib/format';
import { FarmInputsPanel, LivestockPanel } from '../livestock';
import { ProducerAvatar } from '../producers/ProducerAvatar';
import { FarmProgramPanel } from '../program';
import { StatusDot } from '../common/fields';
import { FarmClimateInputs, FarmGeneralInputs, FarmLocationInputs, FarmNotesInputs } from './FarmForm';
import { tint, tokens } from '../theme';

type Farm = RaRecord & {
    organization_id: string;
    producer_id: string;
    name: string;
    production_types: (keyof typeof PRODUCTION_EMOJI)[] | null;
    total_area_ha: number | null;
    city: string | null;
    region: string | null;
    average_temperature_c: number | null;
    wet_climate: boolean;
    cooperative: string | null;
};

/** French farm names often start with "Ferme"; the default title would say it twice. */
const FarmTitle = () => {
    const record = useRecordContext();
    return <span>{record?.name ?? ''}</span>;
};

const Stat = ({ label, value, unit }: { label: string; value: string; unit?: string }) => (
    <Box sx={{ px: 2, py: 1.25, borderRadius: 3, bgcolor: 'rgba(255,255,255,0.14)', minWidth: 120 }}>
        <Typography variant="caption" sx={{ opacity: 0.85, fontWeight: 600 }}>
            {label}
        </Typography>
        <Typography sx={{ fontSize: 20, fontWeight: 800, lineHeight: 1.25 }}>
            {value}
            {unit && (
                <Box component="span" sx={{ fontSize: 12, fontWeight: 600, ml: 0.5, opacity: 0.85 }}>
                    {unit}
                </Box>
            )}
        </Typography>
    </Box>
);

const FarmHero = () => {
    const farm = useRecordContext<Farm>();
    const translate = useTranslate();
    const [locale] = useLocaleState();
    const { data: producer } = useGetOne('producers', { id: farm?.producer_id ?? '' }, { enabled: Boolean(farm) });
    const { data: cover = [] } = useGetList(
        'documents',
        { filter: { farm_id: farm?.id, file_kind: 'image' }, pagination: { page: 1, perPage: 1 }, sort: { field: 'created_at', order: 'DESC' } },
        { enabled: Boolean(farm) },
    );
    const { data: livestock = [] } = useGetList(
        'livestock_inventories',
        { filter: { farm_id: farm?.id }, pagination: { page: 1, perPage: 500 }, sort: { field: 'year', order: 'DESC' } },
        { enabled: Boolean(farm) },
    );
    const { data: estimates = [] } = useGetList(
        'emission_estimates',
        { filter: { farm_id: farm?.id }, pagination: { page: 1, perPage: 100 }, sort: { field: 'year', order: 'DESC' } },
        { enabled: Boolean(farm) },
    );
    const { data: coverUrl } = useSignedUrl(cover[0]?.file_path);
    if (!farm) return null;

    const latestYear = livestock[0]?.year;
    const heads = livestock.filter((row) => row.year === latestYear).reduce((sum, row) => sum + Number(row.head_count ?? 0), 0);
    const latest = latestPerFarm(estimates)[0];

    return (
        <Card sx={{ mb: 2.5, overflow: 'hidden', border: 0 }}>
            <Box
                sx={{
                    position: 'relative',
                    color: '#fff',
                    p: { xs: 2.5, md: 3 },
                    minHeight: 190,
                    display: 'flex',
                    alignItems: 'flex-end',
                    background: coverUrl
                        ? `linear-gradient(180deg, rgba(14, 28, 17, 0.15) 0%, rgba(14, 28, 17, 0.82) 100%), url("${coverUrl}") center / cover`
                        : 'linear-gradient(120deg, #3b2412 0%, #8a4a1e 48%, #c9833b 100%)',
                }}
            >
                {!coverUrl && (
                    <Box aria-hidden sx={{ position: 'absolute', right: 28, top: 10, fontSize: 96, opacity: 0.18, lineHeight: 1 }}>
                        🏡
                    </Box>
                )}
                <Stack direction={{ xs: 'column', md: 'row' }} gap={2} sx={{ width: '100%', position: 'relative' }} alignItems={{ md: 'flex-end' }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="h4" sx={{ fontWeight: 800, textShadow: '0 2px 12px rgba(0,0,0,0.35)' }}>
                            {farm.name}
                        </Typography>
                        <Stack direction="row" gap={0.75} flexWrap="wrap" sx={{ mt: 1.25 }}>
                            {producer && (
                                <Chip
                                    component={Link}
                                    to={`/producers/${producer.id}/show/farms`}
                                    clickable
                                    avatar={<ProducerAvatar producer={producer as never} size={24} />}
                                    label={producer.display_name}
                                    sx={{ bgcolor: tint(tokens.paper, 92), color: 'text.primary', fontWeight: 700 }}
                                />
                            )}
                            {(farm.production_types ?? []).map((code) => (
                                <Chip
                                    key={code}
                                    label={`${PRODUCTION_EMOJI[code] ?? ''} ${translate(`app.production_type.${code}`)}`}
                                    sx={{ bgcolor: 'rgba(255,255,255,0.18)', color: '#fff', backdropFilter: 'blur(4px)' }}
                                />
                            ))}
                            {(farm.city || farm.region) && (
                                <Chip
                                    label={`📍 ${[farm.city, farm.region].filter(Boolean).join(', ')}`}
                                    sx={{ bgcolor: 'rgba(255,255,255,0.18)', color: '#fff' }}
                                />
                            )}
                            {farm.cooperative && (
                                <Chip label={`🤝 ${farm.cooperative}`} sx={{ bgcolor: 'rgba(255,255,255,0.18)', color: '#fff' }} />
                            )}
                        </Stack>
                    </Box>
                    <Stack direction="row" gap={1} flexWrap="wrap">
                        <Stat
                            label={translate('resources.farms.fields.total_area_ha')}
                            value={farm.total_area_ha != null ? formatNumber(Number(farm.total_area_ha), locale, 1) : '—'}
                            unit={farm.total_area_ha != null ? 'ha' : undefined}
                        />
                        <Stat
                            label={latestYear ? translate('app.farm.livestock_of', { year: latestYear }) : translate('app.tabs.livestock')}
                            value={latestYear ? formatNumber(heads, locale, 0) : '—'}
                            unit={latestYear ? translate('app.livestock.heads_unit') : undefined}
                        />
                        <Stat
                            label={latest ? translate('app.farm.latest_estimate', { year: latest.year }) : translate('app.tabs.estimates')}
                            value={latest ? formatTonnes(Number(latest.co2e_kg), locale) : '—'}
                            unit={latest ? translate('app.units.t_co2e') : undefined}
                        />
                    </Stack>
                </Stack>
            </Box>
        </Card>
    );
};

const GeneralView = () => {
    const farm = useRecordContext<Farm>();
    const translate = useTranslate();
    const [locale] = useLocaleState();
    if (!farm) return null;
    return (
        <InfoGrid>
            <Info label="resources.farms.fields.name">{farm.name}</Info>
            <Info label="resources.farms.fields.total_area_ha">
                {farm.total_area_ha != null ? `${formatNumber(Number(farm.total_area_ha), locale, 2)} ha` : null}
            </Info>
            <Info label="resources.farms.fields.production_types" full>
                {(farm.production_types ?? []).length > 0 ? (
                    <Stack direction="row" gap={0.75} flexWrap="wrap">
                        {(farm.production_types ?? []).map((code) => (
                            <Chip key={code} size="small" variant="outlined" label={`${PRODUCTION_EMOJI[code] ?? ''} ${translate(`app.production_type.${code}`)}`} />
                        ))}
                    </Stack>
                ) : null}
            </Info>
        </InfoGrid>
    );
};

const LocationView = () => {
    const farm = useRecordContext();
    const translate = useTranslate();
    if (!farm) return null;
    const hasPoint = farm.latitude != null && farm.longitude != null;
    return (
        <InfoGrid>
            <Info label="resources.farms.fields.address_line1" full>
                {[farm.address_line1, [farm.postal_code, farm.city].filter(Boolean).join(' '), farm.region]
                    .filter(Boolean)
                    .join(', ') || null}
            </Info>
            <Info label="resources.farms.fields.country_code">
                {farm.country_code ? translate(`app.country.${farm.country_code}`, { _: farm.country_code }) : null}
            </Info>
            <Info label="app.farm.coordinates">
                {hasPoint ? (
                    <Box
                        component="a"
                        href={`https://www.openstreetmap.org/?mlat=${farm.latitude}&mlon=${farm.longitude}#map=14/${farm.latitude}/${farm.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        sx={{ color: 'primary.main', fontWeight: 600 }}
                    >
                        {farm.latitude}, {farm.longitude} ↗
                    </Box>
                ) : null}
            </Info>
        </InfoGrid>
    );
};

const ClimateView = () => {
    const farm = useRecordContext<Farm>();
    const translate = useTranslate();
    const [locale] = useLocaleState();
    if (!farm) return null;
    return (
        <InfoGrid>
            <Info label="resources.farms.fields.average_temperature_c">
                {farm.average_temperature_c != null ? (
                    `${formatNumber(Number(farm.average_temperature_c), locale, 1)} °C`
                ) : (
                    <Box component="span" sx={{ color: 'text.secondary' }}>
                        {translate('app.farm.temperature_missing')}
                    </Box>
                )}
            </Info>
            <Info label="resources.farms.fields.wet_climate">
                {farm.wet_climate === false ? `🌵 ${translate('app.farm.dry_climate')}` : `🌧️ ${translate('app.farm.wet_climate')}`}
            </Info>
        </InfoGrid>
    );
};

const NotesView = () => {
    const farm = useRecordContext();
    return farm?.notes ? (
        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
            {farm.notes}
        </Typography>
    ) : (
        <Typography variant="body2" color="text.disabled">
            —
        </Typography>
    );
};

const ProducerCard = () => {
    const farm = useRecordContext<Farm>();
    const translate = useTranslate();
    const { data: producer } = useGetOne('producers', { id: farm?.producer_id ?? '' }, { enabled: Boolean(farm) });
    if (!producer) return null;
    return (
        <SectionCard title="resources.farms.fields.producer_id" icon={<ProducersIcon size={20} />}>
            <Stack direction="row" gap={1.5} alignItems="center" component={Link} to={`/producers/${producer.id}/show`} sx={{ textDecoration: 'none', color: 'inherit' }}>
                <ProducerAvatar producer={producer as never} size={48} />
                <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 700 }} noWrap>
                        {producer.display_name}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" component="div">
                        <StatusDot status={producer.status} />
                    </Typography>
                    <Typography variant="caption" color="primary" sx={{ fontWeight: 700 }}>
                        {translate('app.farm.open_producer')}
                    </Typography>
                </Box>
            </Stack>
        </SectionCard>
    );
};

const FarmProfile = () => {
    const farm = useRecordContext<Farm>();
    if (!farm) return null;
    return (
        <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) 360px' }, alignItems: 'start' }}>
            <Stack gap={2.5}>
                <PhotoCarousel
                    filter={{ farm_id: String(farm.id) }}
                    upload={{ producerId: farm.producer_id, organizationId: farm.organization_id, farmId: String(farm.id) }}
                />
                <InlineEditSection title="app.farm.general" icon={<IdentityIcon tone="farms" />} view={<GeneralView />} form={<FarmGeneralInputs />} />
                <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' }, alignItems: 'start' }}>
                    <InlineEditSection title="app.sections.location" icon={<LocationIcon />} view={<LocationView />} form={<FarmLocationInputs />} />
                    <InlineEditSection title="app.farm.climate" icon={<ClimateIcon />} view={<ClimateView />} form={<FarmClimateInputs />} />
                </Box>
                <InlineEditSection title="app.sections.notes" icon={<NotesIcon />} view={<NotesView />} form={<FarmNotesInputs />} />
            </Stack>
            <Stack gap={2.5}>
                <ProducerCard />
                <LatestDocumentsCard filter={{ farm_id: String(farm.id) }} documentsPath={`/farms/${farm.id}/show/documents`} />
                <DeleteButton
                    mutationMode="pessimistic"
                    redirect={() => `/producers/${farm.producer_id}/show/farms`}
                    confirmTitle="app.farm.delete_title"
                    confirmContent="app.farm.delete_body"
                    label="app.farm.delete"
                    sx={{ alignSelf: 'flex-start' }}
                />
            </Stack>
        </Box>
    );
};

const EstimatesPanel = () => {
    const translate = useTranslate();
    return (
        <SectionCard title="app.tabs.estimates" icon={<EmissionsIcon />} subtitle={translate('app.estimate.panel_hint')} action={<NewEstimateButton />}>
            <EstimatesTable target="farm_id" />
        </SectionCard>
    );
};

const tabSx = { '& .MuiTab-root': { gap: 0.25 } };

/**
 * As in the workbook, a farm's reduction practices are only followed once its
 * "Pratiques de réduction" answer is yes or pending (asked in the Programme
 * tab); a farm that already has practices keeps the tab.
 */
const FarmTabs = () => {
    const farm = useRecordContext<Farm & { reduction_practices: string | null }>();
    const { total: practiceCount = 0 } = useGetList(
        'farm_practices',
        { filter: { farm_id: farm?.id }, pagination: { page: 1, perPage: 1 } },
        { enabled: Boolean(farm) },
    );
    const showsPractices = farm?.reduction_practices === 'yes' || farm?.reduction_practices === 'pending' || practiceCount > 0;
    return (
        <TabbedShowLayout tabs={<TabbedShowLayoutTabs variant="scrollable" scrollButtons="auto" allowScrollButtonsMobile />} sx={{ p: 0, ...tabSx }} spacing={0}>
            <TabbedShowLayout.Tab label="app.tabs.profile" icon={<FarmsIcon size={20} />} iconPosition="start">
                <FarmProfile />
            </TabbedShowLayout.Tab>
            <TabbedShowLayout.Tab label="app.tabs.program" path="program" icon={<ProgramIcon size={20} />} iconPosition="start">
                <FarmProgramPanel />
            </TabbedShowLayout.Tab>
            {showsPractices && (
                <TabbedShowLayout.Tab label="app.tabs.practices" path="practices" icon={<PracticesIcon size={20} />} iconPosition="start">
                    <FarmPracticesPanel />
                </TabbedShowLayout.Tab>
            )}
            <TabbedShowLayout.Tab label="app.tabs.livestock" path="livestock" icon={<LivestockIcon size={20} />} iconPosition="start">
                <LivestockPanel />
            </TabbedShowLayout.Tab>
            <TabbedShowLayout.Tab label="app.tabs.inputs" path="inputs" icon={<InputsIcon size={20} />} iconPosition="start">
                <FarmInputsPanel />
            </TabbedShowLayout.Tab>
            <TabbedShowLayout.Tab label="app.tabs.estimates" path="estimates" icon={<EmissionsIcon size={20} />} iconPosition="start">
                <EstimatesPanel />
            </TabbedShowLayout.Tab>
            <TabbedShowLayout.Tab label="app.tabs.documents" path="documents" icon={<DocumentsIcon size={20} />} iconPosition="start">
                <DocumentsTab of="farm" />
            </TabbedShowLayout.Tab>
        </TabbedShowLayout>
    );
};

export const FarmShow = () => (
    <Show title={<FarmTitle />} actions={false} component="div">
        <FarmHero />
        <FarmTabs />
    </Show>
);
