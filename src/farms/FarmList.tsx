import { useEffect, useMemo, useState } from 'react';
import { Autocomplete, Box, Button, Chip, InputAdornment, Stack, TextField, Typography } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import {
    CreateButton,
    Datagrid,
    List,
    Pagination,
    ReferenceField,
    TextField as TextValue,
    useGetList,
    useListContext,
    useLocaleState,
    useRecordContext,
    useTranslate,
    type RaRecord,
} from 'react-admin';
import { LocalDateField, LocalNumberField } from '../common/localized';
import { SectionCard } from '../common/SectionCard';
import { PRODUCTION_EMOJI, PRODUCTION_TYPES } from '../domain';
import { FarmsIcon } from '../icons';
import { formatNumber } from '../lib/format';
import { areaTint } from '../theme';

const asList = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : value ? [String(value)] : []);

const FarmFilterBar = () => {
    const translate = useTranslate();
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

    return (
        <Stack gap={1.5} sx={{ mb: 2 }}>
            <Stack direction={{ xs: 'column', md: 'row' }} gap={1.5}>
                <TextField
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={translate('app.farm.search')}
                    size="small"
                    margin="none"
                    sx={{ flex: 2 }}
                    slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }}
                />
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
            </Stack>
            <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
                {PRODUCTION_TYPES.map((code) => {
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
                })}
                <Box sx={{ flex: 1 }} />
                <Typography variant="body2" color="text.secondary">
                    {translate('app.farm.count', { smart_count: total ?? 0 })}
                </Typography>
                {Object.values(filterValues).some((value) => value !== undefined && value !== '') && (
                    <Button size="small" onClick={() => { setSearch(''); setFilters({}, undefined); }}>
                        {translate('app.filters.reset')}
                    </Button>
                )}
            </Stack>
        </Stack>
    );
};

const FarmNameField = (_props: { source: string; label?: string }) => {
    const farm = useRecordContext();
    if (!farm) return null;
    const first = (farm.production_types as string[] | null)?.[0] as keyof typeof PRODUCTION_EMOJI | undefined;
    return (
        <Stack direction="row" alignItems="center" gap={1.25}>
            <Box sx={{ width: 34, height: 34, borderRadius: '10px', display: 'grid', placeItems: 'center', bgcolor: areaTint('farms'), fontSize: 18, flexShrink: 0 }} aria-hidden>
                {first ? PRODUCTION_EMOJI[first] : '🏡'}
            </Box>
            <Typography variant="body2" sx={{ fontWeight: 700 }}>
                {farm.name}
            </Typography>
        </Stack>
    );
};

const ProductionsField = (_props: { source: string; label?: string }) => {
    const farm = useRecordContext();
    const translate = useTranslate();
    const codes = (farm?.production_types as (keyof typeof PRODUCTION_EMOJI)[] | null) ?? [];
    if (codes.length === 0) return <span>—</span>;
    return (
        <Stack direction="row" gap={0.5} flexWrap="wrap">
            {codes.map((code) => (
                <Chip key={code} size="small" variant="outlined" label={`${PRODUCTION_EMOJI[code] ?? ''} ${translate(`app.production_type.${code}`)}`} />
            ))}
        </Stack>
    );
};

const TemperatureField = (_props: { source: string; label?: string }) => {
    const farm = useRecordContext();
    const [locale] = useLocaleState();
    if (farm?.average_temperature_c == null) return <span>—</span>;
    return <span>{formatNumber(Number(farm.average_temperature_c), locale, 1)} °C</span>;
};
TemperatureField.textAlign = 'right';

/** Every farm, with the producer it belongs to. */
export const FarmList = () => {
    const translate = useTranslate();
    return (
        <List sort={{ field: 'name', order: 'ASC' }} perPage={25} actions={false} component="div" pagination={false} title="app.menu.farms">
            <SectionCard title="app.farm.list_title" icon={<FarmsIcon />} subtitle={translate('app.farm.list_hint')} action={<CreateButton label="app.farm.add" variant="contained" />}>
                <FarmFilterBar />
                <Datagrid rowClick="show" bulkActionButtons={false}>
                    <FarmNameField source="name" />
                    <ReferenceField source="producer_id" reference="producers" link="show" />
                    <ProductionsField source="production_types" />
                    <LocalNumberField source="total_area_ha" options={{ maximumFractionDigits: 1 }} />
                    <TextValue source="city" />
                    <TextValue source="region" />
                    <TemperatureField source="average_temperature_c" />
                    <LocalDateField source="created_at" />
                </Datagrid>
                <Pagination rowsPerPageOptions={[25, 50, 100]} />
            </SectionCard>
        </List>
    );
};
