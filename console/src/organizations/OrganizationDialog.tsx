import { useMemo, useState, type FormEvent } from 'react';
import { Alert, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { useNotify, useTranslate } from 'react-admin';
import { countryCodes, countryName } from '@app/address/countries';
import { useFormat } from '../common';
import { AccessOutcome, finishAccess, PersonFields, usePerson, validEmail, type AccessResult } from '../accounts/PersonFields';
import { callRpc, errorKey } from '../rpc';
import type { OrganizationRow } from '../types';

const CountryField = ({ value, onChange }: { value: string; onChange: (code: string) => void }) => {
    const translate = useTranslate();
    const { locale } = useFormat();
    const codes = useMemo(() => countryCodes(locale, value), [locale, value]);
    return (
        <TextField select label={translate('console.organization_form.country')} value={value} onChange={(event) => onChange(event.target.value)}>
            {codes.map((code) => (
                <MenuItem key={code} value={code}>
                    {countryName(code, locale)}
                </MenuItem>
            ))}
        </TextField>
    );
};

/** A new organization and its first admin; then the e-mail or the temporary password to pass on. */
export const CreateOrganizationDialog = ({ onClose, onCreated }: { onClose: () => void; onCreated: (organizationId: string) => void }) => {
    const translate = useTranslate();
    const notify = useNotify();
    const queryClient = useQueryClient();
    const [name, setName] = useState('');
    const [country, setCountry] = useState('CA');
    const [person, setPerson] = usePerson('admin');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [done, setDone] = useState<{ organizationId: string; outcome: AccessResult } | null>(null);

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        if (busy) return;
        setBusy(true);
        setError(null);
        try {
            const result = await callRpc<{ organization_id: string; user_id: string; created_account: boolean }>('operator_create_organization', {
                p_name: name,
                p_country_code: country,
                p_admin_email: person.email,
                p_admin_name: person.fullName,
                p_temporary_password: person.access === 'temporary' ? person.password : null,
            });
            const outcome = await finishAccess(person, result, translate);
            await queryClient.invalidateQueries({ queryKey: ['console'] });
            notify('console.organization_form.created', { type: 'success', messageArgs: { name: name.trim() } });
            setDone({ organizationId: result.organization_id, outcome });
        } catch (caught) {
            setError(translate(errorKey(caught), { _: (caught as Error)?.message }));
        } finally {
            setBusy(false);
        }
    };

    if (done)
        return (
            <Dialog open maxWidth="sm" fullWidth onClose={() => onCreated(done.organizationId)}>
                <DialogTitle>{translate('console.person.result_title')}</DialogTitle>
                <DialogContent>
                    <AccessOutcome outcome={done.outcome} />
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button variant="contained" onClick={() => onCreated(done.organizationId)}>
                        {translate('console.person.done')}
                    </Button>
                </DialogActions>
            </Dialog>
        );

    return (
        <Dialog open maxWidth="sm" fullWidth onClose={busy ? undefined : onClose} PaperProps={{ component: 'form', onSubmit: submit, noValidate: true }}>
            <DialogTitle>{translate('console.organization_form.create_title')}</DialogTitle>
            <DialogContent>
                <Stack gap={2} sx={{ pt: 0.5 }}>
                    <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5}>
                        <TextField label={translate('console.organization_form.name')} value={name} onChange={(event) => setName(event.target.value)} required autoFocus />
                        <CountryField value={country} onChange={setCountry} />
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                        {translate('console.organization_form.catalogue_hint')}
                    </Typography>
                    <Stack gap={0.5} sx={{ mt: 1 }}>
                        <Typography variant="subtitle1">{translate('console.organization_form.first_admin')}</Typography>
                        <Typography variant="body2" color="text.secondary">
                            {translate('console.organization_form.first_admin_hint')}
                        </Typography>
                    </Stack>
                    <PersonFields person={person} onChange={setPerson} />
                    {error && <Alert severity="error">{error}</Alert>}
                </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button color="inherit" onClick={onClose} disabled={busy}>
                    {translate('ra.action.cancel')}
                </Button>
                <Button type="submit" variant="contained" disabled={busy || !name.trim() || !validEmail(person.email)}>
                    {busy ? <CircularProgress size={22} color="inherit" /> : translate('console.organization_form.create')}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export const EditOrganizationDialog = ({ organization, onClose }: { organization: OrganizationRow; onClose: () => void }) => {
    const translate = useTranslate();
    const notify = useNotify();
    const queryClient = useQueryClient();
    const [name, setName] = useState(organization.name);
    const [country, setCountry] = useState(organization.country_code);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setBusy(true);
        setError(null);
        try {
            await callRpc('operator_update_organization', { p_organization_id: organization.id, p_name: name, p_country_code: country });
            await queryClient.invalidateQueries({ queryKey: ['console'] });
            notify('console.organization_form.saved', { type: 'success' });
            onClose();
        } catch (caught) {
            setError(translate(errorKey(caught), { _: (caught as Error)?.message }));
        } finally {
            setBusy(false);
        }
    };

    return (
        <Dialog open maxWidth="sm" fullWidth onClose={busy ? undefined : onClose} PaperProps={{ component: 'form', onSubmit: submit, noValidate: true }}>
            <DialogTitle>{translate('console.organization_form.edit_title')}</DialogTitle>
            <DialogContent>
                <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5} sx={{ pt: 0.5 }}>
                    <TextField label={translate('console.organization_form.name')} value={name} onChange={(event) => setName(event.target.value)} required autoFocus />
                    <CountryField value={country} onChange={setCountry} />
                </Stack>
                {error && (
                    <Alert severity="error" sx={{ mt: 2 }}>
                        {error}
                    </Alert>
                )}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button color="inherit" onClick={onClose} disabled={busy}>
                    {translate('ra.action.cancel')}
                </Button>
                <Button type="submit" variant="contained" disabled={busy || !name.trim()}>
                    {busy ? <CircularProgress size={22} color="inherit" /> : translate('console.organization_form.save')}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

/** A user added to an organization by an operator (a second admin, for instance). */
export const AddMemberDialog = ({ organization, onClose }: { organization: OrganizationRow; onClose: () => void }) => {
    const translate = useTranslate();
    const notify = useNotify();
    const queryClient = useQueryClient();
    const [person, setPerson] = usePerson('admin');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [outcome, setOutcome] = useState<AccessResult | null>(null);

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        if (busy) return;
        setBusy(true);
        setError(null);
        try {
            const result = await callRpc<{ user_id: string; created_account: boolean }>('operator_add_member', {
                p_organization_id: organization.id,
                p_email: person.email,
                p_full_name: person.fullName,
                p_role: person.role,
                p_temporary_password: person.access === 'temporary' ? person.password : null,
            });
            const done = await finishAccess(person, result, translate);
            await queryClient.invalidateQueries({ queryKey: ['console'] });
            notify('console.person.added', { type: 'success', messageArgs: { email: done.email, name: organization.name } });
            setOutcome(done);
        } catch (caught) {
            setError(translate(errorKey(caught), { _: (caught as Error)?.message }));
        } finally {
            setBusy(false);
        }
    };

    if (outcome)
        return (
            <Dialog open maxWidth="sm" fullWidth onClose={onClose}>
                <DialogTitle>{translate('console.person.result_title')}</DialogTitle>
                <DialogContent>
                    <AccessOutcome outcome={outcome} />
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button variant="contained" onClick={onClose}>
                        {translate('console.person.done')}
                    </Button>
                </DialogActions>
            </Dialog>
        );

    return (
        <Dialog open maxWidth="sm" fullWidth onClose={busy ? undefined : onClose} PaperProps={{ component: 'form', onSubmit: submit, noValidate: true }}>
            <DialogTitle>{translate('console.person.add_title', { name: organization.name })}</DialogTitle>
            <DialogContent>
                <Stack gap={2} sx={{ pt: 0.5 }}>
                    <PersonFields person={person} onChange={setPerson} withRole />
                    {error && <Alert severity="error">{error}</Alert>}
                </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button color="inherit" onClick={onClose} disabled={busy}>
                    {translate('ra.action.cancel')}
                </Button>
                <Button type="submit" variant="contained" disabled={busy || !validEmail(person.email)}>
                    {busy ? <CircularProgress size={22} color="inherit" /> : translate('console.person.add')}
                </Button>
            </DialogActions>
        </Dialog>
    );
};
