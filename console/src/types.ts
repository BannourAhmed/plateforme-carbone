// What the console's functions answer (migration 20261126180000_operator_console).

export type Role = 'admin' | 'manager' | 'advisor' | 'viewer' | 'partner';
export const TEAM_ROLES = ['admin', 'manager', 'advisor', 'viewer'] as const;

export type OrganizationRow = {
    id: string;
    name: string;
    country_code: string;
    created_at: string;
    members: number;
    disabled: number;
    without_mfa: number;
    admins: string[];
    last_sign_in_at: string | null;
};

/** One account (private.account_summary). */
export type AccountSummary = {
    user_id: string;
    email: string;
    full_name: string | null;
    created_at: string;
    last_sign_in_at: string | null;
    has_password: boolean;
    temporary_password: boolean;
    mfa_enabled: boolean;
    mfa_enabled_at: string | null;
    mfa_pending: boolean;
    live_sessions: number;
    is_operator: boolean;
};

/** A line of operator_accounts: an account in one organization (or in none). */
export type AccountLine = AccountSummary & {
    membership_id: string | null;
    organization_id: string | null;
    organization_name: string | null;
    role: Role | null;
    status: 'active' | 'disabled' | null;
    partner_name: string | null;
};

export type LogEntry = {
    id: number;
    created_at: string;
    actor_id: string | null;
    actor_email: string | null;
    action: LogAction;
    organization_id: string | null;
    organization_name: string | null;
    user_id: string | null;
    user_email: string | null;
    details: Record<string, unknown>;
};

export type LogAction =
    | 'organization.created'
    | 'organization.updated'
    | 'member.added'
    | 'member.updated'
    | 'mfa.reset'
    | 'sessions.ended'
    | 'password.temporary'
    | 'password.email';

export type AccountDetail = AccountSummary & {
    email_confirmed_at: string | null;
    banned_until: string | null;
    memberships: {
        membership_id: string;
        organization_id: string;
        organization_name: string;
        role: Role;
        status: 'active' | 'disabled';
        partner_name: string | null;
        created_at: string;
    }[];
    factors: { id: string; friendly_name: string | null; factor_type: string; status: string; created_at: string; last_challenged_at: string | null }[];
    sessions: { id: string; created_at: string; refreshed_at: string | null; aal: string | null; user_agent: string | null; ip: string | null; expired: boolean }[];
    log: LogEntry[];
};

export type Operator = { user_id: string; email: string; full_name: string | null };
