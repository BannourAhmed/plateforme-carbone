import { useState } from 'react';
import { Button, IconButton, Menu, MenuItem, Tooltip, useMediaQuery, type Theme } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import TranslateIcon from '@mui/icons-material/Translate';
import { useLocaleState, useLocales, useTranslate } from 'react-admin';

/** French or English: the name on wide screens, the icon alone on phones. */
export const LanguageSwitch = () => {
    const translate = useTranslate();
    const [locale, setLocale] = useLocaleState();
    const locales = useLocales();
    const phone = useMediaQuery((theme: Theme) => theme.breakpoints.down('sm'));
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    const current = locales.find((item) => item.locale === locale);
    const label = translate('app.language');

    return (
        <>
            {phone ? (
                <Tooltip title={label}>
                    <IconButton color="inherit" aria-label={label} onClick={(event) => setAnchor(event.currentTarget)}>
                        <TranslateIcon />
                    </IconButton>
                </Tooltip>
            ) : (
                <Button
                    color="inherit"
                    aria-label={label}
                    startIcon={<TranslateIcon />}
                    endIcon={<ExpandMoreIcon fontSize="small" />}
                    onClick={(event) => setAnchor(event.currentTarget)}
                >
                    {current?.name ?? locale}
                </Button>
            )}
            <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
                {locales.map((item) => (
                    <MenuItem
                        key={item.locale}
                        selected={item.locale === locale}
                        onClick={() => {
                            setLocale(item.locale);
                            setAnchor(null);
                        }}
                    >
                        {item.name}
                    </MenuItem>
                ))}
            </Menu>
        </>
    );
};
