import { HttpError, type DataProvider, type Identifier } from 'react-admin';
import type { PostgrestError } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

// One generic provider over Supabase: every resource is the table of the same
// name, filtered by RLS on the server.

type Row = Record<string, unknown>;
type FilterQuery = ReturnType<ReturnType<typeof supabase.from>['select']>;

/** Columns searched by a list's quick search (the `q` filter). */
const SEARCH_COLUMNS: Record<string, string[]> = {
    producers: ['display_name', 'legal_name', 'email', 'reference', 'business_number', 'city', 'region', 'contact_name'],
    farms: ['name', 'city'],
    documents: ['title', 'description', 'file_name'],
    partners: ['name', 'legal_name', 'reference', 'city', 'email', 'contact_name'],
    projects: ['name', 'code', 'description'],
};

/** Related rows embedded by PostgREST, e.g. a member's name next to the membership. */
const SELECTS: Record<string, string> = {
    memberships: '*, profile:profiles(full_name, email), partner:partners(id, name)',
    producer_assignments: '*, profile:profiles(full_name, email)',
    calendar_events: '*, members:calendar_event_members(user_id), producer:producers(display_name), farm:farms(name)',
    // Projects show their partners' logos and their producers' pictures (bubbles).
    projects:
        '*, partners:project_partners(id, partner_id, partner:partners(id, name, logo_path, organization_id)), ' +
        'producers:project_producers(id, status, producer_id, producer:producers(id, display_name, avatar_path, organization_id))',
    partners: '*, projects:project_partners(project_id)',
    project_partners:
        '*, partner:partners(id, name, logo_path, organization_id, partner_types, city, status), ' +
        'project:projects(id, name, code, status, start_date, end_date)',
    project_producers:
        '*, producer:producers(id, display_name, avatar_path, organization_id, city, region, status), ' +
        'project:projects(id, name, code, status, start_date, end_date, reference_year, adoption_incentive, performance_incentive)',
    farm_practices:
        '*, practice:practices(id, code, name, color, description, active, scope), project:projects(id, name, code, start_date, end_date), ' +
        'farm:farms(id, name), years:farm_practice_years(*)',
    farm_practice_notes: '*, author:profiles(full_name, email)',
};
// Typed as '*': supabase-js parses select strings at the type level and cannot
// parse one chosen at runtime; the rows are untyped here either way.
const selectFor = (resource: string) => (SELECTS[resource] ?? '*') as '*';

/** Embedded objects are read-only: never sent back on save. */
const EMBEDDED_FIELDS = [
    'profile', 'members', 'producer', 'farm', 'partners', 'producers', 'projects', 'partner', 'project', 'practice', 'years', 'author',
];

export const DOCUMENTS_BUCKET = 'private';

/**
 * Filter keys may carry an operator: `created_at@gte`, `region@ilike`,
 * `production_types@ov`, `joined_on@is` = 'null' (react-admin drops a null
 * filter value, so "not set" is spelled out).
 */
const OPERATORS = new Set(['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'ilike', 'ov', 'is']);

/**
 * Filters on what a row is linked to, by the table that links them (the key
 * is that table's column): projects filtered by `partner_id` are the projects
 * those partners take part in; producers filtered by `production_types` have
 * a farm with one of them. Each goes through an inner embed of its own
 * (`linked_partner_id`), so the lists the page shows stay whole; it is
 * dropped from the rows afterwards.
 */
const LINKED_FILTERS: Record<string, Record<string, { table: string; operator?: 'in' | 'ov' }>> = {
    projects: { partner_id: { table: 'project_partners' }, producer_id: { table: 'project_producers' } },
    producers: { project_id: { table: 'project_producers' }, production_types: { table: 'farms', operator: 'ov' } },
    partners: { project_id: { table: 'project_partners' } },
};
const LINKED_PREFIX = 'linked_';

/** Filters that are not a column. */
const DERIVED_FILTERS: Record<string, Record<string, (query: FilterQuery, value: unknown) => FilterQuery>> = {
    projects: {
        // Running at some point in a year: started by its end, not ended before
        // its start. An open start or end counts; a project without dates does not.
        active_in: (query, value) => {
            const year = Number(value);
            if (!Number.isInteger(year) || year < 1900 || year > 2200) return query;
            return query
                .or(`start_date.lte.${year}-12-31,and(start_date.is.null,end_date.not.is.null)`)
                .or(`end_date.gte.${year}-01-01,and(end_date.is.null,start_date.not.is.null)`);
        },
    },
    partners: {
        // In no project: their `projects` embed (SELECTS) is empty, an anti-join.
        without_project: (query, value) => (value ? query.is('projects', null) : query),
    },
};

/** Filled by the database (defaults, generated columns, triggers); never sent. */
const SERVER_FIELDS = [
    'id', 'display_name', 'file_kind', 'version_number', 'estimated_total_t', 'created_by', 'created_at', 'updated_at',
    ...EMBEDDED_FIELDS,
];
/** Set once, when the row is created: its organization and its parents. */
const FIXED_FIELDS = ['organization_id', 'producer_id', 'farm_id'];

/** Postgres and PostgREST codes → i18n keys the notification can translate. */
const ERROR_MESSAGES: Record<string, string> = {
    '42501': 'app.errors.not_allowed',
    PGRST116: 'app.errors.not_found_or_not_allowed',
    '23505': 'app.errors.duplicate',
    '23503': 'app.errors.invalid_value',
    '23514': 'app.errors.invalid_value',
    '23502': 'app.errors.invalid_value',
    '22P02': 'app.errors.invalid_value',
    '22023': 'app.errors.invalid_value',
};

/** Database messages that deserve their own sentence. */
const MESSAGE_KEYS: [RegExp, string][] = [
    [/at least one active admin/, 'app.members.last_admin'],
    [/memberships_partner_id_fkey/, 'app.partners.has_users'],
    [/current version cannot be deleted/, 'app.versions.cannot_delete_current'],
    [/nothing recorded for this farm/, 'app.estimate.nothing_recorded'],
    [/at least one partner/, 'app.projects.need_partner'],
    [/at least one producer/, 'app.projects.need_producer'],
    [/project_partners_partner_id_fkey/, 'app.partners.in_projects'],
    [/farm_practices_practice_id_fkey/, 'app.practices.in_use'],
    [/not offered by the organization/, 'app.farm_practices.not_offered'],
    [/farm_practices_farm_id_practice_id_project_id_key/, 'app.farm_practices.already_planned'],
    [/farm_practices_project_id_producer_id_fkey/, 'app.farm_practices.not_enrolled'],
    [/farm_carbon_assessments_farm_id_kind_year_key/, 'app.program.duplicate_assessment'],
];

/** Turns a Supabase error into an HttpError whose message is an i18n key when one fits. */
export function raise(error: PostgrestError, status: number): never {
    const specific = MESSAGE_KEYS.find(([pattern]) => pattern.test(error.message))?.[1];
    throw new HttpError(specific ?? ERROR_MESSAGES[error.code] ?? error.message, status, {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
    });
}

/** Drops server-owned fields; an emptied form field is saved as null, not ''. */
const toColumns = (data: Row, omitted: string[]): Row =>
    Object.fromEntries(
        Object.entries(data)
            .filter(([key, value]) => !omitted.includes(key) && value !== undefined)
            .map(([key, value]) => [key, value === '' ? null : value]),
    );

/** Only what the user changed is sent, so the history records real changes. */
const changedFields = (next: Row, previous: Row): Row =>
    Object.fromEntries(
        Object.entries(next).filter(
            ([key, value]) => JSON.stringify(value ?? null) !== JSON.stringify(previous[key] ?? null),
        ),
    );

const applyFilter = <Query extends FilterQuery>(query: Query, resource: string, filter: Row = {}): Query => {
    let filtered = query;
    for (const [key, value] of Object.entries(filter)) {
        if (value === undefined || value === '') continue;

        if (key === 'q') {
            // Characters that would break PostgREST's or=() syntax are removed.
            const term = String(value).replace(/[,()*%\\:"]/g, ' ').trim();
            const columns = SEARCH_COLUMNS[resource] ?? [];
            if (term && columns.length > 0) {
                filtered = filtered.or(columns.map((column) => `${column}.ilike.*${term}*`).join(','));
            }
            continue;
        }

        const derived = DERIVED_FILTERS[resource]?.[key];
        if (derived) {
            filtered = derived(filtered, value) as Query;
            continue;
        }

        const [column, operator = 'eq'] = key.split('@');
        if (!OPERATORS.has(operator)) continue;

        if (value === null) filtered = filtered.is(column, null);
        else if (operator === 'is') {
            if (value === 'null') filtered = filtered.is(column, null);
        } else if (operator === 'ov') {
            // An array column sharing at least one value: `production_types@ov`.
            const values = Array.isArray(value) ? value : [value];
            if (values.length > 0) filtered = filtered.overlaps(column, values);
        } else if (Array.isArray(value)) {
            if (value.length > 0) filtered = filtered.in(column, value);
        } else if (operator === 'ilike') {
            filtered = filtered.ilike(column, `%${String(value).replace(/[%_\\]/g, '\\$&')}%`);
        } else {
            filtered = filtered.filter(column, operator, value);
        }
    }
    return filtered;
};

const idList = (value: unknown): string[] =>
    (Array.isArray(value) ? value : [value]).filter((item) => item !== undefined && item !== null && item !== '').map(String);

/** A list's rows, counted and filtered; linked filters become inner embeds. */
const listQuery = (resource: string, filter: Row = {}) => {
    const linked = LINKED_FILTERS[resource] ?? {};
    const matches = Object.keys(linked)
        .map((key) => [key, idList(filter[key])] as const)
        .filter(([, ids]) => ids.length > 0);
    const select = [selectFor(resource), ...matches.map(([key]) => `${LINKED_PREFIX}${key}:${linked[key].table}!inner(${key})`)].join(', ');
    let query = supabase.from(resource).select(select as '*', { count: 'exact' });
    for (const [key, values] of matches) {
        const column = `${LINKED_PREFIX}${key}.${key}`;
        query = linked[key].operator === 'ov' ? query.overlaps(column, values) : query.in(column, values);
    }
    const rest = Object.fromEntries(Object.entries(filter).filter(([key]) => !(key in linked)));
    return applyFilter(query, resource, rest);
};

/** Drops the embeds that only served a linked filter. */
const listRows = (resource: string, rows: unknown[] | null): Row[] => {
    const data = (rows ?? []) as Row[];
    if (!LINKED_FILTERS[resource]) return data;
    return data.map((row) => Object.fromEntries(Object.entries(row).filter(([key]) => !key.startsWith(LINKED_PREFIX))));
};

/** Removes files from Storage after their rows are gone; a leftover file is harmless, so failures only log. */
const removeFiles = async (paths: (string | null | undefined)[]) => {
    const existing = paths.filter((path): path is string => Boolean(path));
    if (existing.length === 0) return;
    const { error } = await supabase.storage.from(DOCUMENTS_BUCKET).remove(existing);
    if (error) console.warn('Storage cleanup failed', error);
};

const filesOf = (rows: Row[]) => rows.flatMap((row) => [row.file_path as string, row.thumbnail_path as string | null]);

/**
 * Every file a document owns: each of its versions (the current one included,
 * versions are rows of document_versions) and their thumbnails.
 */
const documentFiles = async (documentIds: unknown[]) => {
    const { data } = await supabase.from('document_versions').select('file_path, thumbnail_path').in('document_id', documentIds);
    return filesOf(data ?? []);
};

/** A producer's documents and versions are deleted with it (cascade); their files and picture must go too. */
const producerFiles = async (producerIds: unknown[]) => {
    const [{ data: versions }, { data: producers }] = await Promise.all([
        supabase.from('document_versions').select('file_path, thumbnail_path').in('producer_id', producerIds),
        supabase.from('producers').select('avatar_path').in('id', producerIds),
    ]);
    return [...filesOf(versions ?? []), ...(producers ?? []).map((row) => row.avatar_path as string | null)];
};

const partnerFiles = async (partnerIds: unknown[]) => {
    const { data } = await supabase.from('partners').select('logo_path').in('id', partnerIds);
    return (data ?? []).map((row) => row.logo_path as string | null);
};

const filesToRemove = (resource: string, ids: unknown[]) => {
    if (resource === 'producers') return producerFiles(ids);
    if (resource === 'documents') return documentFiles(ids);
    if (resource === 'partners') return partnerFiles(ids);
    return Promise.resolve([]);
};

export const removeStoredFiles = (paths: (string | null | undefined)[]) => removeFiles(paths);

export const dataProvider: DataProvider = {
    async getList(resource, params) {
        const { page, perPage } = params.pagination ?? { page: 1, perPage: 25 };
        const { field, order } = params.sort ?? { field: 'id', order: 'ASC' };
        const { data, error, count, status } = await listQuery(resource, params.filter)
            .order(field, { ascending: order === 'ASC' })
            .range((page - 1) * perPage, page * perPage - 1);
        if (error) raise(error, status);
        return { data: listRows(resource, data) as never[], total: count ?? 0 };
    },

    async getOne(resource, params) {
        const { data, error, status } = await supabase
            .from(resource)
            .select(selectFor(resource))
            .eq('id', params.id)
            .single();
        if (error) raise(error, status);
        return { data };
    },

    async getMany(resource, params) {
        const { data, error, status } = await supabase.from(resource).select(selectFor(resource)).in('id', params.ids);
        if (error) raise(error, status);
        return { data: data ?? [] };
    },

    async getManyReference(resource, params) {
        const { page, perPage } = params.pagination;
        const { field, order } = params.sort;
        const { data, error, count, status } = await listQuery(resource, params.filter)
            .eq(params.target, params.id)
            .order(field, { ascending: order === 'ASC' })
            .range((page - 1) * perPage, page * perPage - 1);
        if (error) raise(error, status);
        return { data: listRows(resource, data) as never[], total: count ?? 0 };
    },

    async create(resource, params) {
        if (resource === 'projects') return { data: await createProject(params.data) };
        const { data, error, status } = await supabase
            .from(resource)
            .insert(toColumns(params.data, SERVER_FIELDS))
            .select(selectFor(resource))
            .single();
        if (error) raise(error, status);
        return { data };
    },

    async update(resource, params) {
        const changes = changedFields(
            toColumns(params.data, [...SERVER_FIELDS, ...FIXED_FIELDS]),
            params.previousData ?? {},
        );
        if (Object.keys(changes).length === 0) return { data: params.previousData };

        const { data, error, status } = await supabase
            .from(resource)
            .update(changes)
            .eq('id', params.id)
            .select(selectFor(resource))
            .single();
        if (error) raise(error, status);
        return { data };
    },

    async updateMany(resource, params) {
        const { data, error, status } = await supabase
            .from(resource)
            .update(toColumns(params.data, [...SERVER_FIELDS, ...FIXED_FIELDS]))
            .in('id', params.ids)
            .select('id');
        if (error) raise(error, status);
        return { data: (data ?? []).map((row) => row.id) };
    },

    // Rows first (RLS decides), then their files.
    async delete(resource, params) {
        const files = await filesToRemove(resource, [params.id]);
        const { data, error, status } = await supabase
            .from(resource)
            .delete()
            .eq('id', params.id)
            .select(selectFor(resource))
            .single();
        if (error) raise(error, status);
        await removeFiles(files);
        return { data };
    },

    async deleteMany(resource, params) {
        const files = await filesToRemove(resource, params.ids);
        const { data, error, status } = await supabase.from(resource).delete().in('id', params.ids).select('id');
        if (error) raise(error, status);
        const rows = (data ?? []) as unknown as Row[];
        await removeFiles(files);
        return { data: rows.map((row) => row.id as Identifier) };
    },
};

/**
 * A project is created with its partners and producers in one call
 * (public.create_project): the database refuses a project without both.
 */
const createProject = async (values: Row) => {
    const { partner_list: partners = [], producer_list: producers = [], ...project } = values as Row & {
        partner_list?: { partner_id: string; roles?: string[] }[];
        producer_list?: { producer_id: string; enrolled_on?: string | null }[];
    };
    const { data: id, error, status } = await supabase.rpc('create_project', {
        p_project: toColumns(project, SERVER_FIELDS),
        p_partners: partners,
        p_producers: producers,
    });
    if (error) raise(error, status);
    const created = await supabase.from('projects').select(selectFor('projects')).eq('id', id).single();
    if (created.error) raise(created.error, created.status);
    return created.data;
};

/** Calls a database function, with the same error handling as the provider. */
export async function callRpc<T>(name: string, args: Row = {}): Promise<T> {
    const { data, error, status } = await supabase.rpc(name, args);
    if (error) raise(error, status);
    return data as T;
}
