import { Chip } from '@mui/material';
import { CreateButton, Datagrid, FunctionField, List, TopToolbar, useTranslate } from 'react-admin';
import { LocalDateField } from '../common/localized';
import { ResetPasswordButton } from './ResetPasswordButton';
import type { MemberRecord } from './types';

export const MemberList = () => {
    const translate = useTranslate();
    return (
        <List
            title="app.members.menu"
            sort={{ field: 'created_at', order: 'ASC' }}
            perPage={200}
            pagination={false}
            exporter={false}
            actions={
                <TopToolbar>
                    <CreateButton label="app.members.add" />
                </TopToolbar>
            }
        >
            <Datagrid rowClick="edit" bulkActionButtons={false}>
                <FunctionField<MemberRecord> label="app.members.name" render={(member) => member.profile?.full_name || '—'} />
                <FunctionField<MemberRecord> label="app.members.email" render={(member) => member.profile?.email ?? ''} />
                <FunctionField<MemberRecord>
                    source="role"
                    render={(member) =>
                        member.role === 'partner' && member.partner
                            ? `${translate('app.role.partner')} · ${member.partner.name}`
                            : translate(`app.role.${member.role}`)
                    }
                />
                <FunctionField<MemberRecord>
                    source="status"
                    render={(member) => (
                        <Chip
                            size="small"
                            variant="outlined"
                            color={member.status === 'active' ? 'primary' : 'default'}
                            label={translate(`app.member_status.${member.status}`)}
                        />
                    )}
                />
                <LocalDateField source="created_at" />
                <ResetPasswordButton label="" />
            </Datagrid>
        </List>
    );
};
