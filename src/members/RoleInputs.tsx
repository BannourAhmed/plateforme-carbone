import { Alert } from '@mui/material';
import { ReferenceInput, SelectInput, required, useGetList, useTranslate } from 'react-admin';
import { useWatch } from 'react-hook-form';
import { ROLES, choices } from '../domain';

/**
 * The role, and for a partner user the partner they represent: they will
 * read that partner's projects and nothing else (the database enforces it).
 */
export const RoleInputs = ({ roleLabel }: { roleLabel?: string }) => {
    const translate = useTranslate();
    const role = useWatch({ name: 'role' });
    const { total = 0, isPending } = useGetList('partners', { pagination: { page: 1, perPage: 1 } }, { enabled: role === 'partner' });
    return (
        <>
            <SelectInput
                source="role"
                label={roleLabel}
                choices={choices(ROLES, 'app.role')}
                validate={required()}
                helperText="app.members.role_hint"
            />
            {role === 'partner' &&
                (!isPending && total === 0 ? (
                    <Alert severity="warning" sx={{ mb: 2 }}>
                        {translate('app.members.no_partners')}
                    </Alert>
                ) : (
                    <ReferenceInput source="partner_id" reference="partners" sort={{ field: 'name', order: 'ASC' }} perPage={500}>
                        <SelectInput
                            optionText="name"
                            label="app.members.partner"
                            helperText="app.members.partner_hint"
                            validate={required()}
                        />
                    </ReferenceInput>
                ))}
        </>
    );
};
