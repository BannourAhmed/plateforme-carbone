import { useState, type FormEvent } from 'react';
import { Box, Button, Card, CardContent, CircularProgress, Stack, TextField, Typography } from '@mui/material';
import { LocalesMenuButton, useLogin, useNotify, useTranslate } from 'react-admin';
import { GAS_COLORS, GASES } from '../domain';
import { gasLabel } from '../estimates/formulas';
import { tint, tokens } from '../theme';

/**
 * The decarbonization team's side of the page: its mission and the three gases
 * the platform accounts for. On a phone it shrinks to a band above the form.
 */
const MissionPanel = () => {
    const translate = useTranslate();
    return (
        <Box
            sx={{
                position: 'relative',
                overflow: 'hidden',
                color: '#fff',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: { xs: 2.5, md: 4 },
                px: { xs: 2, sm: 3, md: 7 },
                py: { xs: 2.5, md: 6 },
                // Text sits on the theme's two deep colours; its light one only tints the far corner.
                background: `radial-gradient(circle at 88% 92%, ${tint(tokens.heroLight, 55)} 0%, transparent 42%), linear-gradient(150deg, ${tokens.heroDeep} 0%, ${tokens.heroMain} 100%)`,
            }}
        >
            <Stack direction="row" alignItems="center" gap={1.25}>
                <Box
                    aria-hidden
                    sx={{ width: 36, height: 36, borderRadius: '10px', display: 'grid', placeItems: 'center', fontSize: 20, bgcolor: 'rgba(255, 255, 255, 0.12)' }}
                >
                    🌱
                </Box>
                <Typography sx={{ fontWeight: 800, letterSpacing: 0.3, fontSize: 20 }}>{translate('app.title')}</Typography>
            </Stack>

            <Box sx={{ maxWidth: 540, position: 'relative' }}>
                <Typography sx={{ fontSize: 13, fontWeight: 700, letterSpacing: 1.2, textTransform: 'uppercase', color: tint(tokens.heroLight, 35, '#ffffff') }}>
                    {translate('app.tagline')} · {translate('app.operator')}
                </Typography>
                <Typography component="h1" sx={{ fontSize: { xs: 24, md: 38 }, fontWeight: 800, lineHeight: 1.15, mt: 1, textWrap: 'balance' }}>
                    {translate('app.login.headline')}
                </Typography>
                <Typography sx={{ display: { xs: 'none', md: 'block' }, mt: 2, fontSize: 16.5, lineHeight: 1.55, opacity: 0.88 }}>
                    {translate('app.login.body')}
                </Typography>
                <Stack component="ul" direction="row" flexWrap="wrap" gap={1} sx={{ display: { xs: 'none', md: 'flex' }, listStyle: 'none', p: 0, m: 0, mt: 3 }}>
                    {GASES.map((gas) => (
                        <Box
                            component="li"
                            key={gas}
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 0.75,
                                px: 1.5,
                                py: 0.75,
                                borderRadius: 999,
                                bgcolor: 'rgba(255, 255, 255, 0.1)',
                                border: '1px solid rgba(255, 255, 255, 0.16)',
                                fontSize: 13.5,
                            }}
                        >
                            <Box aria-hidden sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: GAS_COLORS[gas] }} />
                            <Box component="span" sx={{ fontWeight: 700 }}>
                                {gasLabel(gas)}
                            </Box>
                            <Box component="span" sx={{ opacity: 0.85 }}>
                                {translate(`app.emissions.gas.${gas}`)}
                            </Box>
                        </Box>
                    ))}
                </Stack>
            </Box>

            <Typography sx={{ display: { xs: 'none', md: 'block' }, fontSize: 13, opacity: 0.8, position: 'relative' }}>
                {translate('app.login.method')} · {translate('app.operator_site')}
            </Typography>
            <Box
                aria-hidden
                sx={{ display: { xs: 'none', md: 'block' }, position: 'absolute', right: 36, bottom: 20, fontSize: 150, lineHeight: 1, opacity: 0.14, pointerEvents: 'none' }}
            >
                🌾
            </Box>
        </Box>
    );
};

export const LoginPage = () => {
    const translate = useTranslate();
    const login = useLogin();
    const notify = useNotify();
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setSubmitting(true);
        try {
            await login({ email: String(form.get('email')).trim(), password: String(form.get('password')) });
        } catch (error) {
            notify(error instanceof Error ? error.message : 'ra.auth.sign_in_error', { type: 'error' });
            setSubmitting(false);
        }
    };

    return (
        <Box
            sx={{
                minHeight: '100vh',
                display: 'grid',
                gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.1fr) minmax(0, 1fr)' },
                gridTemplateRows: { xs: 'auto 1fr', md: 'minmax(0, 1fr)' },
                bgcolor: 'background.default',
            }}
        >
            <MissionPanel />
            {/* On a phone the form follows the band directly; on wider screens it is centred. */}
            <Box sx={{ position: 'relative', display: 'grid', justifyItems: 'center', alignItems: { xs: 'start', md: 'center' }, px: 2, pt: 7, pb: { xs: 4, md: 7 } }}>
                <Box sx={{ position: 'absolute', top: 8, right: 8 }}>
                    <LocalesMenuButton />
                </Box>
                <Card sx={{ width: '100%', maxWidth: 400 }} elevation={2}>
                    <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
                        <Typography variant="h5" component="h2" fontWeight={700}>
                            {translate('app.login.title')}
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 3 }}>
                            {translate('app.login.restricted')}
                        </Typography>
                        <form onSubmit={handleSubmit} noValidate>
                            <Stack gap={2}>
                                <TextField
                                    name="email"
                                    type="email"
                                    label={translate('app.auth.email')}
                                    autoComplete="username"
                                    autoFocus
                                    required
                                    fullWidth
                                />
                                <TextField
                                    name="password"
                                    type="password"
                                    label={translate('app.auth.password')}
                                    autoComplete="current-password"
                                    required
                                    fullWidth
                                />
                                <Button type="submit" variant="contained" size="large" disabled={submitting}>
                                    {submitting ? <CircularProgress size={24} color="inherit" /> : translate('app.auth.sign_in')}
                                </Button>
                            </Stack>
                        </form>
                    </CardContent>
                </Card>
            </Box>
        </Box>
    );
};
