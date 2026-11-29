import { Box } from '@mui/material';
import { useWatch } from 'react-hook-form';
import { Create, LinearProgress, useGetIdentity } from 'react-admin';
import { Form } from '../common/Form';
import { FormFooter } from '../common/FormFooter';
import { SectionCard } from '../common/SectionCard';
import { DEFAULT_INCENTIVES } from '../domain';
import { ExternalPartiesIcon, FarmsIcon, NotesIcon, PartnersIcon, ProgramIcon, ProjectsIcon } from '../icons';
import { VerifierInput } from '../externalParties/ProjectVerifier';
import { FarmPicker, PartnerPicker, ProjectDescriptionInputs, ProjectGeneralInputs, ProjectIncentiveInputs } from './ProjectForm';
import { kindOf } from './ProjectKind';

/**
 * Who works with the project from outside the farms: its partners, then its
 * optional third-party verifier. A démarche volontaire has no partner, so its
 * card holds the verifier alone.
 */
const PartnersSection = () => {
    const kind = kindOf({ kind: useWatch({ name: 'kind' }) });
    if (kind === 'voluntary') {
        return (
            <SectionCard title="resources.projects.fields.verifier_id" icon={<ExternalPartiesIcon />}>
                <VerifierInput />
            </SectionCard>
        );
    }
    return (
        <SectionCard title="app.tabs.partners" icon={<PartnersIcon />}>
            <PartnerPicker />
            <Box sx={{ mt: 2.5 }}>
                <VerifierInput />
            </Box>
        </SectionCard>
    );
};

// A project is created with its partners and farms in one go (the data
// provider calls public.create_project); the database refuses it without a
// farm, and a project with partners without one of them (a démarche
// volontaire has none). Farms are picked producer by producer. The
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
                    kind: 'partnership',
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
                    <PartnersSection />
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
