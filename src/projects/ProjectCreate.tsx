import { Box } from '@mui/material';
import { Create, Form, LinearProgress, useGetIdentity } from 'react-admin';
import { FormFooter } from '../common/FormFooter';
import { SectionCard } from '../common/SectionCard';
import { DEFAULT_INCENTIVES } from '../domain';
import { NotesIcon, PartnersIcon, ProducersIcon, ProgramIcon, ProjectsIcon } from '../icons';
import { PartnerPicker, ProducerPicker, ProjectDescriptionInputs, ProjectGeneralInputs, ProjectIncentiveInputs } from './ProjectForm';

// A project is created with its partners and producers in one go (the data
// provider calls public.create_project); the database refuses it without
// at least one of each. The incentives start from the program's guide.
export const ProjectCreate = () => {
    const { identity, isPending } = useGetIdentity();
    if (isPending) return <LinearProgress />;

    return (
        <Create
            redirect="show"
            component="div"
            title="app.projects.create_title"
            transform={(data) => ({ ...data, organization_id: identity?.organizationId })}
        >
            <Form
                defaultValues={{
                    status: 'planned',
                    adoption_incentive: DEFAULT_INCENTIVES.adoption,
                    performance_incentive: DEFAULT_INCENTIVES.performance,
                    partner_list: [],
                    producer_list: [],
                }}
            >
                <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) minmax(0, 1fr)' }, alignItems: 'start' }}>
                    <SectionCard title="app.projects.general" icon={<ProjectsIcon />} sx={{ gridColumn: '1 / -1' }}>
                        <ProjectGeneralInputs />
                    </SectionCard>
                    <SectionCard title="app.tabs.partners" icon={<PartnersIcon />}>
                        <PartnerPicker />
                    </SectionCard>
                    <SectionCard title="app.tabs.producers" icon={<ProducersIcon />}>
                        <ProducerPicker />
                    </SectionCard>
                    <SectionCard title="app.projects.incentives" icon={<ProgramIcon />}>
                        <ProjectIncentiveInputs />
                    </SectionCard>
                    <SectionCard title="resources.projects.fields.description" icon={<NotesIcon />}>
                        <ProjectDescriptionInputs />
                    </SectionCard>
                </Box>
                <FormFooter />
            </Form>
        </Create>
    );
};
