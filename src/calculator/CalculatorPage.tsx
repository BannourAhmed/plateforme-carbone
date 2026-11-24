import { useEffect, useMemo, useState } from 'react';
import {
    Accordion,
    AccordionDetails,
    AccordionSummary,
    Alert,
    Autocomplete,
    Box,
    Button,
    ButtonBase,
    CircularProgress,
    Drawer,
    IconButton,
    MenuItem,
    Stack,
    Switch,
    TextField,
    Tooltip,
    Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import { Title, useDataProvider, useGetList, useLocaleState, useTranslate, type RaRecord } from 'react-admin';
import { NumberTextField } from '../common/NumberTextField';
import { IconTile, SectionCard } from '../common/SectionCard';
import {
    CATEGORY_EMOJI,
    DEFAULT_MANURE_SYSTEM,
    FARM_INPUT_FIELDS,
    GAS_COLORS,
    GWP_SETS,
    LIVESTOCK_CATEGORIES,
    MANURE_SYSTEMS,
    type LivestockCategory,
} from '../domain';
import { EmissionBreakdown } from '../estimates/EmissionBreakdown';
import { FORMULAS, gasLabel, type EmissionResult } from '../estimates/formulas';
import { CalculatorIcon, FarmsIcon, InputsIcon, LivestockIcon } from '../icons';
import { callRpc } from '../providers/dataProvider';
import { tokens } from '../theme';

type Row = {
    key: number;
    category: LivestockCategory;
    heads: number | null;
    system: string;
};
type Inputs = Record<(typeof FARM_INPUT_FIELDS)[number]['source'], number | null>;

const EMPTY_INPUTS = Object.fromEntries(FARM_INPUT_FIELDS.map((field) => [field.source, null])) as Inputs;

const FORMULA_GROUPS = [
    { gas: 'CH4', sources: ['enteric', 'manure_ch4'] },
    {
        gas: 'N2O',
        sources: [
            'manure_n2o',
            'manure_n2o_indirect',
            'pasture_n2o',
            'pasture_volatilisation',
            'pasture_leaching',
            'fertilizer_direct',
            'fertilizer_volatilisation',
            'fertilizer_leaching',
            'organic_direct',
            'organic_volatilisation',
            'organic_leaching',
        ],
    },
    { gas: 'CO2', sources: ['liming', 'urea', 'fuel'] },
] as const;

let nextKey = 1;

/** Every equation the engine uses, with what each symbol means, in a side panel. */
const FormulaDrawer = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
    const translate = useTranslate();
    return (
        <Drawer
            anchor="right"
            open={open}
            onClose={onClose}
            slotProps={{
                paper: { sx: { width: { xs: '100%', sm: 560 }, maxWidth: '100vw' } },
            }}
        >
            <Stack direction="row" alignItems="center" gap={1.25} sx={{ px: 2.5, pt: 2.5, pb: 1.5 }}>
                <IconTile>
                    <CalculatorIcon />
                </IconTile>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 700, lineHeight: 1.3 }}>
                        {translate('app.calculator.formulas')}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" component="p">
                        {translate('app.calculator.formulas_hint')}
                    </Typography>
                </Box>
                <IconButton onClick={onClose} aria-label={translate('ra.action.close')}>
                    <CloseIcon />
                </IconButton>
            </Stack>
            <Box sx={{ px: 2.5, pb: 3 }}>
                {FORMULA_GROUPS.map((group) => (
                    <Accordion
                        key={group.gas}
                        disableGutters
                        elevation={0}
                        sx={{
                            border: `1px solid ${tokens.divider}`,
                            borderRadius: '12px !important',
                            mb: 1,
                            '&:before': { display: 'none' },
                        }}
                    >
                        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                            <Stack direction="row" alignItems="center" gap={1}>
                                <Box
                                    sx={{
                                        width: 10,
                                        height: 10,
                                        borderRadius: '50%',
                                        bgcolor: GAS_COLORS[group.gas],
                                    }}
                                />
                                <Typography sx={{ fontWeight: 800 }}>{gasLabel(group.gas)}</Typography>
                                <Typography variant="body2" color="text.secondary">
                                    {translate(`app.emissions.gas.${group.gas}`)}
                                </Typography>
                            </Stack>
                        </AccordionSummary>
                        <AccordionDetails sx={{ pt: 0 }}>
                            <Stack gap={1.75}>
                                {group.sources.map((source) => (
                                    <Box key={source}>
                                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                            {translate(`app.emissions.source.${source}`)}
                                        </Typography>
                                        <Box
                                            component="code"
                                            sx={{
                                                display: 'block',
                                                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                                                fontSize: 13,
                                                bgcolor: tokens.surface,
                                                border: `1px solid ${tokens.divider}`,
                                                borderRadius: 1.5,
                                                px: 1,
                                                py: 0.5,
                                                my: 0.5,
                                            }}
                                        >
                                            {FORMULAS[source].equation}
                                        </Box>
                                        <Typography variant="caption" color="text.secondary" component="p" sx={{ whiteSpace: 'pre-line' }}>
                                            {translate(`app.emissions.legend.${source}`)}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary" component="p" sx={{ fontStyle: 'italic' }}>
                                            {FORMULAS[source].reference}
                                        </Typography>
                                    </Box>
                                ))}
                            </Stack>
                        </AccordionDetails>
                    </Accordion>
                ))}
                <Alert severity="info" icon={false} sx={{ borderRadius: 2.5, mt: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        CO₂e = CH₄ × PRP_CH₄ + N₂O × PRP_N₂O + CO₂
                    </Typography>
                    <Typography variant="caption">{translate('app.calculator.co2e_hint')}</Typography>
                </Alert>
            </Box>
        </Drawer>
    );
};

/** Fills the calculator from what a farm recorded for a year. */
const PrefillFromFarm = ({ onLoad }: { onLoad: (rows: Row[], inputs: Inputs, temperature: number | null, wet: boolean) => void }) => {
    const translate = useTranslate();
    const dataProvider = useDataProvider();
    const [farm, setFarm] = useState<RaRecord | null>(null);
    const [year, setYear] = useState<number | ''>('');
    const { data: farms = [] } = useGetList<RaRecord>('farms', {
        pagination: { page: 1, perPage: 500 },
        sort: { field: 'name', order: 'ASC' },
    });
    const { data: livestock = [] } = useGetList<RaRecord>(
        'livestock_inventories',
        {
            filter: { farm_id: farm?.id },
            pagination: { page: 1, perPage: 500 },
            sort: { field: 'year', order: 'DESC' },
        },
        { enabled: Boolean(farm) },
    );
    const { data: inputs = [] } = useGetList<RaRecord>(
        'farm_inputs',
        {
            filter: { farm_id: farm?.id },
            pagination: { page: 1, perPage: 100 },
            sort: { field: 'year', order: 'DESC' },
        },
        { enabled: Boolean(farm) },
    );
    const years = [...new Set([...livestock.map((row) => Number(row.year)), ...inputs.map((row) => Number(row.year))])].sort((a, b) => b - a);

    const load = async () => {
        if (!farm || year === '') return;
        const { data: fresh } = await dataProvider.getOne('farms', { id: farm.id });
        const ofYear = livestock.filter((row) => Number(row.year) === year);
        const yearInputs = inputs.find((row) => Number(row.year) === year);
        onLoad(
            ofYear.map((row) => ({
                key: nextKey++,
                category: row.category_code,
                heads: Number(row.head_count),
                system: row.manure_system,
            })),
            Object.fromEntries(FARM_INPUT_FIELDS.map((field) => [field.source, yearInputs ? Number(yearInputs[field.source]) || null : null])) as Inputs,
            fresh.average_temperature_c != null ? Number(fresh.average_temperature_c) : null,
            fresh.wet_climate !== false,
        );
    };

    return (
        <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5} alignItems={{ sm: 'center' }}>
            <Autocomplete
                size="small"
                options={farms}
                value={farm}
                getOptionLabel={(option) => String(option.name ?? '')}
                isOptionEqualToValue={(option, value) => option.id === value.id}
                onChange={(_event, value) => {
                    setFarm(value);
                    setYear('');
                }}
                renderInput={(params) => <TextField {...params} margin="none" label={translate('app.calculator.farm')} />}
                sx={{ flex: 2, minWidth: 200 }}
            />
            <TextField
                select
                size="small"
                margin="none"
                label={translate('app.calculator.year')}
                value={year}
                onChange={(event) => setYear(Number(event.target.value))}
                disabled={!farm || years.length === 0}
                sx={{ flex: 1, minWidth: 110 }}
            >
                {years.map((option) => (
                    <MenuItem key={option} value={option}>
                        {option}
                    </MenuItem>
                ))}
            </TextField>
            <Button variant="outlined" onClick={load} disabled={!farm || year === ''} startIcon={<FarmsIcon size={18} />}>
                {translate('app.calculator.load')}
            </Button>
        </Stack>
    );
};

/** A quick estimate from numbers typed in, without saving anything; the formulas are shown. */
export const CalculatorPage = () => {
    const translate = useTranslate();
    const [locale] = useLocaleState();
    const [temperature, setTemperature] = useState<number | null>(null);
    const [wet, setWet] = useState(true);
    const [gwp, setGwp] = useState<string>(GWP_SETS[0]);
    const [rows, setRows] = useState<Row[]>([]);
    const [inputs, setInputs] = useState<Inputs>(EMPTY_INPUTS);
    const [result, setResult] = useState<EmissionResult | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [formulasOpen, setFormulasOpen] = useState(false);

    const payload = useMemo(
        () => ({
            temperature_c: temperature,
            wet_climate: wet,
            livestock: rows
                .filter((row) => (row.heads ?? 0) > 0)
                .map((row) => ({
                    category: row.category,
                    head_count: row.heads,
                    manure_system: row.system,
                })),
            inputs: Object.fromEntries(Object.entries(inputs).map(([key, value]) => [key, value ?? 0])),
        }),
        [temperature, wet, rows, inputs],
    );

    useEffect(() => {
        let cancelled = false;
        const timer = window.setTimeout(async () => {
            setBusy(true);
            try {
                const data = await callRpc<EmissionResult>('preview_emission_estimate', { p_inputs: payload, p_gwp_set_code: gwp });
                if (!cancelled) {
                    setResult(data);
                    setError(null);
                }
            } catch (failure) {
                if (!cancelled) setError(failure instanceof Error ? failure.message : String(failure));
            } finally {
                if (!cancelled) setBusy(false);
            }
        }, 350);
        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [payload, gwp]);

    const addRow = (category: LivestockCategory) =>
        setRows((current) => [
            ...current,
            {
                key: nextKey++,
                category,
                heads: null,
                system: DEFAULT_MANURE_SYSTEM[category],
            },
        ]);
    const updateRow = (key: number, changes: Partial<Row>) => setRows((current) => current.map((row) => (row.key === key ? { ...row, ...changes } : row)));

    const reset = () => {
        setTemperature(null);
        setWet(true);
        setRows([]);
        setInputs(EMPTY_INPUTS);
    };

    const wetToggle = (
        <Tooltip title={translate('app.farm.wet_climate_hint')}>
            <Stack
                direction="row"
                alignItems="center"
                gap={1}
                sx={{
                    border: `1px solid ${tokens.border}`,
                    borderRadius: 2,
                    pl: 1.25,
                    pr: 0.5,
                    height: 40,
                    flexShrink: 0,
                }}
            >
                <Box component="span" sx={{ fontSize: 18 }} aria-hidden>
                    {wet ? '🌧️' : '🌵'}
                </Box>
                <Typography variant="body2" sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                    {translate(wet ? 'app.farm.wet_climate' : 'app.farm.dry_climate')}
                </Typography>
                <Switch size="small" checked={wet} onChange={(event) => setWet(event.target.checked)} />
            </Stack>
        </Tooltip>
    );

    return (
        <Box>
            <Title title={translate('app.menu.calculator')} />
            <Stack gap={2.5}>
                <SectionCard
                    title="app.calculator.title"
                    icon={<CalculatorIcon />}
                    subtitle={translate('app.calculator.subtitle')}
                    action={
                        <Button size="small" color="inherit" startIcon={<RestartAltIcon />} onClick={reset}>
                            {translate('app.calculator.reset')}
                        </Button>
                    }
                >
                    <Box
                        sx={{
                            display: 'grid',
                            gap: 2,
                            gridTemplateColumns: {
                                xs: 'minmax(0, 1fr)',
                                xl: 'minmax(0, 4fr) minmax(0, 6fr)',
                            },
                            alignItems: 'start',
                        }}
                    >
                        <PrefillFromFarm
                            onLoad={(loadedRows, loadedInputs, loadedTemperature, loadedWet) => {
                                setRows(loadedRows);
                                setInputs(loadedInputs);
                                setTemperature(loadedTemperature);
                                setWet(loadedWet);
                            }}
                        />
                        <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5} alignItems={{ sm: 'flex-start' }}>
                            <NumberTextField
                                size="small"
                                value={temperature}
                                onChange={setTemperature}
                                allowNegative
                                unit="°C"
                                label={translate('resources.farms.fields.average_temperature_c')}
                                helperText={translate('app.calculator.temperature_hint')}
                                sx={{ flex: 1, minWidth: 150, m: 0 }}
                            />
                            <TextField
                                select
                                size="small"
                                margin="none"
                                label={translate('app.estimate.gwp_set')}
                                value={gwp}
                                onChange={(event) => setGwp(event.target.value)}
                                sx={{ flex: 1.3, minWidth: 0 }}
                            >
                                {GWP_SETS.map((code) => (
                                    <MenuItem key={code} value={code}>
                                        {translate(`app.estimate.gwp.${code}`)}
                                    </MenuItem>
                                ))}
                            </TextField>
                            {wetToggle}
                        </Stack>
                    </Box>
                </SectionCard>

                <Box
                    sx={{
                        display: 'grid',
                        gap: 2.5,
                        gridTemplateColumns: {
                            xs: 'minmax(0, 1fr)',
                            lg: 'minmax(0, 7fr) minmax(0, 5fr)',
                            xl: 'minmax(0, 1fr) minmax(0, 1fr)',
                        },
                        alignItems: 'start',
                    }}
                >
                    <Stack gap={2.5}>
                        <SectionCard title="app.tabs.livestock" icon={<LivestockIcon />} subtitle={translate('app.calculator.livestock_hint')}>
                            <Box
                                sx={{
                                    display: 'grid',
                                    gap: 0.75,
                                    gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
                                    mb: 2,
                                }}
                            >
                                {LIVESTOCK_CATEGORIES.map((category) => (
                                    <Tooltip key={category} title={translate(`app.category.${category}`)}>
                                        <ButtonBase
                                            onClick={() => addRow(category)}
                                            aria-label={translate('app.calculator.add_category', {
                                                category: translate(`app.category.${category}`),
                                            })}
                                            sx={{
                                                justifyContent: 'flex-start',
                                                gap: 1,
                                                px: 1.25,
                                                py: 0.75,
                                                minHeight: 46,
                                                borderRadius: '12px',
                                                border: `1px solid ${tokens.border}`,
                                                bgcolor: 'background.paper',
                                                textAlign: 'left',
                                                '&:hover': {
                                                    borderColor: 'primary.main',
                                                    transform: 'translateY(-1px)',
                                                },
                                                transition: 'all 0.15s ease',
                                            }}
                                        >
                                            <Box component="span" sx={{ fontSize: 22, lineHeight: 1 }} aria-hidden>
                                                {CATEGORY_EMOJI[category]}
                                            </Box>
                                            <Typography component="span" variant="body2" sx={{ fontWeight: 600, lineHeight: 1.2 }}>
                                                {translate(`app.category_short.${category}`)}
                                            </Typography>
                                        </ButtonBase>
                                    </Tooltip>
                                ))}
                            </Box>
                            {rows.length === 0 && (
                                <Typography variant="body2" color="text.secondary">
                                    {translate('app.calculator.no_rows')}
                                </Typography>
                            )}
                            <Stack gap={1.25}>
                                {rows.map((row) => (
                                    <Stack
                                        key={row.key}
                                        direction={{ xs: 'column', sm: 'row' }}
                                        gap={1.25}
                                        alignItems={{ sm: 'center' }}
                                        sx={{
                                            p: 1.25,
                                            borderRadius: 3,
                                            border: `1px solid ${tokens.divider}`,
                                        }}
                                    >
                                        <Stack direction="row" alignItems="center" gap={1} sx={{ minWidth: 170 }}>
                                            <Box sx={{ fontSize: 26 }} aria-hidden>
                                                {CATEGORY_EMOJI[row.category]}
                                            </Box>
                                            <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                                {translate(`app.category_short.${row.category}`)}
                                            </Typography>
                                        </Stack>
                                        <NumberTextField
                                            size="small"
                                            value={row.heads}
                                            onChange={(heads) => updateRow(row.key, { heads })}
                                            unit={translate('app.livestock.heads_unit')}
                                            label={translate('app.calculator.heads')}
                                            sx={{ width: { sm: 150 } }}
                                        />
                                        <TextField
                                            select
                                            size="small"
                                            label={translate('resources.livestock_inventories.fields.manure_system')}
                                            value={row.system}
                                            onChange={(event) => updateRow(row.key, { system: event.target.value })}
                                            sx={{ flex: 1, minWidth: 0 }}
                                        >
                                            {MANURE_SYSTEMS.map((system) => (
                                                <MenuItem key={system} value={system}>
                                                    {translate(`app.manure_system.${system}`)}
                                                </MenuItem>
                                            ))}
                                        </TextField>
                                        <IconButton
                                            aria-label={translate('ra.action.remove')}
                                            onClick={() => setRows((current) => current.filter((item) => item.key !== row.key))}
                                        >
                                            <DeleteOutlineIcon />
                                        </IconButton>
                                    </Stack>
                                ))}
                            </Stack>
                        </SectionCard>
                        <SectionCard title="app.tabs.inputs" icon={<InputsIcon />} subtitle={translate('app.inputs.subtitle')}>
                            <Box
                                sx={{
                                    display: 'grid',
                                    gridTemplateColumns: {
                                        xs: 'minmax(0, 1fr)',
                                        sm: 'repeat(auto-fill, minmax(200px, 1fr))',
                                    },
                                    columnGap: 2,
                                    rowGap: 2,
                                    pt: 1,
                                }}
                            >
                                {FARM_INPUT_FIELDS.map((field) => (
                                    <NumberTextField
                                        key={field.source}
                                        value={inputs[field.source]}
                                        onChange={(value) =>
                                            setInputs((current) => ({
                                                ...current,
                                                [field.source]: value,
                                            }))
                                        }
                                        size="small"
                                        unit={field.unit}
                                        label={translate(`resources.farm_inputs.fields.${field.source}`)}
                                        sx={{ m: 0 }}
                                    />
                                ))}
                            </Box>
                        </SectionCard>
                    </Stack>

                    <Box sx={{ position: { lg: 'sticky' }, top: { lg: 72 } }}>
                        <SectionCard
                            title="app.calculator.result"
                            icon={<CalculatorIcon />}
                            subtitle={translate('app.emissions.hover_hint')}
                            action={
                                <Stack direction="row" alignItems="center" gap={1}>
                                    {busy && <CircularProgress size={18} />}
                                    <Button
                                        size="small"
                                        variant="outlined"
                                        onClick={() => setFormulasOpen(true)}
                                        startIcon={
                                            <Box
                                                component="span"
                                                sx={{
                                                    fontStyle: 'italic',
                                                    fontFamily: 'serif',
                                                    fontWeight: 700,
                                                }}
                                            >
                                                ƒx
                                            </Box>
                                        }
                                    >
                                        {translate('app.calculator.show_formulas')}
                                    </Button>
                                </Stack>
                            }
                        >
                            {error && (
                                <Alert severity="error" sx={{ mb: 2, borderRadius: 2.5 }}>
                                    {translate(error, { _: error })}
                                </Alert>
                            )}
                            {result ? (
                                result.lines.length === 0 ? (
                                    <Typography variant="body2" color="text.secondary">
                                        {translate('app.calculator.nothing_yet')}
                                    </Typography>
                                ) : (
                                    <EmissionBreakdown result={result} />
                                )
                            ) : (
                                <Box sx={{ display: 'grid', placeItems: 'center', py: 6 }}>
                                    <CircularProgress />
                                </Box>
                            )}
                            {result && result.temperature_given === false && result.lines.some((line) => line.source === 'manure_ch4') && (
                                <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1.5 }}>
                                    {translate('app.calculator.temperature_default', {
                                        temperature: result.temperature_c ?? 10,
                                    })}
                                </Typography>
                            )}
                            <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
                                {translate('app.calculator.not_saved', { locale })}
                            </Typography>
                        </SectionCard>
                    </Box>
                </Box>
            </Stack>
            <FormulaDrawer open={formulasOpen} onClose={() => setFormulasOpen(false)} />
        </Box>
    );
};
