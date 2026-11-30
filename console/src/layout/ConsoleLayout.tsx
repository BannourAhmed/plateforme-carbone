import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import ApartmentOutlinedIcon from '@mui/icons-material/ApartmentOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import PeopleAltOutlinedIcon from '@mui/icons-material/PeopleAltOutlined';
import { AppBar, Layout, Menu, TitlePortal, useTranslate } from 'react-admin';
import { SessionGuard } from '@app/auth/SessionGuard';

const Brand = () => {
    const translate = useTranslate();
    return (
        <Box sx={{ display: { xs: 'none', sm: 'flex' }, alignItems: 'baseline', gap: 1, mr: 2.5, whiteSpace: 'nowrap' }}>
            <Typography sx={{ fontWeight: 800, fontSize: 17 }}>{translate('console.brand')}</Typography>
            <Typography sx={{ fontSize: 13, opacity: 0.75 }}>{translate('console.title')}</Typography>
        </Box>
    );
};

const ConsoleAppBar = () => (
    <AppBar>
        <Brand />
        <TitlePortal />
    </AppBar>
);

const ConsoleMenu = () => {
    const translate = useTranslate();
    return (
        <Menu>
            <Menu.Item to="/" primaryText={translate('console.menu.organizations')} leftIcon={<ApartmentOutlinedIcon />} />
            <Menu.Item to="/accounts" primaryText={translate('console.menu.accounts')} leftIcon={<PeopleAltOutlinedIcon />} />
            <Menu.Item to="/journal" primaryText={translate('console.menu.journal')} leftIcon={<HistoryOutlinedIcon />} />
        </Menu>
    );
};

/** react-admin's layout, with the platform's idle and maximum-length sign-outs (SessionGuard). */
export const ConsoleLayout = ({ children }: { children: ReactNode }) => (
    <>
        <SessionGuard />
        <Layout appBar={ConsoleAppBar} menu={ConsoleMenu} sx={{ '& .RaLayout-content': { px: { xs: 1.5, sm: 3 }, py: 3, minWidth: 0 } }}>
            {children}
        </Layout>
    </>
);
