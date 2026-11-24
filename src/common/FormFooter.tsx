import { Box, Button } from '@mui/material';
import { SaveButton, useTranslate } from 'react-admin';
import { useNavigate } from 'react-router-dom';
import { tint, tokens } from '../theme';

/** The bottom bar of a creation page: back, and save. */
export const FormFooter = ({ saveLabel }: { saveLabel?: string }) => {
    const translate = useTranslate();
    const navigate = useNavigate();
    return (
        <Box
            sx={{
                position: 'sticky',
                bottom: 0,
                zIndex: 5,
                mt: 2.5,
                py: 1.5,
                px: 2,
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 1.5,
                bgcolor: tint(tokens.background, 92),
                backdropFilter: 'blur(6px)',
                borderTop: 1,
                borderColor: 'divider',
            }}
        >
            <Button color="inherit" onClick={() => navigate(-1)}>
                {translate('ra.action.cancel')}
            </Button>
            <SaveButton label={saveLabel} sx={{ px: 3 }} />
        </Box>
    );
};
