import { useState, type FormEvent } from 'react';
import { Alert, Box, Button, Card, CardContent, Dialog, DialogContent, DialogTitle, Stack, TextField, Typography } from '@mui/material';
import LockResetIcon from '@mui/icons-material/LockReset';
import { useLogout, useNotify, useTranslate } from 'react-admin';
import { MIN_PASSWORD_LENGTH } from '../lib/passwords';
import { supabase } from '../lib/supabase';
import { loadAccess } from '../providers/access';

/** Sets the signed-in user's password through Supabase Auth. With onCancel, the buttons sit side by side (dialog). */
const ChangePasswordForm = ({ onDone, onCancel }: { onDone: () => void; onCancel?: () => void }) => {
    const translate = useTranslate();
    const [password, setPassword] = useState('');
    const [confirmation, setConfirmation] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (password.length < MIN_PASSWORD_LENGTH) {
            setError(translate('app.account.too_short', { min: MIN_PASSWORD_LENGTH }));
            return;
        }
        if (password !== confirmation) {
            setError(translate('app.account.mismatch'));
            return;
        }
        setSaving(true);
        const { error: authError } = await supabase.auth.updateUser({ password });
        setSaving(false);
        if (authError) {
            const known: Record<string, string> = { same_password: 'app.account.same_password', weak_password: 'app.account.weak' };
            setError(known[authError.code ?? ''] ? translate(known[authError.code ?? '']) : authError.message);
            return;
        }
        await loadAccess(true);
        onDone();
    };

    return (
        <form onSubmit={handleSubmit} noValidate>
            <Stack gap={2}>
                {error && <Alert severity="error">{error}</Alert>}
                <TextField
                    type="password"
                    label={translate('app.account.new_password')}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="new-password"
                    helperText={translate('app.account.too_short', { min: MIN_PASSWORD_LENGTH })}
                    autoFocus
                    fullWidth
                />
                <TextField
                    type="password"
                    label={translate('app.account.confirm')}
                    value={confirmation}
                    onChange={(event) => setConfirmation(event.target.value)}
                    autoComplete="new-password"
                    fullWidth
                />
                {onCancel ? (
                    <Stack direction="row" gap={1} justifyContent="flex-end">
                        <Button color="inherit" onClick={onCancel} disabled={saving}>
                            {translate('ra.action.cancel')}
                        </Button>
                        <Button type="submit" variant="contained" disabled={saving}>
                            {translate('app.account.save')}
                        </Button>
                    </Stack>
                ) : (
                    <Button type="submit" variant="contained" disabled={saving}>
                        {translate('app.account.save')}
                    </Button>
                )}
            </Stack>
        </form>
    );
};

/** Shown instead of the app while the account still has its temporary password. */
export const ForcedPasswordChange = ({ onDone }: { onDone: () => void }) => {
    const translate = useTranslate();
    const logout = useLogout();
    return (
        <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', bgcolor: 'background.default', px: 2 }}>
            <Card sx={{ width: '100%', maxWidth: 440 }} elevation={2}>
                <CardContent sx={{ p: 4 }}>
                    <Stack alignItems="center" gap={1} sx={{ mb: 3, textAlign: 'center' }}>
                        <LockResetIcon color="primary" fontSize="large" />
                        <Typography variant="h6" component="h1">
                            {translate('app.account.forced_title')}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                            {translate('app.account.forced_body')}
                        </Typography>
                    </Stack>
                    <ChangePasswordForm onDone={onDone} />
                    <Button fullWidth sx={{ mt: 1 }} onClick={() => logout()}>
                        {translate('ra.auth.logout')}
                    </Button>
                </CardContent>
            </Card>
        </Box>
    );
};

/** From Paramètres > Mon compte, for anyone who wants a new password. */
export const ChangePasswordDialog = ({ onClose }: { onClose: () => void }) => {
    const translate = useTranslate();
    const notify = useNotify();
    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="change-password-title">
            <DialogTitle id="change-password-title">{translate('app.account.title')}</DialogTitle>
            <DialogContent sx={{ pt: '8px !important' }}>
                <ChangePasswordForm
                    onCancel={onClose}
                    onDone={() => {
                        notify('app.account.changed', { type: 'success' });
                        onClose();
                    }}
                />
            </DialogContent>
        </Dialog>
    );
};
