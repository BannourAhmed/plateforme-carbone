import { useState } from 'react';
import { Box, Button, Card, CardContent, IconButton, InputAdornment, Stack, Tooltip, Typography } from '@mui/material';
import AutorenewIcon from '@mui/icons-material/Autorenew';
import {
    SaveButton,
    TextInput,
    Title,
    email,
    maxLength,
    minLength,
    required,
    useGetIdentity,
    useNotify,
    useRedirect,
    useTranslate,
} from 'react-admin';
import { useFormContext, type FieldValues } from 'react-hook-form';
import { Form, FormErrorSummary } from '../common/Form';
import { MIN_PASSWORD_LENGTH, generateTemporaryPassword } from '../lib/passwords';
import { callRpc } from '../providers/dataProvider';
import { Credentials } from './Credentials';
import { RoleInputs } from './RoleInputs';

const TemporaryPasswordInput = () => {
    const translate = useTranslate();
    const { setValue } = useFormContext();
    return (
        <TextInput
            source="password"
            label="app.members.password"
            helperText="app.members.password_hint"
            validate={[required(), minLength(MIN_PASSWORD_LENGTH)]}
            InputProps={{
                sx: { fontFamily: 'ui-monospace, monospace' },
                endAdornment: (
                    <InputAdornment position="end">
                        <Tooltip title={translate('app.members.regenerate')}>
                            <IconButton
                                edge="end"
                                onClick={() => setValue('password', generateTemporaryPassword(), { shouldDirty: true })}
                            >
                                <AutorenewIcon fontSize="small" />
                            </IconButton>
                        </Tooltip>
                    </InputAdornment>
                ),
            }}
        />
    );
};

type Result = { email: string; password: string | null };

export const MemberCreate = () => {
    const translate = useTranslate();
    const notify = useNotify();
    const redirect = useRedirect();
    const { identity } = useGetIdentity();
    const [defaults] = useState(() => ({ role: 'advisor', password: generateTemporaryPassword() }));
    const [result, setResult] = useState<Result | null>(null);
    const [formKey, setFormKey] = useState(0);

    const handleSubmit = async (values: FieldValues) => {
        try {
            const outcome = await callRpc<{ created: boolean }>('add_member', {
                p_organization_id: identity?.organizationId,
                p_email: values.email,
                p_full_name: values.full_name ?? '',
                p_role: values.role,
                p_temporary_password: values.password,
                p_partner_id: values.role === 'partner' ? values.partner_id : null,
            });
            setResult({
                email: String(values.email).trim().toLowerCase(),
                password: outcome.created ? String(values.password) : null,
            });
        } catch (error) {
            notify(error instanceof Error ? error.message : 'ra.notification.http_error', { type: 'error' });
        }
    };

    const addAnother = () => {
        setResult(null);
        setFormKey((key) => key + 1);
    };

    return (
        <Box sx={{ mt: 2, maxWidth: 600 }}>
            <Title title="app.members.add" />
            <Card>
                <CardContent>
                    {result ? (
                        <Stack gap={2}>
                            <Typography variant="h6" component="h2">
                                {translate(result.password ? 'app.members.created_title' : 'app.members.existing_title')}
                            </Typography>
                            {result.password ? (
                                <Credentials email={result.email} password={result.password} />
                            ) : (
                                <Typography variant="body2">{translate('app.members.existing_body')}</Typography>
                            )}
                            <Stack direction="row" gap={1}>
                                <Button variant="contained" onClick={() => redirect('list', 'memberships')}>
                                    {translate('app.members.back')}
                                </Button>
                                <Button onClick={addAnother}>{translate('app.members.add_another')}</Button>
                            </Stack>
                        </Stack>
                    ) : (
                        <Form key={formKey} onSubmit={handleSubmit} defaultValues={{ ...defaults, password: formKey ? generateTemporaryPassword() : defaults.password }}>
                            <Stack>
                                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                                    {translate('app.members.intro')}
                                </Typography>
                                <TextInput source="full_name" label="app.members.name" validate={maxLength(200)} />
                                <TextInput source="email" label="app.members.email" type="email" validate={[required(), email()]} />
                                <RoleInputs roleLabel="resources.memberships.fields.role" />
                                <TemporaryPasswordInput />
                                <Box sx={{ mt: 1, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
                                    <SaveButton label="app.members.create" alwaysEnable />
                                    <FormErrorSummary />
                                </Box>
                            </Stack>
                        </Form>
                    )}
                </CardContent>
            </Card>
        </Box>
    );
};
