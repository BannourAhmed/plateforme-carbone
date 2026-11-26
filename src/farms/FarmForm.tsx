import { Box, ButtonBase, FormHelperText, Stack, Switch, Tooltip, Typography } from '@mui/material';
import {
    AutocompleteInput,
    FieldTitle,
    ReferenceInput,
    TextInput,
    maxLength,
    maxValue,
    minValue,
    required,
    useInput,
    useTranslate,
} from 'react-admin';
import { AddressFields } from '../address/AddressFields';
import { DecimalInput } from '../common/DecimalInput';
import { FormGrid } from '../common/SectionCard';
import { PRODUCTION_EMOJI, PRODUCTION_GROUPS, RETIRED_PRODUCTION_TYPES, type ProductionType } from '../domain';
import { tint, tokens } from '../theme';

/** One production as a tile that toggles: emoji, name, and its SCIAN code (the official title on hover). */
const ProductionTile = ({ code, on, retired, onToggle }: { code: ProductionType; on: boolean; retired?: boolean; onToggle: () => void }) => {
    const translate = useTranslate();
    const hint = translate(`app.production_type_hint.${code}`);
    return (
        <Tooltip title={hint} arrow placement="top" enterDelay={400}>
            <ButtonBase
                onClick={onToggle}
                aria-pressed={on}
                aria-label={translate(`app.production_type.${code}`)}
                sx={{
                    justifyContent: 'flex-start',
                    alignItems: 'center',
                    gap: 1,
                    px: 1.25,
                    py: 0.875,
                    textAlign: 'left',
                    borderRadius: '12px',
                    border: '1.5px solid',
                    borderColor: on ? 'primary.main' : tokens.border,
                    bgcolor: on ? tint(tokens.primary, 8) : 'background.paper',
                    opacity: retired && !on ? 0.7 : 1,
                    transition: 'all 0.15s ease',
                    '&:hover': { borderColor: 'primary.main' },
                }}
            >
                <Box component="span" sx={{ fontSize: 20, flexShrink: 0 }} aria-hidden>
                    {PRODUCTION_EMOJI[code]}
                </Box>
                <Box component="span" sx={{ minWidth: 0 }}>
                    <Box component="span" sx={{ display: 'block', fontSize: 14, fontWeight: on ? 700 : 600, lineHeight: 1.25 }}>
                        {translate(`app.production_type.${code}`)}
                    </Box>
                    <Box component="span" sx={{ display: 'block', fontSize: 11.5, color: 'text.secondary', lineHeight: 1.3 }}>
                        {retired ? translate('app.production_group.retired') : hint.split(' · ')[0]}
                    </Box>
                </Box>
            </ButtonBase>
        </Tooltip>
    );
};

/**
 * The farm's productions as tiles that toggle on and off, in the two groups of
 * the industry's classification (SCIAN: animal production, then crops).
 * Retired values only show on a farm that has one.
 */
export const ProductionTypesInput = ({ source = 'production_types' }: { source?: string }) => {
    const translate = useTranslate();
    const { field } = useInput({ source, defaultValue: [] });
    const value: ProductionType[] = Array.isArray(field.value) ? field.value : [];
    const toggle = (code: ProductionType) => field.onChange(value.includes(code) ? value.filter((item) => item !== code) : [...value, code]);
    const retired = RETIRED_PRODUCTION_TYPES.filter((code) => value.includes(code));
    const groups: [string, readonly ProductionType[]][] = [
        ['animals', PRODUCTION_GROUPS.animals],
        ['crops', [...PRODUCTION_GROUPS.crops, ...retired]],
    ];
    return (
        <Box sx={{ mb: 1.5 }}>
            <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.secondary', mb: 1 }}>
                <FieldTitle source={source} resource="farms" />
            </Typography>
            <Stack gap={1.25}>
                {groups.map(([group, codes]) => (
                    <Box key={group} role="group" aria-label={translate(`app.production_group.${group}`)}>
                        <Typography variant="caption" sx={{ display: 'block', fontWeight: 700, color: 'text.secondary', mb: 0.5, letterSpacing: 0.3 }}>
                            {translate(`app.production_group.${group}`)}
                        </Typography>
                        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(172px, 100%), 1fr))', gap: 0.75 }}>
                            {codes.map((code) => (
                                <ProductionTile
                                    key={code}
                                    code={code}
                                    on={value.includes(code)}
                                    retired={(RETIRED_PRODUCTION_TYPES as readonly string[]).includes(code)}
                                    onToggle={() => toggle(code)}
                                />
                            ))}
                        </Box>
                    </Box>
                ))}
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
                {translate('app.production_group.source')}
            </Typography>
        </Box>
    );
};

/** Humid or dry climate: decides whether nitrogen leaching is counted. */
export const WetClimateInput = () => {
    const translate = useTranslate();
    const { field } = useInput({ source: 'wet_climate', defaultValue: true });
    return (
        <Box sx={{ border: `1px solid ${tokens.border}`, borderRadius: 3, px: 1.5, py: 1, mb: 1 }}>
            <Stack direction="row" alignItems="center" gap={1.5}>
                <Box component="span" sx={{ fontSize: 22 }} aria-hidden>
                    {field.value === false ? '🌵' : '🌧️'}
                </Box>
                <Box sx={{ flex: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {translate(field.value === false ? 'app.farm.dry_climate' : 'app.farm.wet_climate')}
                    </Typography>
                    <FormHelperText sx={{ m: 0 }}>{translate('app.farm.wet_climate_hint')}</FormHelperText>
                </Box>
                <Switch checked={field.value !== false} onChange={(event) => field.onChange(event.target.checked)} />
            </Stack>
        </Box>
    );
};

export const FarmGeneralInputs = ({ isCreate = false }: { isCreate?: boolean }) => (
    <>
        {isCreate && (
            <ReferenceInput source="producer_id" reference="producers" sort={{ field: 'display_name', order: 'ASC' }}>
                <AutocompleteInput optionText="display_name" validate={required()} />
            </ReferenceInput>
        )}
        <TextInput source="name" validate={[required(), maxLength(200)]} />
        <ProductionTypesInput />
        <FormGrid>
            <DecimalInput source="total_area_ha" unit="ha" validate={minValue(0)} />
        </FormGrid>
    </>
);

// A farm has a single address line.
export const FarmLocationInputs = () => (
    <>
        <AddressFields line2={false} />
        <FormGrid>
            <DecimalInput source="latitude" allowNegative unit="°" validate={[minValue(-90), maxValue(90)]} />
            <DecimalInput source="longitude" allowNegative unit="°" validate={[minValue(-180), maxValue(180)]} />
        </FormGrid>
    </>
);

export const FarmClimateInputs = () => (
    <>
        <DecimalInput
            source="average_temperature_c"
            allowNegative
            unit="°C"
            helperText="app.farm.temperature_hint"
            validate={[minValue(-30), maxValue(40)]}
        />
        <WetClimateInput />
    </>
);

export const FarmNotesInputs = () => <TextInput source="notes" multiline minRows={4} validate={maxLength(5000)} />;
