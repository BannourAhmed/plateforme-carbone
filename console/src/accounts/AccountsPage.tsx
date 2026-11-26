import { useEffect, useState } from 'react';
import { Alert, Card, InputAdornment, TextField, Typography } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import { Title, useTranslate } from 'react-admin';
import { Empty, Loading, PageHeader, useConsoleQuery } from '../common';
import { errorKey } from '../rpc';
import type { AccountLine } from '../types';
import { AccountsTable } from './AccountsTable';

/** Every account of the platform: the place to start when someone calls ("I lost my phone"). */
export const AccountsPage = () => {
    const translate = useTranslate();
    const [typed, setTyped] = useState('');
    const [search, setSearch] = useState('');
    useEffect(() => {
        const timer = setTimeout(() => setSearch(typed.trim()), 250);
        return () => clearTimeout(timer);
    }, [typed]);
    const { data, error, isPending } = useConsoleQuery<AccountLine[]>(['accounts', 'all', search], 'operator_accounts', { p_search: search || null });

    return (
        <>
            <Title title={translate('console.accounts.title')} />
            <PageHeader title={translate('console.accounts.title')} subtitle={translate('console.accounts.subtitle')} />
            <TextField
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                placeholder={translate('console.accounts.search')}
                inputProps={{ 'aria-label': translate('console.accounts.search') }}
                autoFocus
                sx={{ mb: 2, maxWidth: 480 }}
                InputProps={{
                    startAdornment: (
                        <InputAdornment position="start">
                            <SearchIcon fontSize="small" />
                        </InputAdornment>
                    ),
                }}
            />
            <Card>
                {error ? (
                    <Alert severity="error">{translate(errorKey(error), { _: (error as Error).message })}</Alert>
                ) : isPending ? (
                    <Loading />
                ) : data.length === 0 ? (
                    <Empty>{translate('console.accounts.none')}</Empty>
                ) : (
                    <>
                        <AccountsTable lines={data} />
                        {data.length >= 500 && (
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', p: 2 }}>
                                {translate('console.accounts.limit')}
                            </Typography>
                        )}
                    </>
                )}
            </Card>
        </>
    );
};
