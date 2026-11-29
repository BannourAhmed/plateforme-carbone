import type { ReactNode } from 'react';
import { Box, ButtonBase, Checkbox, Tooltip, Typography } from '@mui/material';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import { useTranslate } from 'react-admin';
import { PRACTICE_SCOPE_EMOJI } from '../domain';
import { PracticeChip, type Practice } from '../practices/PracticeChip';
import { tokens } from '../theme';

/**
 * A practice of the catalogue as a card to tick, as in the workbook's
 * drop-down list: its code and name, what it acts on and what it is. A
 * practice already followed (years, notes or documents) is locked: it stays.
 * `note` adds what is worth knowing about it on this farm.
 */
export const PracticeTile = ({
    practice,
    checked,
    locked = false,
    note,
    onToggle,
}: {
    practice: Practice;
    checked: boolean;
    locked?: boolean;
    note?: ReactNode;
    onToggle: () => void;
}) => {
    const translate = useTranslate();
    return (
        <ButtonBase
            onClick={() => {
                if (!locked) onToggle();
            }}
            aria-pressed={checked}
            sx={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 1,
                p: 1.5,
                textAlign: 'left',
                borderRadius: 3,
                border: `2px solid ${checked ? practice.color : tokens.divider}`,
                bgcolor: checked ? `${practice.color}0f` : 'background.paper',
                transition: 'border-color 0.15s, background-color 0.15s',
            }}
        >
            <Checkbox checked={checked} disabled={locked} tabIndex={-1} sx={{ p: 0.25, color: practice.color, '&.Mui-checked': { color: practice.color } }} />
            <Box sx={{ minWidth: 0, flex: 1 }}>
                {/* The code on its colour, then the whole name (wrapping: long names are what tells practices apart). */}
                <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
                    <PracticeChip practice={practice} size="small" withName={false} tooltip={false} />
                    <Typography variant="body2" component="span" sx={{ fontWeight: 600, minWidth: 0 }}>
                        {practice.name}
                        {practice.active === false && (
                            <Box component="span" sx={{ color: 'text.secondary', fontWeight: 500, ml: 0.75 }}>
                                ({translate('app.practices.archived')})
                            </Box>
                        )}
                    </Typography>
                </Box>
                <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.5 }}>
                    {practice.scope ? `${PRACTICE_SCOPE_EMOJI[practice.scope]} ${translate(`app.practice_scope.${practice.scope}`)} · ` : ''}
                    {practice.description}
                </Typography>
                {note && (
                    <Typography variant="caption" component="p" sx={{ mt: 0.5, fontWeight: 600, color: 'text.primary' }}>
                        {note}
                    </Typography>
                )}
            </Box>
            {locked && (
                <Tooltip title={translate('app.farm_practices.keep_with_data')}>
                    <LockOutlinedIcon fontSize="small" color="action" />
                </Tooltip>
            )}
        </ButtonBase>
    );
};
