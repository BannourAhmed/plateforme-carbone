import { useEffect } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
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
    useGetList,
    useLocaleState,
    useNotify,
    useRecordContext,
    useTranslate,
    useUpdate,
    type RaRecord,
} from 'react-admin';
import { DecimalInput } from '../common/DecimalInput';
import { Section } from '../common/layout';
import { FormGrid } from '../common/SectionCard';
import { COST_LEVELS, PRACTICE_SCOPE_EMOJI, PRACTICE_STATUSES, TRI_STATES, choices } from '../domain';
import { formatNumber, formatPercent } from '../lib/format';
import { PracticeChip, type Practice } from '../practices/PracticeChip';
import { usePracticeCatalogue } from '../practices/usePracticeCatalogue';
import { projectDefaults, useProducerProjects, yearOf, type EnrollmentWithProject } from '../program/useProducerProjects';
import type { FarmPractice } from './incentives';

/** A practice of the catalogue in the select: its code on its colour, and its name. */
const PracticeOption = () => {
    const practice = useRecordContext<Practice & RaRecord>();
    return practice ? <PracticeChip practice={practice} size="small" tooltip={false} /> : null;
};

const SaveButton = () => {
    const translate = useTranslate();
    const { isSubmitting } = useFormState();
    return (
        <Button type="submit" variant="contained" disabled={isSubmitting}>
            {translate('ra.action.save')}
        </Button>
    );
};

/**
 * Fills what can be deduced while the form is typed: the duration runs to
 * the end of the project, unless the user typed one.
 */
const SmartDefaults = ({ enrollments }: { enrollments: EnrollmentWithProject[] }) => {
    const { setValue } = useFormContext();
    const { dirtyFields } = useFormState();
    const [projectId, plannedYear] = useWatch({ name: ['project_id', 'planned_year'] });
    useEffect(() => {
        if (dirtyFields.duration_years || !plannedYear) return;
        const end = yearOf(enrollments.find((row) => row.project_id === projectId)?.project?.end_date);
        if (end && end >= plannedYear) setValue('duration_years', end - plannedYear + 1, { shouldDirty: false });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [projectId, plannedYear]);
    return null;
};

/** Champs and Superficie, only for a practice done in the fields (the sheet writes "NA" otherwise). */
const FieldInputs = ({ catalogue }: { catalogue: Practice[] }) => {
    const translate = useTranslate();
    const practiceId = useWatch({ name: 'practice_id' });
    const practice = catalogue.find((entry) => entry.id === practiceId);
    if (practice?.scope === 'fields') {
        return (
            <FormGrid>
                <TextInput source="fields" validate={maxLength(500)} helperText="app.farm_practices.fields_hint" />
                <DecimalInput source="area_ha" unit="ha" validate={minValue(0)} helperText="app.farm_practices.area_hint" />
            </FormGrid>
        );
    }
    if (!practice) return null;
    return (
        <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 1 }}>
            {translate('app.farm_practices.fields_na', {
                scope: `${PRACTICE_SCOPE_EMOJI[practice.scope ?? 'other']} ${translate(`app.practice_scope.${practice.scope ?? 'other'}`)}`.trim(),
            })}
        </Typography>
    );
};

/** What the yearly estimate adds up to, and its share of the farm's reference assessment. */
const EstimateFigures = ({ reference }: { reference: number | null }) => {
    const translate = useTranslate();
    const [locale] = useLocaleState();
    const [yearly, years] = useWatch({ name: ['estimated_reduction_t', 'duration_years'] });
    if (yearly === null || yearly === undefined || yearly === '') return null;
    return (
        <Box sx={{ mb: 1.5 }}>
            {years ? (
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    {translate('app.farm_practices.total_live', {
                        total: formatNumber(Number(yearly) * Number(years), locale, 1),
                        yearly: formatNumber(Number(yearly), locale, 2),
                        years: translate('app.farm_practices.years', { smart_count: Number(years) }),
                    })}
                </Typography>
            ) : null}
            {reference ? (
                <Typography variant="caption" color="text.secondary">
                    {translate('app.farm_practices.pct_share', {
                        t: formatNumber(Number(yearly), locale, 2),
                        share: formatPercent(Number(yearly) / reference, locale),
                        reference: formatNumber(reference, locale, 0),
                    })}
                </Typography>
            ) : null}
        </Box>
    );
};

/**
 * Plans a practice on a farm, or edits it: the columns of the program's
 * "Pratiques de réduction" sheet, with what can be deduced filled in. The
 * project list holds the projects the producer is enrolled in (the database
 * refuses any other).
 */
export const FarmPracticeDialog = ({
    farm,
    practice,
    onClose,
    onSaved,
}: {
    farm: { id: RaRecord['id']; producer_id: string };
    practice: FarmPractice | null;
    onClose: () => void;
    onSaved?: (id: string) => void;
}) => {
    const translate = useTranslate();
    const notify = useNotify();
    const [create] = useCreate();
    const [update] = useUpdate();
    const { practices } = usePracticeCatalogue();
    const { enrollments } = useProducerProjects(farm.producer_id);
    const { data: references = [] } = useGetList<RaRecord & { total_t_co2e: number | null; year: number }>('farm_carbon_assessments', {
        filter: { farm_id: farm.id, kind: 'reference' },
        pagination: { page: 1, perPage: 1 },
        sort: { field: 'year', order: 'DESC' },
    });
    const reference = references[0]?.total_t_co2e != null ? Number(references[0].total_t_co2e) : null;

    // Archived practices are not offered, except the one already chosen.
    const practiceChoices = practices.filter((entry) => entry.active || entry.id === practice?.practice_id);
    const projectChoices = enrollments.map((enrollment) => ({
        id: enrollment.project_id,
        name: enrollment.project?.code ? `${enrollment.project.code} · ${enrollment.project.name}` : enrollment.project?.name ?? '',
    }));

    const handleSubmit = (values: Record<string, unknown>) =>
        new Promise<void>((resolve) => {
            const done = {
                onSuccess: (data: RaRecord) => {
                    notify('ra.notification.updated', { type: 'success', messageArgs: { smart_count: 1 } });
                    onSaved?.(String(data.id));
                    onClose();
                    resolve();
                },
                onError: (error: unknown) => {
                    notify(error instanceof Error ? error.message : 'ra.notification.http_error', { type: 'error' });
                    resolve();
                },
            };
            const data = { ...values, project_id: values.project_id || null };
            if (practice) update('farm_practices', { id: practice.id, data, previousData: practice }, { mutationMode: 'pessimistic', ...done });
            else create('farm_practices', { data: { ...data, farm_id: farm.id } }, done);
        });

    const firstProject = enrollments.find((row) => row.status === 'enrolled');
    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="md">
            <Form
                record={practice ?? { status: 'planned', project_id: firstProject?.project_id ?? null, ...projectDefaults(firstProject?.project) }}
                onSubmit={handleSubmit}
                resource="farm_practices"
            >
                <SmartDefaults enrollments={enrollments} />
                <DialogTitle>{translate(practice ? 'app.farm_practices.edit' : 'app.farm_practices.add')}</DialogTitle>
                <DialogContent>
                    <FormGrid>
                        <SelectInput
                            source="practice_id"
                            choices={practiceChoices}
                            optionText={<PracticeOption />}
                            validate={required()}
                            translateChoice={false}
                        />
                        <SelectInput source="project_id" choices={projectChoices} emptyText="app.farm_practices.no_project_option" translateChoice={false} />
                    </FormGrid>
                    <FormGrid columns={3}>
                        <SelectInput source="status" choices={choices(PRACTICE_STATUSES, 'app.practice_status')} validate={required()} />
                        <DecimalInput source="planned_year" integer validate={[minValue(1990), maxValue(2100)]} helperText="app.farm_practices.planned_year_hint" />
                        <DecimalInput
                            source="implemented_year"
                            integer
                            validate={[minValue(1990), maxValue(2100)]}
                            helperText="app.farm_practices.implemented_year_hint"
                        />
                    </FormGrid>
                    <Alert severity="info" variant="outlined" sx={{ mb: 1.5, py: 0 }}>
                        {translate('app.farm_practices.promote_hint')}
                    </Alert>
                    <FormGrid columns={3}>
                        <DecimalInput
                            source="duration_years"
                            integer
                            unit={translate('app.farm_practices.years', { smart_count: 2 }).replace(/^\d+\s*/, '')}
                            validate={[minValue(1), maxValue(50)]}
                            helperText="app.farm_practices.duration_hint"
                        />
                    </FormGrid>
                    <FieldInputs catalogue={practices} />

                    <Section title="app.farm_practices.estimated" />
                    <FormGrid>
                        <DecimalInput
                            source="estimated_reduction_t"
                            unit={translate('app.units.t_co2e')}
                            validate={minValue(0)}
                            helperText="app.farm_practices.reduction_hint"
                        />
                        <DecimalInput
                            source="estimated_reduction_pct"
                            unit="%"
                            validate={[minValue(0), maxValue(100)]}
                            helperText="app.farm_practices.pct_hint"
                        />
                    </FormGrid>
                    <EstimateFigures reference={reference} />

                    <Section title="app.program.approach" />
                    <FormGrid columns={2}>
                        <SelectInput source="follow_up" choices={choices(TRI_STATES, 'app.tri_state')} emptyText="—" helperText="app.farm_practices.follow_up_hint" />
                        <SelectInput source="cost_level" choices={choices(COST_LEVELS, 'app.cost_level')} emptyText="—" helperText="app.farm_practices.cost_hint" />
                        <SelectInput source="subsidy" choices={choices(TRI_STATES, 'app.tri_state')} emptyText="—" helperText="app.farm_practices.subsidy_hint" />
                        <SelectInput
                            source="performance_eligible"
                            choices={choices(TRI_STATES, 'app.tri_state')}
                            emptyText="—"
                            helperText="app.farm_practices.perf_hint"
                        />
                    </FormGrid>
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
