import { Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { useTranslate } from 'react-admin';
import { Empty, useFormat } from '../common';
import type { LogEntry } from '../types';

type Translate = ReturnType<typeof useTranslate>;

const pair = (value: unknown): [string, string] | null =>
    Array.isArray(value) && value.length === 2 && value[0] !== value[1] ? [String(value[0]), String(value[1])] : null;

/** The details worth a word: a new account, a role from → to, how many sessions ended… */
export const describeDetails = (entry: LogEntry, translate: Translate) => {
    const details = entry.details ?? {};
    const parts: string[] = [];
    if (details.created_account) parts.push(translate('console.journal.detail.new_account'));
    if (details.temporary_password) parts.push(translate('console.journal.detail.temporary'));
    if (entry.action === 'member.added' && typeof details.role === 'string') parts.push(translate(`app.role.${details.role}`));
    const role = pair(details.role);
    if (role) parts.push(translate('console.journal.detail.role', { from: translate(`app.role.${role[0]}`), to: translate(`app.role.${role[1]}`) }));
    const status = pair(details.status);
    if (status)
        parts.push(
            translate('console.journal.detail.status', { from: translate(`app.member_status.${status[0]}`), to: translate(`app.member_status.${status[1]}`) }),
        );
    const renamed = pair(details.name);
    if (renamed) parts.push(translate('console.journal.detail.renamed', { from: renamed[0], to: renamed[1] }));
    if (typeof details.removed_factors === 'number') parts.push(translate('console.journal.detail.factors', { smart_count: details.removed_factors }));
    if (typeof details.revoked_sessions === 'number') parts.push(translate('console.journal.detail.sessions', { smart_count: details.revoked_sessions }));
    if (entry.action === 'password.email' && typeof details.email === 'string') parts.push(translate('console.journal.detail.sent_to', { email: details.email }));
    return parts.join(' · ');
};

const wide = { display: { xs: 'none', md: 'table-cell' } } as const;

export const JournalTable = ({ entries, showAccount = true, showOrganization = true }: { entries: LogEntry[]; showAccount?: boolean; showOrganization?: boolean }) => {
    const translate = useTranslate();
    const format = useFormat();
    if (entries.length === 0) return <Empty>{translate('console.journal.none')}</Empty>;
    return (
        <Table size="small" sx={{ tableLayout: 'fixed', '& td, & th': { px: 1.5, verticalAlign: 'top' } }}>
            <TableHead>
                <TableRow>
                    <TableCell sx={{ width: { xs: 110, sm: 200 } }}>{translate('console.journal.when')}</TableCell>
                    <TableCell>{translate('console.journal.what')}</TableCell>
                    {showAccount && <TableCell sx={wide}>{translate('console.journal.account')}</TableCell>}
                    {showOrganization && <TableCell sx={wide}>{translate('console.journal.organization')}</TableCell>}
                    <TableCell sx={wide}>{translate('console.journal.who')}</TableCell>
                </TableRow>
            </TableHead>
            <TableBody>
                {entries.map((entry) => {
                    const details = describeDetails(entry, translate);
                    return (
                        <TableRow key={entry.id}>
                            <TableCell>
                                <Typography variant="body2">{format.dateTime(entry.created_at)}</Typography>
                            </TableCell>
                            <TableCell sx={{ overflowWrap: 'anywhere' }}>
                                <Typography variant="body2" fontWeight={600}>
                                    {translate(`console.journal.action.${entry.action}`, { _: entry.action })}
                                </Typography>
                                {details && (
                                    <Typography variant="caption" color="text.secondary" component="div">
                                        {details}
                                    </Typography>
                                )}
                            </TableCell>
                            {showAccount && (
                                <TableCell sx={{ ...wide, overflowWrap: 'anywhere' }}>
                                    <Typography variant="body2">{entry.user_email ?? ''}</Typography>
                                </TableCell>
                            )}
                            {showOrganization && (
                                <TableCell sx={{ ...wide, overflowWrap: 'anywhere' }}>
                                    <Typography variant="body2">{entry.organization_name ?? ''}</Typography>
                                </TableCell>
                            )}
                            <TableCell sx={{ ...wide, overflowWrap: 'anywhere' }}>
                                <Typography variant="body2" color="text.secondary">
                                    {entry.actor_email ?? ''}
                                </Typography>
                            </TableCell>
                        </TableRow>
                    );
                })}
            </TableBody>
        </Table>
    );
};
