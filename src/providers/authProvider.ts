import type { AuthProvider } from 'react-admin';
import { supabase } from '../lib/supabase';
import { canWriteProducers, clearAccess, currentMembership, loadAccess } from './access';

const READ_ACTIONS = new Set(['list', 'show', 'read', 'export']);

export const authProvider: AuthProvider = {
    async login({ email, password }: { email: string; password: string }) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
            throw new Error(error.code === 'invalid_credentials' ? 'app.auth.invalid_credentials' : error.message);
        }

        const access = await loadAccess(true);
        if (access.memberships.length === 0) {
            clearAccess();
            await supabase.auth.signOut();
            throw new Error('app.auth.no_membership');
        }
    },

    async logout() {
        clearAccess();
        await supabase.auth.signOut();
    },

    async checkAuth() {
        const { data } = await supabase.auth.getSession();
        if (!data.session) {
            return Promise.reject({ message: false });
        }
    },

    // 401 means the session is gone. A 403 is a refused action (RLS): the
    // user stays signed in and sees the error.
    async checkError(error) {
        if (error?.status === 401) {
            clearAccess();
            return Promise.reject();
        }
    },

    async getIdentity() {
        const access = await loadAccess();
        const membership = currentMembership(access);
        return {
            id: access.user_id,
            fullName: access.profile?.full_name || access.profile?.email || '',
            organizationId: membership?.organization_id,
            organizationName: membership?.organization_name,
            role: membership?.role,
            mustChangePassword: access.profile?.must_change_password ?? false,
        };
    },

    async getPermissions() {
        const access = await loadAccess();
        return currentMembership(access)?.permissions ?? [];
    },

    // Hides buttons and guards routes; the database enforces the same rules.
    async canAccess({ resource, action }) {
        const access = await loadAccess();
        const permissions = currentMembership(access)?.permissions ?? [];

        if (resource === 'memberships') return permissions.includes('members.manage');
        if (READ_ACTIONS.has(action)) return true;

        if (resource === 'producers') {
            if (action === 'create') return permissions.includes('producers.create');
            if (action === 'delete') return permissions.includes('producers.delete');
            return canWriteProducers(permissions);
        }
        if (resource === 'emission_estimates') {
            return action === 'create' && canWriteProducers(permissions);
        }
        if (
            [
                'producer_contacts', 'farms', 'livestock_inventories', 'farm_inputs', 'documents', 'document_versions',
                'farm_practices', 'farm_practice_years', 'farm_practice_notes', 'farm_carbon_assessments',
            ].includes(resource)
        ) {
            return canWriteProducers(permissions);
        }
        if (resource === 'partners') return permissions.includes('partners.manage');
        if (['projects', 'project_partners', 'project_farms'].includes(resource)) return permissions.includes('projects.manage');
        // Handing a farm over takes both producers; the database checks it, this only shows the buttons.
        if (resource === 'farm_transfers') return canWriteProducers(permissions);
        // The practice catalogue: admins (settings.manage).
        if (resource === 'practices') return permissions.includes('settings.manage');
        // Who may change a given event is decided by the database (creator,
        // participants, or calendar.manage); this only hides the buttons.
        if (resource === 'calendar_events') return permissions.includes('calendar.write');
        if (resource === 'notifications') return true; // one's own only (RLS)
        return false;
    },
};
