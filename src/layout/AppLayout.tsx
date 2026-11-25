import { forwardRef } from 'react';
import { Box, ListItemIcon, ListItemText, MenuItem, Typography } from '@mui/material';
import LockIcon from '@mui/icons-material/Lock';
import { Link } from 'react-router-dom';
import {
    AppBar,
    Layout,
    Logout,
    TitlePortal,
    UserMenu,
    useGetIdentity,
    useTranslate,
    useUserMenu,
    type LayoutProps,
} from 'react-admin';
import { ForcedPasswordChange } from '../account/ChangePassword';
import { PageTrail } from '../navigation';
import { NotificationsBell } from '../notifications/NotificationsBell';
import { ProducerSearch, SearchButton } from '../search';
import { ThemeDialogProvider, ThemeMenuItem } from '../themes/ThemePicker';
import { AppMenu } from './AppMenu';
import { LanguageSwitch } from './LanguageSwitch';

const ChangePasswordMenuItem = forwardRef<HTMLAnchorElement>((_props, ref) => {
    const translate = useTranslate();
    const userMenu = useUserMenu();
    return (
        <MenuItem component={Link} to="/account/password" ref={ref} onClick={() => userMenu?.onClose()}>
            <ListItemIcon>
                <LockIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>{translate('app.account.menu')}</ListItemText>
        </MenuItem>
    );
});
ChangePasswordMenuItem.displayName = 'ChangePasswordMenuItem';

const AppUserMenu = () => (
    <UserMenu>
        <ThemeMenuItem />
        <ChangePasswordMenuItem />
        <Logout />
    </UserMenu>
);

/** The name, and from medium screens up the service and who runs it (same words as the sign-in page). */
const Brand = () => {
    const translate = useTranslate();
    return (
        <Box sx={{ display: { xs: 'none', sm: 'flex' }, alignItems: 'center', gap: 1, mr: 2.5 }}>
            <Box
                aria-hidden
                sx={{
                    width: 30,
                    height: 30,
                    borderRadius: '9px',
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: 17,
                    bgcolor: 'rgba(255, 255, 255, 0.12)',
                }}
            >
                🌱
            </Box>
            <Box>
                <Typography noWrap sx={{ fontWeight: 800, letterSpacing: 0.3, fontSize: 17, lineHeight: 1.15 }}>
                    {translate('app.title')}
                </Typography>
                <Typography noWrap sx={{ display: { xs: 'none', md: 'block' }, fontSize: 11.5, fontWeight: 600, lineHeight: 1.2, opacity: 0.72 }}>
                    {translate('app.tagline')} · {translate('app.operator')}
                </Typography>
            </Box>
            <Box sx={{ width: '1px', height: 22, bgcolor: 'rgba(255, 255, 255, 0.22)', ml: 1.5 }} />
        </Box>
    );
};

// No refresh button: lists and pages refetch on their own. The producer
// search, the bell and the language switch take its place.
const AppAppBar = () => (
    <AppBar
        userMenu={<AppUserMenu />}
        toolbar={
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <SearchButton />
                <NotificationsBell />
                <LanguageSwitch />
            </Box>
        }
    >
        <Brand />
        <TitlePortal sx={{ fontWeight: 600 }} />
    </AppBar>
);

/** The usual layout, or the password screen while a temporary password is in use. */
export const AppLayout = ({ children }: LayoutProps) => {
    const { identity, refetch } = useGetIdentity();
    if (identity?.mustChangePassword) return <ForcedPasswordChange onDone={() => refetch()} />;
    return (
        <ThemeDialogProvider>
            <Layout
                appBar={AppAppBar}
                menu={AppMenu}
                sx={{
                    // react-admin sizes the layout to fit its widest child; a calendar
                    // or a table would then widen the whole app past a phone's screen.
                    minWidth: 0,
                    '& .RaLayout-content': { pt: 2, px: { xs: 1.5, md: 3 }, pb: 4, minWidth: 0 },
                }}
            >
                <PageTrail />
                {children}
                <ProducerSearch />
            </Layout>
        </ThemeDialogProvider>
    );
};
