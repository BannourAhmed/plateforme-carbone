import { useEffect } from 'react';
import {
    Box,
    Button,
    ButtonBase,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormHelperText,
    Typography,
} from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { useFormContext, useFormState, useWatch } from 'react-hook-form';
import {
    Form,
    SelectInput,
    TextInput,
    maxLength,
    maxValue,
    minValue,
    required,
    useCreate,
    useDelete,
    useInput,
    useNotify,
    useRefresh,
    useTranslate,
    useUpdate,
    type RaRecord,
} from 'react-admin';
import { DecimalInput } from '../common/DecimalInput';
import { FormGrid } from '../common/SectionCard';
import {
    CATEGORY_EMOJI,
    DEFAULT_MANURE_SYSTEM,
    LIVESTOCK_CATEGORIES,
    MANURE_SYSTEMS,
    choices,
    type LivestockCategory,
} from '../domain';
import { tint, tokens } from '../theme';

export type LivestockRow = RaRecord & {
    farm_id: string;
    year: number;
    category_code: LivestockCategory;
    head_count: number;
    manure_system: string;
    notes: string | null;
};

/** The animal categories as tiles with their emoji. */
const CategoryTiles = () => {
    const translate = useTranslate();
    const { field, fieldState } = useInput({ source: 'category_code', validate: required() });
    const { setValue, getFieldState } = useFormContext();
    return (
        <Box sx={{ mb: 2 }}>
            <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.secondary', mb: 1 }}>
                {translate('resources.livestock_inventories.fields.category_code')} *
            </Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(118px, 100%), 1fr))', gap: 1 }}>
                {LIVESTOCK_CATEGORIES.map((code) => {
                    const on = field.value === code;
                    return (
                        <ButtonBase
                            key={code}
                            onClick={() => {
                                field.onChange(code);
                                // A fitting manure system, unless the user already chose one.
                                if (!getFieldState('manure_system').isDirty) {
                                    setValue('manure_system', DEFAULT_MANURE_SYSTEM[code], { shouldDirty: false });
                                }
                            }}
                            aria-pressed={on}
                            sx={{
                                flexDirection: 'column',
                                gap: 0.5,
                                p: 1.25,
                                minHeight: 92,
                                borderRadius: 3,
                                border: '1.5px solid',
                                borderColor: on ? 'primary.main' : tokens.border,
                                bgcolor: on ? tint(tokens.primary, 8) : 'background.paper',
                                boxShadow: on ? `0 0 0 3px ${tint(tokens.primary, 12)}` : 'none',
                                transition: 'all 0.15s ease',
                                '&:hover': { borderColor: 'primary.main', transform: 'translateY(-1px)' },
                            }}
                        >
                            <Box component="span" sx={{ fontSize: 30, lineHeight: 1 }} aria-hidden>
                                {CATEGORY_EMOJI[code]}
                            </Box>
                            <Typography variant="caption" sx={{ fontWeight: on ? 800 : 600, lineHeight: 1.2, textAlign: 'center' }}>
                                {translate(`app.category_short.${code}`)}
                            </Typography>
                        </ButtonBase>
                    );
                })}
            </Box>
            {fieldState.invalid && <FormHelperText error>{translate('ra.validation.required')}</FormHelperText>}
        </Box>
    );
};

const ManureHint = () => {
    const translate = useTranslate();
    const system = useWatch({ name: 'manure_system' });
    return system ? (
        <FormHelperText sx={{ mt: -0.5, mb: 1.5, mx: 0.5 }}>{translate(`app.manure_hint.${system}`, { _: '' })}</FormHelperText>
    ) : null;
};

const Actions = ({ onClose, onDelete, deleting }: { onClose: () => void; onDelete?: () => void; deleting: boolean }) => {
    const translate = useTranslate();
    const { isSubmitting } = useFormState();
    return (
        <DialogActions sx={{ px: 3, pb: 2 }}>
            {onDelete && (
                <Button color="error" startIcon={deleting ? <CircularProgress size={16} /> : <DeleteOutlineIcon />} onClick={onDelete} disabled={deleting} sx={{ mr: 'auto' }}>
                    {translate('ra.action.delete')}
                </Button>
            )}
            <Button onClick={onClose} color="inherit">
                {translate('ra.action.cancel')}
            </Button>
            <Button type="submit" variant="contained" disabled={isSubmitting}>
                {translate('ra.action.save')}
            </Button>
        </DialogActions>
    );
};

/** Keeps the default manure system in step when the dialog opens on a category. */
const SyncDefaults = ({ isNew }: { isNew: boolean }) => {
    const { setValue, getValues } = useFormContext();
    useEffect(() => {
        const category = getValues('category_code') as LivestockCategory | undefined;
        if (isNew && category && !getValues('manure_system')) setValue('manure_system', DEFAULT_MANURE_SYSTEM[category]);
    }, [getValues, isNew, setValue]);
    return null;
};

type Props = {
    farmId: string;
    /** The row to edit; without one the dialog adds a row. */
    row?: LivestockRow | null;
    defaultYear: number;
    onClose: () => void;
};

/** Adds or edits one category of animals for one year. */
export const LivestockDialog = ({ farmId, row, defaultYear, onClose }: Props) => {
    const translate = useTranslate();
    const notify = useNotify();
    const refresh = useRefresh();
    const [create] = useCreate();
    const [update] = useUpdate();
    const [remove, { isPending: deleting }] = useDelete();

    const fail = (error: unknown) =>
        notify(error instanceof Error ? error.message : 'ra.notification.http_error', { type: 'error' });

    const handleSubmit = (values: Record<string, unknown>) =>
        new Promise<void>((resolve) => {
            const done = {
                onSuccess: () => {
                    notify(row ? 'ra.notification.updated' : 'ra.notification.created', { type: 'success', messageArgs: { smart_count: 1 } });
                    refresh();
                    onClose();
                    resolve();
                },
                onError: (error: unknown) => {
                    fail(error);
                    resolve();
                },
            };
            if (row) update('livestock_inventories', { id: row.id, data: values, previousData: row }, { mutationMode: 'pessimistic', ...done });
            else create('livestock_inventories', { data: { ...values, farm_id: farmId } }, done);
        });

    const handleDelete = () => {
        if (!row || !window.confirm(translate('app.livestock.confirm_delete'))) return;
        remove(
            'livestock_inventories',
            { id: row.id, previousData: row },
            {
                mutationMode: 'pessimistic',
                onSuccess: () => {
                    notify('ra.notification.deleted', { type: 'success', messageArgs: { smart_count: 1 } });
                    refresh();
                    onClose();
                },
                onError: fail,
            },
        );
    };

    const record = row ?? { year: defaultYear, head_count: null, category_code: undefined, manure_system: undefined };

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="md">
            <Form record={record} onSubmit={handleSubmit} resource="livestock_inventories">
                <SyncDefaults isNew={!row} />
                <DialogTitle>{translate(row ? 'app.livestock.edit' : 'app.livestock.add')}</DialogTitle>
                <DialogContent>
                    <CategoryTiles />
                    <FormGrid>
                        <DecimalInput source="year" integer validate={[required(), minValue(1990), maxValue(2100)]} />
                        <DecimalInput
                            source="head_count"
                            unit={translate('app.livestock.heads_unit')}
                            validate={[required(), minValue(0)]}
                            helperText="app.livestock.head_count_hint"
                        />
                    </FormGrid>
                    <SelectInput source="manure_system" choices={choices(MANURE_SYSTEMS, 'app.manure_system')} validate={required()} helperText={false} />
                    <ManureHint />
                    <TextInput source="notes" multiline minRows={2} validate={maxLength(2000)} />
                </DialogContent>
                <Actions onClose={onClose} onDelete={row ? handleDelete : undefined} deleting={deleting} />
            </Form>
        </Dialog>
    );
};
