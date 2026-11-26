import { Typography } from '@mui/material';
import { Edit, SaveButton, SelectInput, SimpleForm, Toolbar, required, useRecordContext } from 'react-admin';
import { MEMBERSHIP_STATUSES, choices } from '../domain';
import { MemberSecuritySection } from './MemberSecurity';
import { RoleInputs } from './RoleInputs';
import type { MemberRecord } from './types';

const MemberTitle = () => {
    const member = useRecordContext<MemberRecord>();
    return <span>{member?.profile?.full_name || member?.profile?.email || ''}</span>;
};

const MemberIdentity = () => {
    const member = useRecordContext<MemberRecord>();
    if (!member) return null;
    return (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {member.profile?.full_name ? `${member.profile.full_name} · ` : ''}
            {member.profile?.email}
        </Typography>
    );
};

// No delete: disabling ends the access at once and keeps the history readable.
// Only a partner user represents a partner (the database checks it too).
export const MemberEdit = () => (
    <Edit
        mutationMode="pessimistic"
        redirect="list"
        title={<MemberTitle />}
        transform={(data) => ({ ...data, partner_id: data.role === 'partner' ? data.partner_id : null })}
    >
        <SimpleForm
            sx={{ maxWidth: 560 }}
            toolbar={
                <Toolbar>
                    <SaveButton />
                </Toolbar>
            }
        >
            <MemberIdentity />
            <MemberSecuritySection />
            <RoleInputs />
            <SelectInput
                source="status"
                choices={choices(MEMBERSHIP_STATUSES, 'app.member_status')}
                validate={required()}
                helperText="app.members.status_hint"
            />
        </SimpleForm>
    </Edit>
);
