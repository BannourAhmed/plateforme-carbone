import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import { useFormState, useWatch } from 'react-hook-form';
import {
    Form,
    SelectInput,
    TextInput,
    maxLength,
    maxValue,
    minValue,
    required,
    useCreate,
    useNotify,
    useTranslate,
    useUpdate,
} from 'react-admin';
import { DecimalInput } from '../common/DecimalInput';
import { TriStateDot } from '../common/fields';
import { FormGrid } from '../common/SectionCard';
import { TRI_STATES, choices } from '../domain';
import { deriveEligibility, type FarmPractice, type PracticeYear } from './incentives';

const SaveButton = () => {
    const translate = useTranslate();
    const { isSubmitting } = useFormState();
    return (
        <Button type="submit" variant="contained" disabled={isSubmitting}>
            {translate('ra.action.save')}
        </Button>
    );
};

/** The eligibility the database will compute, shown while the year is typed. */
const EligibilityPreview = ({ practice }: { practice: FarmPractice }) => {
    const translate = useTranslate();
    const [year, proof, verified] = useWatch({ name: ['year', 'proof_received', 'advisor_verified'] });
    const value = deriveEligibility(practice, Number(year), proof, verified);
    return (
        <Box sx={{ mt: 1 }}>
            {practice.implemented_year != null && Number(year) < practice.implemented_year && (
                <Alert severity="info" sx={{ mb: 1 }}>
                    {translate('app.farm_practices.year_before', { year })}
                </Alert>
            )}
            <Typography variant="body2" sx={{ fontWeight: 700 }} component="div">
                {translate('app.farm_practices.eligibility_preview', { value: '' })}
                <TriStateDot value={value} />
            </Typography>
            <Typography variant="caption" color="text.secondary">
                {translate('app.farm_practices.eligibility_auto')}
            </Typography>
        </Box>
    );
};

/**
 * One year of a practice's follow-up: the reduction observed, whether the
 * proof came in and whether an advisor verified it. The eligibility for that
 * year's adoption incentive follows from them (computed by the database).
 */
export const YearDialog = ({
    practice,
    row,
    defaultYear,
    onClose,
}: {
    practice: FarmPractice;
    row: PracticeYear | null;
    defaultYear: number;
    onClose: () => void;
}) => {
    const translate = useTranslate();
    const notify = useNotify();
    const [create] = useCreate();
    const [update] = useUpdate();

    const handleSubmit = (values: Record<string, unknown>) =>
        new Promise<void>((resolve) => {
            const done = {
                onSuccess: () => {
                    notify('ra.notification.updated', { type: 'success', messageArgs: { smart_count: 1 } });
                    onClose();
                    resolve();
                },
                onError: (error: unknown) => {
                    notify(error instanceof Error ? error.message : 'ra.notification.http_error', { type: 'error' });
                    resolve();
                },
            };
            // Computed by the database, never sent.
            const { adoption_eligible: _computed, ...data } = values;
            if (row) update('farm_practice_years', { id: row.id, data, previousData: row }, { mutationMode: 'pessimistic', ...done });
            else create('farm_practice_years', { data: { ...data, farm_practice_id: practice.id } }, done);
        });

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="sm">
            <Form record={row ?? { year: defaultYear }} onSubmit={handleSubmit} resource="farm_practice_years">
                <DialogTitle>
                    {row ? translate('app.farm_practices.edit_year', { year: row.year }) : translate('app.farm_practices.add_year')}
                </DialogTitle>
                <DialogContent>
                    <FormGrid columns={3}>
                        <DecimalInput source="year" integer validate={[required(), minValue(1990), maxValue(2100)]} />
                        <DecimalInput source="reduction_t" allowNegative unit="t CO₂e" helperText="app.farm_practices.year_reduction_hint" />
                        <DecimalInput source="reduction_pct" allowNegative unit="%" validate={[minValue(-100), maxValue(100)]} />
                    </FormGrid>
                    <FormGrid>
                        <SelectInput source="proof_received" choices={choices(TRI_STATES, 'app.tri_state')} emptyText="—" helperText="app.farm_practices.proof_hint" />
                        <SelectInput
                            source="advisor_verified"
                            choices={choices(TRI_STATES, 'app.tri_state')}
                            emptyText="—"
                            helperText="app.farm_practices.verified_hint"
                        />
                    </FormGrid>
                    <EligibilityPreview practice={practice} />
                    <TextInput source="notes" multiline minRows={2} validate={maxLength(2000)} sx={{ mt: 1.5 }} />
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={onClose} color="inherit">
                        {translate('ra.action.cancel')}
                    </Button>
                    <SaveButton />
                </DialogActions>
            </Form>
        </Dialog>
    );
};
