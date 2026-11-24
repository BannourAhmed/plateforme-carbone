import { Autocomplete, Box, IconButton, Stack, TextField, Tooltip, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import {
    DateInput,
    FieldTitle,
    InputHelperText,
    SelectInput,
    TextInput,
    maxLength,
    maxValue,
    minValue,
    required,
    useGetList,
    useInput,
    useTranslate,
} from 'react-admin';
import { DecimalInput } from '../common/DecimalInput';
import { FormGrid } from '../common/SectionCard';
import { PROJECT_STATUSES, choices, type PartnerType } from '../domain';
import { PartnerLogo, type PartnerLike } from '../partners/PartnerLogo';
import { ProducerAvatar } from '../producers/ProducerAvatar';
import { tokens } from '../theme';
import { RolePicker, rolesInOrder } from './PartnerRoles';

// The end cannot come before the start (the database checks it too).
const endAfterStart = (value: unknown, values: Record<string, unknown>) =>
    value && values.start_date && String(value) < String(values.start_date) ? 'app.calendar.invalid_range' : undefined;

export const ProjectGeneralInputs = () => (
    <>
        <FormGrid columns={3}>
            <TextInput source="name" validate={[required(), maxLength(200)]} sx={{ gridColumn: { sm: 'span 2' } }} />
            <TextInput source="code" validate={maxLength(50)} />
        </FormGrid>
        <FormGrid columns={3}>
            <SelectInput source="status" choices={choices(PROJECT_STATUSES, 'app.project_status')} validate={required()} />
            <DateInput source="start_date" size="medium" />
            <DateInput source="end_date" validate={endAfterStart} size="medium" />
        </FormGrid>
        <FormGrid columns={3}>
            <DecimalInput source="reference_year" integer validate={[minValue(1990), maxValue(2100)]} />
        </FormGrid>
    </>
);

export const ProjectIncentiveInputs = () => {
    const translate = useTranslate();
    return (
        <FormGrid>
            <DecimalInput
                source="adoption_incentive"
                unit={`$ ${translate('app.projects.per_year')}`}
                validate={minValue(0)}
                helperText="app.projects.adoption_hint"
            />
            <DecimalInput source="performance_incentive" unit="$" validate={minValue(0)} helperText="app.projects.performance_hint" />
        </FormGrid>
    );
};

export const ProjectDescriptionInputs = () => (
    <>
        <TextInput source="description" multiline minRows={3} validate={maxLength(5000)} />
        <TextInput source="notes" multiline minRows={2} validate={maxLength(5000)} />
    </>
);

type PartnerOption = PartnerLike & { partner_types: PartnerType[]; city: string | null; status: string };
type ProducerOption = { id: string; organization_id: string; display_name: string; avatar_path: string | null; city: string | null; status: string };

export type PartnerPick = { partner_id: string; roles: PartnerType[] };
export type ProducerPick = { producer_id: string; enrolled_on?: string | null };

const atLeastOne = (message: string) => (value: unknown) => (Array.isArray(value) && value.length > 0 ? undefined : message);

/**
 * The project's partners: pick them, then tick what each does in the project
 * (several roles at once; the types on its profile come ticked). At least one.
 */
export const PartnerPicker = ({ source = 'partner_list' }: { source?: string }) => {
    const translate = useTranslate();
    const { field, fieldState, isRequired } = useInput({ source, validate: atLeastOne('app.projects.need_partner'), defaultValue: [] });
    const { data: partners = [] } = useGetList<PartnerOption>('partners', { pagination: { page: 1, perPage: 1000 }, sort: { field: 'name', order: 'ASC' } });
    const picks: PartnerPick[] = Array.isArray(field.value) ? field.value : [];
    const byId = new Map(partners.map((partner) => [String(partner.id), partner]));
    const selected = picks.map((pick) => byId.get(pick.partner_id)).filter((partner): partner is PartnerOption => Boolean(partner));

    return (
        <Box sx={{ mb: 1 }}>
            <Autocomplete
                multiple
                options={partners.filter((partner) => partner.status === 'active' || picks.some((pick) => pick.partner_id === partner.id))}
                value={selected}
                getOptionLabel={(partner) => partner.name}
                isOptionEqualToValue={(option, value) => option.id === value.id}
                onChange={(_event, value) =>
                    field.onChange(
                        value.map(
                            (partner) =>
                                picks.find((pick) => pick.partner_id === partner.id) ?? {
                                    partner_id: String(partner.id),
                                    roles: rolesInOrder(partner.partner_types),
                                },
                        ),
                    )
                }
                renderOption={({ key, ...props }, partner) => (
                    <li key={key} {...props}>
                        <Stack direction="row" gap={1.25} alignItems="center">
                            <PartnerLogo partner={partner} size={30} />
                            <Box>
                                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                    {partner.name}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                    {partner.partner_types.map((type) => translate(`app.partner_type.${type}`)).join(' · ') || partner.city || ''}
                                </Typography>
                            </Box>
                        </Stack>
                    </li>
                )}
                renderTags={() => null}
                renderInput={(params) => (
                    <TextField
                        {...params}
                        label={<FieldTitle label="app.projects.pick_partners" isRequired={isRequired} />}
                        error={fieldState.invalid && (fieldState.isTouched || fieldState.isDirty)}
                        helperText={
                            <InputHelperText
                                error={fieldState.error?.message}
                                helperText="app.projects.pick_partners_hint"
                            />
                        }
                        onBlur={field.onBlur}
                    />
                )}
            />
            <Stack gap={1} sx={{ mt: 1 }}>
                {selected.map((partner) => {
                    const pick = picks.find((row) => row.partner_id === partner.id);
                    return (
                        <Box key={partner.id} sx={{ p: 1.5, borderRadius: 2.5, border: `1px solid ${tokens.divider}`, bgcolor: tokens.surface }}>
                            <Stack direction="row" gap={1.25} alignItems="center">
                                <PartnerLogo partner={partner} size={36} />
                                <Typography sx={{ fontWeight: 700, flex: 1, minWidth: 0 }} noWrap>
                                    {partner.name}
                                </Typography>
                                <Tooltip title={translate('app.projects.remove')}>
                                    <IconButton size="small" onClick={() => field.onChange(picks.filter((row) => row.partner_id !== partner.id))}>
                                        <CloseIcon fontSize="small" />
                                    </IconButton>
                                </Tooltip>
                            </Stack>
                            <RolePicker
                                value={pick?.roles ?? []}
                                onChange={(roles) => field.onChange(picks.map((row) => (row.partner_id === partner.id ? { ...row, roles } : row)))}
                                sx={{ mt: 1.25 }}
                            />
                        </Box>
                    );
                })}
            </Stack>
        </Box>
    );
};

/** The project's producers, with their pictures. At least one. */
export const ProducerPicker = ({ source = 'producer_list' }: { source?: string }) => {
    const translate = useTranslate();
    const { field, fieldState, isRequired } = useInput({ source, validate: atLeastOne('app.projects.need_producer'), defaultValue: [] });
    const { data: producers = [] } = useGetList<ProducerOption>('producers', {
        pagination: { page: 1, perPage: 2000 },
        sort: { field: 'display_name', order: 'ASC' },
    });
    const picks: ProducerPick[] = Array.isArray(field.value) ? field.value : [];
    const byId = new Map(producers.map((producer) => [String(producer.id), producer]));
    const selected = picks.map((pick) => byId.get(pick.producer_id)).filter((producer): producer is ProducerOption => Boolean(producer));

    return (
        <Autocomplete
            multiple
            options={producers}
            value={selected}
            getOptionLabel={(producer) => producer.display_name}
            isOptionEqualToValue={(option, value) => option.id === value.id}
            onChange={(_event, value) =>
                field.onChange(value.map((producer) => picks.find((pick) => pick.producer_id === producer.id) ?? { producer_id: String(producer.id) }))
            }
            renderOption={({ key, ...props }, producer) => (
                <li key={key} {...props}>
                    <Stack direction="row" gap={1.25} alignItems="center">
                        <ProducerAvatar producer={producer as never} size={30} />
                        <Box>
                            <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                {producer.display_name}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                {[translate(`app.status.${producer.status}`), producer.city].filter(Boolean).join(' · ')}
                            </Typography>
                        </Box>
                    </Stack>
                </li>
            )}
            renderTags={(value, getTagProps) =>
                value.map((producer, index) => {
                    const { key, ...tagProps } = getTagProps({ index });
                    return (
                        <Box key={key} component="span" sx={{ display: 'inline-flex' }}>
                            <Stack
                                direction="row"
                                alignItems="center"
                                gap={0.75}
                                sx={{ m: 0.25, pl: 0.4, pr: 0.5, py: 0.3, borderRadius: 999, bgcolor: tokens.surfaceSunken }}
                            >
                                <ProducerAvatar producer={producer as never} size={24} />
                                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                    {producer.display_name}
                                </Typography>
                                <IconButton size="small" onClick={tagProps.onDelete} aria-label={translate('app.projects.remove')} sx={{ p: 0.25 }}>
                                    <CloseIcon sx={{ fontSize: 16 }} />
                                </IconButton>
                            </Stack>
                        </Box>
                    );
                })
            }
            renderInput={(params) => (
                <TextField
                    {...params}
                    label={<FieldTitle label="app.projects.pick_producers" isRequired={isRequired} />}
                    error={fieldState.invalid && (fieldState.isTouched || fieldState.isDirty)}
                    helperText={<InputHelperText error={fieldState.error?.message} helperText="app.projects.pick_producers_hint" />}
                    onBlur={field.onBlur}
                />
            )}
        />
    );
};
