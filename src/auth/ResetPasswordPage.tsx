import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Alert, Box, Button, Card, CardContent, CircularProgress, IconButton, InputAdornment, Stack, TextField, Typography } from '@mui/material';
import LockResetIcon from '@mui/icons-material/LockReset';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import { useTranslate } from 'react-admin';
import { useNavigate } from 'react-router-dom';
import { MIN_PASSWORD_LENGTH } from '../lib/passwords';
import { supabase } from '../lib/supabase';
import { OTP_LENGTH, OtpCodeField } from './OtpCodeField';
import { noteSignOut } from './session';

type Phase = 'checking' | 'ready' | 'no_session';

/**
 * Choosing a new password from the "forgot password" e-mail (Corhexia Med's
 * ResetPassword). The link's session is password-only: when the account has an
 * authenticator, Supabase Auth changes the password only once its code is in
 * (aal2), so the code is asked here too. Then every device is signed out and
 * the person signs in again with the new password.
 */
export const ResetPasswordPage = () => {
    const translate = useTranslate();
    const navigate = useNavigate();
    const [phase, setPhase] = useState<Phase>('checking');
    const [factorId, setFactorId] = useState<string | null>(null);
    const [password, setPassword] = useState('');
    const [confirmation, setConfirmation] = useState('');
    const [visible, setVisible] = useState(false);
    const [code, setCode] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const otpRef = useRef<HTMLInputElement>(null);
    const ready = useRef(false);

    // The session comes from the link; INITIAL_SESSION without one means the link was spent or expired.
    useEffect(() => {
        let alive = true;
        const checkLevel = async () => {
            const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
            if (!alive || !(data?.currentLevel === 'aal1' && data?.nextLevel === 'aal2')) return;
            const { data: factors } = await supabase.auth.mfa.listFactors();
            if (alive) setFactorId(factors?.totp[0]?.id ?? null);
        };
        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((event, session) => {
            if (!alive) return;
            if (session) {
                if (ready.current) return;
                ready.current = true;
                setPhase('ready');
                // Off the auth callback: awaiting the client inside it deadlocks.
                setTimeout(() => void checkLevel(), 0);
            } else if (event === 'INITIAL_SESSION') {
                setPhase('no_session');
            }
        });
        return () => {
            alive = false;
            subscription.unsubscribe();
        };
    }, []);

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (phase !== 'ready' || saving) return;
        if (password.length < MIN_PASSWORD_LENGTH) return setError(translate('app.account.too_short', { min: MIN_PASSWORD_LENGTH }));
        if (password !== confirmation) return setError(translate('app.account.mismatch'));
        if (factorId && code.length < OTP_LENGTH) {
            otpRef.current?.focus();
            return setError(translate('app.reset_password.code_needed'));
        }
        setError(null);
        setSaving(true);
        try {
            if (factorId) {
                const challenge = await supabase.auth.mfa.challenge({ factorId });
                if (challenge.error) throw challenge.error;
                const verify = await supabase.auth.mfa.verify({ factorId, challengeId: challenge.data.id, code });
                if (verify.error) {
                    setCode('');
                    otpRef.current?.focus();
                    throw verify.error;
                }
            }
            const { error: updateError } = await supabase.auth.updateUser({ password });
            if (updateError) throw updateError;

            // 'global' on purpose: a new password must end every other session too,
            // in case the old one was known. The password is saved: a failed
            // sign-out must not read as a failed reset.
            noteSignOut('password_changed');
            try {
                await supabase.auth.signOut({ scope: 'global' });
            } catch {
                await supabase.auth.signOut({ scope: 'local' });
            }
            navigate('/login', { replace: true });
        } catch (caught) {
            const known: Record<string, string> = {
                same_password: 'app.reset_password.same_password',
                weak_password: 'app.account.weak',
                mfa_verification_failed: 'app.mfa.invalid_code',
                mfa_challenge_expired: 'app.mfa.invalid_code',
                over_request_rate_limit: 'app.mfa.too_many',
                session_not_found: 'app.reset_password.link_invalid',
            };
            const key = known[(caught as { code?: string })?.code ?? ''];
            setError(key ? translate(key) : caught instanceof Error ? caught.message : translate('ra.notification.http_error'));
        } finally {
            setSaving(false);
        }
    };

    const visibility = (
        <InputAdornment position="end">
            <IconButton
                aria-label={translate(visible ? 'app.login.hide_password' : 'app.login.show_password')}
                onClick={() => setVisible((shown) => !shown)}
                edge="end"
            >
                {visible ? <VisibilityOffIcon /> : <VisibilityIcon />}
            </IconButton>
        </InputAdornment>
    );

    return (
        <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', bgcolor: 'background.default', px: 2, py: 4 }}>
            <Card sx={{ width: '100%', maxWidth: 440 }} elevation={2}>
                <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
                    <Stack alignItems="center" gap={1} sx={{ mb: 3, textAlign: 'center' }}>
                        <LockResetIcon color="primary" fontSize="large" />
                        <Typography variant="h6" component="h1">
                            {translate('app.reset_password.title')}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                            {translate(
                                phase === 'no_session' ? 'app.reset_password.link_invalid' : factorId ? 'app.reset_password.body_mfa' : 'app.reset_password.body',
                            )}
                        </Typography>
                    </Stack>

                    {phase === 'checking' && (
                        <Box sx={{ display: 'grid', placeItems: 'center', py: 3 }}>
                            <CircularProgress />
                        </Box>
                    )}

                    {phase === 'no_session' && (
                        <Button fullWidth variant="outlined" size="large" onClick={() => navigate('/login', { replace: true })}>
                            {translate('app.reset_password.back_to_login')}
                        </Button>
                    )}

                    {phase === 'ready' && (
                        <form onSubmit={handleSubmit} noValidate>
                            <Stack gap={2}>
                                {error && <Alert severity="error">{error}</Alert>}
                                <TextField
                                    type={visible ? 'text' : 'password'}
                                    label={translate('app.account.new_password')}
                                    value={password}
                                    onChange={(event) => setPassword(event.target.value)}
                                    autoComplete="new-password"
                                    helperText={translate('app.account.too_short', { min: MIN_PASSWORD_LENGTH })}
                                    InputProps={{ endAdornment: visibility }}
                                    autoFocus
                                    fullWidth
                                />
                                <TextField
                                    type={visible ? 'text' : 'password'}
                                    label={translate('app.account.confirm')}
                                    value={confirmation}
                                    onChange={(event) => setConfirmation(event.target.value)}
                                    autoComplete="new-password"
                                    fullWidth
                                />
                                {factorId && (
                                    <Box>
                                        <Typography variant="body2" fontWeight={650} sx={{ mb: 1 }}>
                                            {translate('app.reset_password.code')}
                                        </Typography>
                                        <OtpCodeField value={code} onChange={setCode} busy={saving} inputRef={otpRef} size="small" label={translate('app.reset_password.code')} />
                                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                                            {translate('app.mfa.lost_phone')}
                                        </Typography>
                                    </Box>
                                )}
                                <Button type="submit" variant="contained" size="large" disabled={saving}>
                                    {saving ? <CircularProgress size={24} color="inherit" /> : translate('app.reset_password.save')}
                                </Button>
                            </Stack>
                        </form>
                    )}
                </CardContent>
            </Card>
        </Box>
    );
};
