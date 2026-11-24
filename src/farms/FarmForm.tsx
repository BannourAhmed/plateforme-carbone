import { Box, ButtonBase, FormHelperText, Stack, Switch, Typography } from '@mui/material';
import {
    AutocompleteInput,
    FieldTitle,
    ReferenceInput,
    SelectInput,
    TextInput,
    maxLength,
    maxValue,
    minValue,
    required,
    useInput,
    useTranslate,
} from 'react-admin';
import { DecimalInput } from '../common/DecimalInput';
import { FormGrid } from '../common/SectionCard';
import { COUNTRIES, PRODUCTION_EMOJI, PRODUCTION_TYPES, choices } from '../domain';
import { tint, tokens } from '../theme';

/** The farm's productions as tiles that toggle on and off. */
export const ProductionTypesInput = ({ source = 'production_types' }: { source?: string }) => {
    const translate = useTranslate();
    const { field } = useInput({ source, defaultValue: [] });
    const value: string[] = Array.isArray(field.value) ? field.value : [];
    const toggle = (code: string) => field.onChange(value.includes(code) ? value.filter((item) => item !== code) : [...value, code]);
    return (
        <Box sx={{ mb: 1.5 }}>
            <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.secondary', mb: 1 }}>
                <FieldTitle source={source} resource="farms" />
            </Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(132px, 100%), 1fr))', gap: 1 }}>
                {PRODUCTION_TYPES.map((code) => {
                    const on = value.includes(code);
                    return (
                        <ButtonBase
                            key={code}
                            onClick={() => toggle(code)}
                            aria-pressed={on}
                            sx={{
                                justifyContent: 'flex-start',
                                gap: 1,
                                px: 1.25,
                                py: 1,
                                borderRadius: 2.5,
                                border: '1.5px solid',
                                borderColor: on ? 'primary.main' : tokens.border,
                                bgcolor: on ? tint(tokens.primary, 8) : 'background.paper',
                                fontWeight: on ? 700 : 500,
                                fontSize: 14,
                                transition: 'all 0.15s ease',
                                '&:hover': { borderColor: 'primary.main' },
                            }}
                        >
                            <Box component="span" sx={{ fontSize: 20 }} aria-hidden>
                                {PRODUCTION_EMOJI[code]}
                            </Box>
                            {translate(`app.production_type.${code}`)}
                        </ButtonBase>
                    );
                })}
            </Box>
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

export const FarmLocationInputs = () => (
    <>
        <TextInput source="address_line1" validate={maxLength(200)} />
        <FormGrid>
            <TextInput source="city" validate={maxLength(100)} />
            <TextInput source="region" validate={maxLength(100)} />
        </FormGrid>
        <FormGrid>
            <TextInput source="postal_code" validate={maxLength(20)} />
            <SelectInput source="country_code" choices={choices(COUNTRIES, 'app.country')} validate={required()} />
        </FormGrid>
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
