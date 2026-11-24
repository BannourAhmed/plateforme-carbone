import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Box, Button, Chip, CircularProgress, Stack, Typography, type SxProps, type Theme } from '@mui/material';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import { useDataProvider, useNotify, useTranslate, type Identifier } from 'react-admin';
import { ToggleChip } from '../common/FilterBar';
import { PARTNER_TYPE_EMOJI, PARTNER_TYPES, type PartnerType } from '../domain';

// What a partner does in a project (project_partners.roles): any of the
// partner types, several at once, or none at all ("no specific role").

/** Roles in the usual order, once each, known codes only. */
export const rolesInOrder = (roles: readonly string[] | null | undefined): PartnerType[] =>
    PARTNER_TYPES.filter((type) => roles?.includes(type) ?? false);

/** A project_partners row's roles. A row read before migration 20261124214500 has a single `role`. */
export const rolesOf = (row: { roles?: readonly string[] | null; role?: string | null } | null | undefined): PartnerType[] =>
    rolesInOrder(row?.roles ?? (row?.role ? [row.role] : []));

const useRoleLabel = () => {
    const translate = useTranslate();
    return (type: PartnerType) => `${PARTNER_TYPE_EMOJI[type]} ${translate(`app.partner_type.${type}`)}`;
};

type PickerProps = {
    value: PartnerType[];
    onChange: (roles: PartnerType[]) => void;
    /** Shown after the title, e.g. whether the change is saved. */
    status?: ReactNode;
    sx?: SxProps<Theme>;
};

/** Every role as a chip to tick, several at once; all of them, or none, in one click. */
export const RolePicker = ({ value, onChange, status, sx }: PickerProps) => {
    const translate = useTranslate();
    const label = useRoleLabel();
    const picked = new Set(value);
    const toggle = (type: PartnerType) => onChange(PARTNER_TYPES.filter((item) => (item === type ? !picked.has(item) : picked.has(item))));

    return (
        <Box role="group" aria-label={translate('app.projects.roles')} sx={sx}>
            <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 0.75 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
                    {translate('app.projects.roles')}
                    {value.length === 0 && <Box component="span" sx={{ fontWeight: 400 }}>{` · ${translate('app.projects.no_role')}`}</Box>}
                </Typography>
                <Box aria-live="polite" sx={{ display: 'inline-flex', alignItems: 'center' }}>
                    {status}
                </Box>
                <Box sx={{ flex: 1 }} />
                <Button size="small" onClick={() => onChange([...PARTNER_TYPES])} disabled={value.length === PARTNER_TYPES.length} sx={{ minWidth: 0, py: 0 }}>
                    {translate('app.projects.roles_all')}
                </Button>
                <Button size="small" onClick={() => onChange([])} disabled={value.length === 0} sx={{ minWidth: 0, py: 0 }}>
                    {translate('app.projects.roles_none')}
                </Button>
            </Stack>
            <Stack direction="row" flexWrap="wrap" gap={0.75}>
                {PARTNER_TYPES.map((type) => (
                    <ToggleChip key={type} label={label(type)} dot={false} on={picked.has(type)} onClick={() => toggle(type)} />
                ))}
            </Stack>
        </Box>
    );
};

type PartnerLink = { id: Identifier; roles?: readonly string[] | null; role?: string | null };

/**
 * The roles of a partner already in the project, saved as they are ticked.
 * Quick clicks are folded together: one request at a time, the last state wins.
 */
export const SavedRolePicker = ({ row, sx }: { row: PartnerLink; sx?: SxProps<Theme> }) => {
    const translate = useTranslate();
    const dataProvider = useDataProvider();
    const notify = useNotify();
    const storedKey = rolesOf(row).join(',');
    const [roles, setRoles] = useState(() => rolesOf(row));
    const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle');
    // What the database holds, as far as this page knows; the provider only sends what differs from it.
    const saved = useRef(roles);
    const queued = useRef<PartnerType[] | null>(null);
    const busy = useRef(false);

    // The row was read again (another tab, a refresh): follow it, unless a change is on its way.
    useEffect(() => {
        if (busy.current) return;
        const stored = rolesInOrder(storedKey ? storedKey.split(',') : []);
        saved.current = stored;
        setRoles(stored);
    }, [storedKey]);

    useEffect(() => {
        if (state !== 'saved') return;
        const timer = window.setTimeout(() => setState('idle'), 2000);
        return () => window.clearTimeout(timer);
    }, [state]);

    const flush = async () => {
        if (busy.current) return;
        busy.current = true;
        setState('saving');
        try {
            while (queued.current) {
                const next = queued.current;
                queued.current = null;
                await dataProvider.update('project_partners', { id: row.id, data: { roles: next }, previousData: { ...row, roles: saved.current } });
                saved.current = next;
            }
            setState('saved');
        } catch (error) {
            queued.current = null;
            setRoles(saved.current);
            setState('idle');
            notify(error instanceof Error ? error.message : 'ra.notification.http_error', { type: 'error' });
        } finally {
            busy.current = false;
        }
    };

    return (
        <RolePicker
            value={roles}
            onChange={(next) => {
                setRoles(next);
                queued.current = next;
                void flush();
            }}
            status={
                state === 'saving' ? (
                    <CircularProgress size={12} aria-label={translate('app.projects.roles_saving')} />
                ) : state === 'saved' ? (
                    <Typography variant="caption" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25, color: 'success.main', fontWeight: 600 }}>
                        <CheckRoundedIcon sx={{ fontSize: 14 }} />
                        {translate('app.projects.roles_saved')}
                    </Typography>
                ) : null
            }
            sx={sx}
        />
    );
};

/** The roles, read-only. */
export const RoleChips = ({ roles }: { roles: PartnerType[] }) => {
    const translate = useTranslate();
    const label = useRoleLabel();
    if (roles.length === 0) {
        return (
            <Typography variant="body2" color="text.secondary">
                {translate('app.projects.no_role')}
            </Typography>
        );
    }
    return (
        <Stack direction="row" flexWrap="wrap" gap={0.5}>
            {roles.map((type) => (
                <Chip key={type} size="small" variant="outlined" label={label(type)} />
            ))}
        </Stack>
    );
};
