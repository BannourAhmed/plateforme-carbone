import { Box, Stack, Typography } from '@mui/material';
import { Title, useTranslate } from 'react-admin';
import { PracticesCatalogue } from '../practices/PracticesCatalogue';

/** The organization's settings. For now: its catalogue of reduction practices. */
export const SettingsPage = () => {
    const translate = useTranslate();
    return (
        <Box sx={{ pt: 1 }}>
            <Title title="app.settings.title" />
            <Stack gap={0.5} sx={{ mb: 2.5 }}>
                <Typography variant="h5" component="h1">
                    {translate('app.settings.title')}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                    {translate('app.settings.subtitle')}
                </Typography>
            </Stack>
            <PracticesCatalogue />
        </Box>
    );
};
