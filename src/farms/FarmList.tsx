import { useEffect, useMemo, useState } from 'react';
import { Autocomplete, Box, Button, Chip, InputAdornment, Stack, TextField, Typography } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import { useNavigate } from 'react-router-dom';
import {
    CreateButton,
    DatagridConfigurable,
    FunctionField,
    Pagination,
    RecordContextProvider,
    ReferenceField,
    SelectColumnsButton,
    useGetList,
    useListContext,
    useLocaleState,
    useRecordContext,
    useTranslate,
    type RaRecord,
} from 'react-admin';
import { PhoneList, PhoneRow } from '../common/DataTable';
import { IconTool, PhoneFilterBar } from '../common/FilterBar';
import { ListPage } from '../common/ListPage';
import { useCompact } from '../compact/useCompact';
import { LocalDateField, LocalNumberField } from '../common/localized';
import { SectionCard } from '../common/SectionCard';
import { PRODUCTION_EMOJI, PRODUCTION_TYPES } from '../domain';
import { FarmsIcon } from '../icons';
import { formatNumber } from '../lib/format';
import { areaTint, tokens } from '../theme';

const asList = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : value ? [String(value)] : []);

const FarmFilterBar = () => {
    const translate = useTranslate();
    const phone = useCompact();
    const { filterValues, setFilters, total } = useListContext();
    const [search, setSearch] = useState<string>(String(filterValues.q ?? ''));
    const { data: producers = [] } = useGetList<RaRecord>('producers', {
        pagination: { page: 1, perPage: 500 },
        sort: { field: 'display_name', order: 'ASC' },
    });
    const update = (changes: Record<string, unknown>) => setFilters({ ...filterValues, ...changes }, undefined);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            if (String(filterValues.q ?? '') !== search) update({ q: search.trim() || undefined });
        }, 350);
        return () => window.clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search]);

    const productions = asList(filterValues['production_types@ov']);
    const producer = useMemo(() => producers.find((item) => item.id === filterValues.producer_id) ?? null, [producers, filterValues.producer_id]);
    const reset = () => {
        setSearch('');
        setFilters({}, undefined);
    };

    const searchBox = (
        <TextField
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={translate('app.farm.search')}
            size="small"
            margin="none"
            sx={{ flex: 2 }}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }}
        />
    );
    const producerPicker = (
        <Autocomplete
            size="small"
            options={producers}
            value={producer}
            getOptionLabel={(option) => String(option.display_name ?? '')}
            isOptionEqualToValue={(option, value) => option.id === value.id}
            onChange={(_event, value) => update({ producer_id: value?.id ?? undefined })}
            renderInput={(params) => <TextField {...params} margin="none" placeholder={translate('resources.farms.fields.producer_id')} />}
            sx={{ flex: 1.5, minWidth: 220 }}
        />
    );
    const productionChips = PRODUCTION_TYPES.map((code) => {
        const on = productions.includes(code);
        return (
            <Chip
                key={code}
                label={`${PRODUCTION_EMOJI[code]} ${translate(`app.production_type.${code}`)}`}
                color={on ? 'primary' : 'default'}
                variant={on ? 'filled' : 'outlined'}
                onClick={() => {
                    const next = on ? productions.filter((item) => item !== code) : [...productions, code];
                    update({ 'production_types@ov': next.length > 0 ? next : undefined });
                }}
            />
        );
    });

    if (phone) {
        return (
            <PhoneFilterBar
                searchBox={searchBox}
                active={(filterValues.producer_id ? 1 : 0) + (productions.length > 0 ? 1 : 0)}
                count={translate('app.farm.count', { smart_count: total ?? 0 })}
                onReset={reset}
            >
                {producerPicker}
                <Stack direction="row" gap={1} flexWrap="wrap" sx={{ '& .MuiChip-root': { height: 36, borderRadius: 18 } }}>
                    {productionChips}
                </Stack>
            </PhoneFilterBar>
        );
    }

    return (
        <Stack gap={1.5} sx={{ mb: 2 }}>
            <Stack direction={{ xs: 'column', md: 'row' }} gap={1.5}>
                {searchBox}
                {producerPicker}
            </Stack>
            <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
                {productionChips}
                <Box sx={{ flex: 1 }} />
                <Typography variant="body2" color="text.secondary">
                    {translate('app.farm.count', { smart_count: total ?? 0 })}
                </Typography>
                <IconTool title={translate('ra.action.select_columns')}>
                    <SelectColumnsButton />
                </IconTool>
                {Object.values(filterValues).some((value) => value !== undefined && value !== '') && (
                    <Button size="small" onClick={reset}>
                        {translate('app.filters.reset')}
                    </Button>
                )}
            </Stack>
        </Stack>
    );
};

/** The farm, and under it the producer it belongs to (a link to the producer). */
const FarmNameField = (_props: { source: string; label?: string }) => {
    const farm = useRecordContext();
    if (!farm) return null;
    const first = (farm.production_types as string[] | null)?.[0] as keyof typeof PRODUCTION_EMOJI | undefined;
    return (
        <Stack direction="row" alignItems="center" gap={1.25} sx={{ minWidth: 0 }}>
            <Box sx={{ width: 32, height: 32, borderRadius: '9px', display: 'grid', placeItems: 'center', bgcolor: areaTint('farms'), fontSize: 16, flexShrink: 0 }} aria-hidden>
                {first ? PRODUCTION_EMOJI[first] : '🏡'}
            </Box>
            <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 600, fontSize: 14, whiteSpace: 'nowrap' }}>{farm.name}</Typography>
                <Box
                    sx={{
                        whiteSpace: 'nowrap',
                        '& a, & span': { fontSize: '12.5px !important', fontWeight: 400, color: `${tokens.textSecondary} !important`, textDecoration: 'none' },
                        '& a:hover': { textDecoration: 'underline' },
                    }}
                >
                    <ReferenceField source="producer_id" reference="producers" link="show" />
                </Box>
            </Box>
        </Stack>
    );
};

/** What the farm raises, on one line. */
const ProductionsField = (_props: { source: string; label?: string; sortable?: boolean }) => {
    const farm = useRecordContext();
    const translate = useTranslate();
    const codes = (farm?.production_types as (keyof typeof PRODUCTION_EMOJI)[] | null) ?? [];
    if (codes.length === 0) return <span>—</span>;
    return (
        <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
            {codes.map((code) => `${PRODUCTION_EMOJI[code] ?? ''} ${translate(`app.production_type.${code}`)}`.trim()).join(' · ')}
        </Box>
    );
};

const TemperatureField = (_props: { source: string; label?: string }) => {
    const farm = useRecordContext();
    const [locale] = useLocaleState();
    if (farm?.average_temperature_c == null) return <span>—</span>;
    return <span>{formatNumber(Number(farm.average_temperature_c), locale, 1)} °C</span>;
};
TemperatureField.textAlign = 'right';

/** The farms on a phone: one line each (what it raises, its producer, where), a tap opens it. */
const FarmPhoneList = () => {
    const { data = [], isPending } = useListContext();
    const translate = useTranslate();
    const [locale] = useLocaleState();
    const navigate = useNavigate();
    if (!isPending && data.length === 0) {
        return (
            <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                {translate('ra.navigation.no_results')}
            </Typography>
        );
    }
    return (
        <PhoneList>
            {data.map((farm) => {
                const codes = (farm.production_types as (keyof typeof PRODUCTION_EMOJI)[] | null) ?? [];
                const place = [farm.city, farm.region].filter(Boolean).join(', ');
                return (
                    <RecordContextProvider key={farm.id} value={farm}>
                        <PhoneRow
                            onClick={() => navigate(`/farms/${farm.id}/show`)}
                            main={
                                <Stack direction="row" alignItems="center" gap={1.25} sx={{ minWidth: 0 }}>
                                    <Box
                                        aria-hidden
                                        sx={{ width: 38, height: 38, borderRadius: '11px', display: 'grid', placeItems: 'center', bgcolor: areaTint('farms'), fontSize: 19, flexShrink: 0 }}
                                    >
                                        {codes[0] ? PRODUCTION_EMOJI[codes[0]] : '🏡'}
                                    </Box>
                                    <Box sx={{ minWidth: 0 }}>
                                        <Typography sx={{ fontWeight: 650, fontSize: 15, lineHeight: 1.3 }} noWrap>
                                            {farm.name}
                                        </Typography>
                                        <Box
                                            sx={{
                                                fontSize: 13,
                                                color: 'text.secondary',
                                                whiteSpace: 'nowrap',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                                '& span': { fontSize: '13px !important', color: `${tokens.textSecondary} !important` },
                                            }}
                                        >
                                            <ReferenceField source="producer_id" reference="producers" link={false} />
                                        </Box>
                                    </Box>
                                </Stack>
                            }
                            details={[
                                codes.map((code) => translate(`app.production_type.${code}`)).join(' · '),
                                place,
                                farm.total_area_ha != null ? `${formatNumber(Number(farm.total_area_ha), locale, 1)} ha` : null,
                            ]
                                .filter(Boolean)
                                .map((text) => (
                                    <span key={String(text)}>{text}</span>
                                ))}
                            end={<ChevronRightRoundedIcon sx={{ color: 'text.disabled', mt: 1 }} />}
                        />
                    </RecordContextProvider>
                );
            })}
        </PhoneList>
    );
};

/**
 * Every farm, with the producer it belongs to: one line each, the columns
 * that tell farms apart; the temperature and the date it was added are a
 * click away in "Colonnes".
 */
export const FarmList = () => {
    const translate = useTranslate();
    const phone = useCompact();
    if (phone) {
        return (
            <ListPage sort={{ field: 'name', order: 'ASC' }} perPage={25} actions={false} component="div" pagination={false} title="app.menu.farms">
                <FarmFilterBar />
                <FarmPhoneList />
                <Pagination rowsPerPageOptions={[25, 50, 100]} />
                <CreateButton label="app.farm.add" />
            </ListPage>
        );
    }
    return (
        <ListPage sort={{ field: 'name', order: 'ASC' }} perPage={25} actions={false} component="div" pagination={false} title="app.menu.farms">
            <SectionCard title="app.farm.list_title" icon={<FarmsIcon />} subtitle={translate('app.farm.list_hint')} action={<CreateButton label="app.farm.add" variant="contained" />}>
                <FarmFilterBar />
                <DatagridConfigurable
                    rowClick="show"
                    bulkActionButtons={false}
                    omit={['average_temperature_c', 'created_at']}
                    sx={{ '& .RaDatagrid-headerCell, & .RaDatagrid-rowCell': { whiteSpace: 'nowrap' } }}
                >
                    <FarmNameField source="name" label="resources.farms.fields.name" />
                    <ProductionsField source="production_types" label="resources.farms.fields.production_types" sortable={false} />
                    <LocalNumberField source="total_area_ha" options={{ maximumFractionDigits: 1 }} />
                    <FunctionField
                        source="city"
                        label="app.farm.col_place"
                        render={(farm: RaRecord) => [farm.city, farm.region].filter(Boolean).join(', ') || '—'}
                    />
                    <TemperatureField source="average_temperature_c" />
                    <LocalDateField source="created_at" />
                </DatagridConfigurable>
                <Pagination rowsPerPageOptions={[25, 50, 100]} />
            </SectionCard>
        </ListPage>
    );
};
