import { Box } from '@mui/material';
import { Create, Form, LinearProgress, useGetIdentity } from 'react-admin';
import { FormFooter } from '../common/FormFooter';
import { SectionCard } from '../common/SectionCard';
import { DEFAULT_INCENTIVES } from '../domain';
import { FarmsIcon, NotesIcon, PartnersIcon, ProgramIcon, ProjectsIcon } from '../icons';
import { FarmPicker, PartnerPicker, ProjectDescriptionInputs, ProjectGeneralInputs, ProjectIncentiveInputs } from './ProjectForm';

// A project is created with its partners and farms in one go (the data
// provider calls public.create_project); the database refuses it without
// at least one of each. Farms are picked producer by producer. The
// incentives start from the program's guide.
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
                    farm_list: [],
                }}
            >
                <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) minmax(0, 1fr)' }, alignItems: 'start' }}>
                    <SectionCard title="app.projects.general" icon={<ProjectsIcon />} sx={{ gridColumn: '1 / -1' }}>
                        <ProjectGeneralInputs />
                    </SectionCard>
                    <SectionCard title="app.tabs.partners" icon={<PartnersIcon />}>
                        <PartnerPicker />
                    </SectionCard>
                    <SectionCard title="app.tabs.farms" icon={<FarmsIcon />}>
                        <FarmPicker />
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
