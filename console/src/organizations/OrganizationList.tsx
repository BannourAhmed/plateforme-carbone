import { useState } from 'react';
import { Alert, Button, Card, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { useNavigate } from 'react-router-dom';
import { Title, useTranslate } from 'react-admin';
import { countryName } from '@app/address/countries';
import { Empty, Loading, PageHeader, useConsoleQuery, useFormat } from '../common';
import { errorKey } from '../rpc';
import type { OrganizationRow } from '../types';
import { CreateOrganizationDialog } from './OrganizationDialog';

export const useOrganizations = () => useConsoleQuery<OrganizationRow[]>(['organizations'], 'operator_organizations');

const wide = { display: { xs: 'none', md: 'table-cell' } } as const;

/** Every organization, the console's home page. */
export const OrganizationList = () => {
    const translate = useTranslate();
    const format = useFormat();
    const navigate = useNavigate();
    const [creating, setCreating] = useState(false);
    const { data, error, isPending } = useOrganizations();

    return (
        <>
            <Title title={translate('console.organizations.title')} />
            <PageHeader
                title={translate('console.organizations.title')}
                subtitle={translate('console.organizations.subtitle')}
                actions={
                    <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreating(true)}>
                        {translate('console.organizations.new')}
                    </Button>
                }
            />
            <Card>
                {error ? (
                    <Alert severity="error">{translate(errorKey(error), { _: (error as Error).message })}</Alert>
                ) : isPending ? (
                    <Loading />
                ) : data.length === 0 ? (
                    <Empty>{translate('console.organizations.none')}</Empty>
                ) : (
                    <Table sx={{ tableLayout: 'fixed', '& td, & th': { px: 2 } }}>
                        <TableHead>
                            <TableRow>
                                <TableCell>{translate('console.organizations.name')}</TableCell>
                                <TableCell sx={{ width: { xs: 96, sm: 130 } }}>{translate('console.organizations.members')}</TableCell>
                                <TableCell sx={{ ...wide, width: 150 }}>{translate('console.organizations.without_mfa')}</TableCell>
                                <TableCell sx={wide}>{translate('console.organizations.admins')}</TableCell>
                                <TableCell sx={{ ...wide, width: 200 }}>{translate('console.organizations.last_sign_in')}</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {data.map((organization) => (
                                <TableRow
                                    key={organization.id}
                                    hover
                                    sx={{ cursor: 'pointer' }}
                                    onClick={() => navigate(`/organizations/${organization.id}`)}
                                    tabIndex={0}
                                    aria-label={translate('console.organizations.open', { name: organization.name })}
                                    onKeyDown={(event) => {
                                        if (event.key === 'Enter') navigate(`/organizations/${organization.id}`);
                                    }}
                                >
                                    <TableCell sx={{ overflowWrap: 'anywhere' }}>
                                        <Typography variant="body2" fontWeight={650}>
                                            {organization.name}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary">
                                            {countryName(organization.country_code, format.locale)} ·{' '}
                                            {translate('console.organizations.created', { date: format.date(organization.created_at) })}
                                        </Typography>
                                    </TableCell>
                                    <TableCell>
                                        <Typography variant="body2">{organization.members}</Typography>
                                        {organization.disabled > 0 && (
                                            <Typography variant="caption" color="text.secondary">
                                                {translate('console.organizations.disabled', { smart_count: organization.disabled })}
                                            </Typography>
                                        )}
                                    </TableCell>
                                    <TableCell sx={wide}>
                                        <Typography variant="body2" color={organization.without_mfa > 0 ? 'warning.main' : 'text.secondary'} fontWeight={600}>
                                            {organization.without_mfa}
                                        </Typography>
                                    </TableCell>
                                    <TableCell sx={{ ...wide, overflowWrap: 'anywhere' }}>
                                        <Typography variant="body2">{organization.admins.slice(0, 2).join(', ')}</Typography>
                                        {organization.admins.length > 2 && (
                                            <Typography variant="caption" color="text.secondary">
                                                {translate('console.organizations.more_admins', { smart_count: organization.admins.length - 2 })}
                                            </Typography>
                                        )}
                                    </TableCell>
                                    <TableCell sx={wide}>
                                        <Typography variant="body2" color="text.secondary">
                                            {organization.last_sign_in_at ? format.dateTime(organization.last_sign_in_at) : '—'}
                                        </Typography>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                )}
            </Card>
            {creating && (
                <CreateOrganizationDialog
                    onClose={() => setCreating(false)}
                    onCreated={(id) => {
                        setCreating(false);
                        navigate(`/organizations/${id}`);
                    }}
                />
            )}
        </>
    );
};
