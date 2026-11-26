import { useState } from 'react';
import { Alert, Breadcrumbs, Button, Card, Link, Tab, Tabs, Typography } from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import PersonAddAlt1OutlinedIcon from '@mui/icons-material/PersonAddAlt1Outlined';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { Title, useTranslate } from 'react-admin';
import { countryName } from '@app/address/countries';
import { tokens } from '@app/theme';
import { Empty, Loading, PageHeader, useConsoleQuery, useFormat } from '../common';
import { AccountsTable } from '../accounts/AccountsTable';
import { JournalTable } from '../journal/JournalTable';
import { errorKey } from '../rpc';
import type { AccountLine, LogEntry } from '../types';
import { AddMemberDialog, EditOrganizationDialog } from './OrganizationDialog';
import { useOrganizations } from './OrganizationList';

/** One organization: its users (and what can be done for each) and its journal. */
export const OrganizationPage = () => {
    const { organizationId = '' } = useParams();
    const translate = useTranslate();
    const format = useFormat();
    const [tab, setTab] = useState(0);
    const [dialog, setDialog] = useState<'edit' | 'add' | null>(null);
    const organizations = useOrganizations();
    const accounts = useConsoleQuery<AccountLine[]>(['accounts', organizationId], 'operator_accounts', { p_organization_id: organizationId });
    const journal = useConsoleQuery<LogEntry[]>(['log', 'organization', organizationId], 'operator_log', { p_organization_id: organizationId }, tab === 1);
    const organization = organizations.data?.find((row) => row.id === organizationId);

    if (organizations.error) return <Alert severity="error">{translate(errorKey(organizations.error), { _: (organizations.error as Error).message })}</Alert>;
    if (organizations.isPending) return <Loading />;
    if (!organization) return <Alert severity="warning">{translate('console.errors.organization_not_found')}</Alert>;

    return (
        <>
            <Title title={organization.name} />
            <Breadcrumbs sx={{ mb: 1, fontSize: 14 }}>
                <Link component={RouterLink} to="/" underline="hover" color="inherit">
                    {translate('console.menu.organizations')}
                </Link>
                <Typography color="text.primary" fontSize={14}>
                    {organization.name}
                </Typography>
            </Breadcrumbs>
            <PageHeader
                title={organization.name}
                subtitle={`${countryName(organization.country_code, format.locale)} · ${translate('console.organizations.created', { date: format.date(organization.created_at) })}`}
                actions={
                    <>
                        <Button variant="outlined" startIcon={<EditOutlinedIcon />} onClick={() => setDialog('edit')}>
                            {translate('console.organizations.edit')}
                        </Button>
                        <Button variant="contained" startIcon={<PersonAddAlt1OutlinedIcon />} onClick={() => setDialog('add')}>
                            {translate('console.organizations.add_member')}
                        </Button>
                    </>
                }
            />
            <Card>
                <Tabs value={tab} onChange={(_event, value) => setTab(value)} sx={{ px: 2, borderBottom: `1px solid ${tokens.divider}` }}>
                    <Tab label={`${translate('console.organizations.tab_accounts')} (${organization.members + organization.disabled})`} />
                    <Tab label={translate('console.organizations.tab_journal')} />
                </Tabs>
                {tab === 0 ? (
                    accounts.error ? (
                        <Alert severity="error">{translate(errorKey(accounts.error), { _: (accounts.error as Error).message })}</Alert>
                    ) : accounts.isPending ? (
                        <Loading />
                    ) : accounts.data.length === 0 ? (
                        <Empty>{translate('console.organizations.no_members')}</Empty>
                    ) : (
                        <AccountsTable lines={accounts.data} showOrganization={false} />
                    )
                ) : journal.isPending ? (
                    <Loading />
                ) : (
                    <JournalTable entries={journal.data ?? []} showOrganization={false} />
                )}
            </Card>
            {dialog === 'edit' && <EditOrganizationDialog organization={organization} onClose={() => setDialog(null)} />}
            {dialog === 'add' && <AddMemberDialog organization={organization} onClose={() => setDialog(null)} />}
        </>
    );
};
