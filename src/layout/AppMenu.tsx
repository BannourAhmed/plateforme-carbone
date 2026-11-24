import type { ReactNode } from 'react';
import { Divider, ListSubheader } from '@mui/material';
import { Menu, useCanAccess, usePermissions, useSidebarState, useTranslate } from 'react-admin';
import {
    CalculatorIcon,
    CalendarIcon,
    DocumentsIcon,
    FarmsIcon,
    OverviewIcon,
    PartnersIcon,
    PhotosIcon,
    PracticesIcon,
    ProducersIcon,
    ProgramIcon,
    ProjectsIcon,
    SettingsIcon,
    TeamIcon,
} from '../icons';
import { tokens } from '../theme';

type Item = { to: string; label: string; icon: ReactNode; show?: boolean };
type Section = { key: string; label?: string; items: Item[] };

/**
 * The sidebar, grouped by what the pages work on: the day (overview and
 * agenda), the producers and their farms, the programme (projects, their
 * follow-up and the partners who fund them), the files kept on them, the
 * tools, then administration. Partner users (no organization.read) only get
 * what concerns their projects; an empty group disappears with its heading.
 */
export const AppMenu = () => {
    const translate = useTranslate();
    const [open] = useSidebarState();
    const { canAccess: canManageUsers } = useCanAccess({ resource: 'memberships', action: 'list' });
    const { permissions } = usePermissions<string[]>();
    const list = Array.isArray(permissions) ? permissions : [];
    const team = list.includes('organization.read');

    const sections: Section[] = [
        {
            key: 'day',
            items: [
                { to: '/', label: 'app.menu.overview', icon: <OverviewIcon /> },
                { to: '/calendar', label: 'app.menu.calendar', icon: <CalendarIcon />, show: team },
            ],
        },
        {
            key: 'operations',
            label: 'app.menu.section_operations',
            items: [
                { to: '/producers', label: 'app.menu.producers', icon: <ProducersIcon /> },
                { to: '/farms', label: 'app.menu.farms', icon: <FarmsIcon /> },
            ],
        },
        {
            key: 'program',
            label: 'app.menu.section_program',
            items: [
                { to: '/projects', label: 'app.menu.projects', icon: <ProjectsIcon /> },
                { to: '/tracking', label: 'app.menu.tracking', icon: <PracticesIcon /> },
                { to: '/partners', label: 'app.menu.partners', icon: <PartnersIcon /> },
            ],
        },
        {
            key: 'files',
            label: 'app.menu.section_files',
            items: [
                { to: '/documents', label: 'app.menu.documents', icon: <DocumentsIcon /> },
                { to: '/photos', label: 'app.menu.photos', icon: <PhotosIcon /> },
            ],
        },
        {
            key: 'tools',
            label: 'app.menu.section_tools',
            items: [
                { to: '/calculator', label: 'app.menu.calculator', icon: <CalculatorIcon />, show: team },
                { to: '/guide', label: 'app.menu.guide', icon: <ProgramIcon /> },
            ],
        },
        {
            key: 'admin',
            label: 'app.menu.section_admin',
            items: [
                { to: '/memberships', label: 'app.menu.team', icon: <TeamIcon />, show: canManageUsers },
                { to: '/settings', label: 'app.menu.settings', icon: <SettingsIcon />, show: list.includes('settings.manage') },
            ],
        },
    ];

    // MenuList takes its entries as direct children (no fragments): headings
    // and rules sit flat between the links, and arrow keys skip over them.
    const entries: ReactNode[] = [];
    for (const section of sections) {
        const items = section.items.filter((item) => item.show !== false);
        if (items.length === 0) continue;
        if (section.label) {
            // Folded to icons, the headings would not fit: a rule keeps the groups apart.
            entries.push(
                open ? (
                    <ListSubheader key={`${section.key}-heading`} disableSticky sx={headingSx}>
                        {translate(section.label)}
                    </ListSubheader>
                ) : (
                    <Divider key={`${section.key}-rule`} component="li" sx={{ my: 1, mx: 1.5 }} />
                ),
            );
        }
        for (const item of items) {
            entries.push(
                item.to === '/' ? (
                    <Menu.DashboardItem key={item.to} primaryText={item.label} leftIcon={item.icon} />
                ) : (
                    <Menu.Item key={item.to} to={item.to} primaryText={item.label} leftIcon={item.icon} />
                ),
            );
        }
    }

    return <Menu sx={{ pt: 1.5, pb: 2 }}>{entries}</Menu>;
};

const headingSx = {
    bgcolor: 'transparent',
    color: tokens.textSecondary,
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: '0.12em',
    lineHeight: 1.4,
    textTransform: 'uppercase',
    px: 2.75,
    pt: 2,
    pb: 0.75,
} as const;
