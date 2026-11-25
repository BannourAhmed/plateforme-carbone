// Codes shared with the database CHECK constraints and seed rows. Their labels
// live in the i18n files under app.<group>.<code>.

export const PRODUCER_STATUSES = ['prospect', 'onboarding', 'active', 'paused', 'former'] as const;
export type ProducerStatus = (typeof PRODUCER_STATUSES)[number];

/**
 * Categorical slots 1–5 in fixed order, validated for colour-vision safety on a
 * white surface. Three sit below 3:1 contrast, so a status is never shown by
 * colour alone: its name always sits next to the swatch.
 */
export const STATUS_COLORS: Record<ProducerStatus, string> = {
    prospect: '#2a78d6',
    onboarding: '#eb6834',
    active: '#1baf7a',
    paused: '#eda100',
    former: '#e87ba4',
};

export const PRODUCER_KINDS = ['individual', 'company'] as const;
export type ProducerKind = (typeof PRODUCER_KINDS)[number];

/** What a producer's contact person is to the farm (producer_contacts.role). Only an owner holds a share. */
export const CONTACT_ROLES = ['owner', 'successor', 'manager', 'employee', 'family', 'accountant', 'agronomist', 'other'] as const;
export type ContactRole = (typeof CONTACT_ROLES)[number];

export const PRODUCTION_TYPES = [
    'dairy', 'beef', 'swine', 'poultry', 'sheep_goats', 'crops', 'horticulture', 'mixed', 'other',
] as const;

export const LIVESTOCK_CATEGORIES = [
    'dairy_cattle', 'other_cattle', 'buffalo', 'sheep', 'goats', 'swine', 'breeding_swine',
    'horses', 'mules_asses', 'camels', 'deer', 'alpacas', 'poultry', 'laying_hens',
] as const;
export type LivestockCategory = (typeof LIVESTOCK_CATEGORIES)[number];

export const CATEGORY_EMOJI: Record<LivestockCategory, string> = {
    dairy_cattle: '🐄',
    other_cattle: '🐂',
    buffalo: '🐃',
    sheep: '🐑',
    goats: '🐐',
    swine: '🐖',
    breeding_swine: '🐷',
    horses: '🐎',
    mules_asses: '🫏',
    camels: '🐪',
    deer: '🦌',
    alpacas: '🦙',
    poultry: '🐓',
    laying_hens: '🥚',
};

export const PRODUCTION_EMOJI: Record<(typeof PRODUCTION_TYPES)[number], string> = {
    dairy: '🥛',
    beef: '🐂',
    swine: '🐖',
    poultry: '🐓',
    sheep_goats: '🐑',
    crops: '🌾',
    horticulture: '🥕',
    mixed: '🔄',
    other: '🌱',
};

/** How manure is handled (IPCC 2006, vol. 4, table 10.18); drives CH4 and N2O from manure. */
export const MANURE_SYSTEMS = [
    'pasture', 'daily_spread', 'solid_storage', 'dry_lot', 'liquid_slurry', 'liquid_slurry_crust',
    'anaerobic_lagoon', 'pit_storage', 'anaerobic_digester', 'deep_bedding', 'deep_bedding_mixed',
    'composting_static', 'composting_windrow', 'poultry_litter', 'poultry_no_litter',
] as const;
export type ManureSystem = (typeof MANURE_SYSTEMS)[number];

/** A sensible starting point when a category is picked; the user can change it. */
export const DEFAULT_MANURE_SYSTEM: Record<LivestockCategory, ManureSystem> = {
    dairy_cattle: 'liquid_slurry',
    other_cattle: 'pasture',
    buffalo: 'solid_storage',
    sheep: 'pasture',
    goats: 'pasture',
    swine: 'liquid_slurry',
    breeding_swine: 'liquid_slurry',
    horses: 'pasture',
    mules_asses: 'pasture',
    camels: 'pasture',
    deer: 'pasture',
    alpacas: 'pasture',
    poultry: 'poultry_litter',
    laying_hens: 'poultry_no_litter',
};

/** Yearly farm inputs (public.farm_inputs) and their units. */
export const FARM_INPUT_FIELDS = [
    { source: 'synthetic_n_kg', unit: 'kg N' },
    { source: 'organic_n_kg', unit: 'kg N' },
    { source: 'urea_t', unit: 't' },
    { source: 'limestone_t', unit: 't' },
    { source: 'dolomite_t', unit: 't' },
    { source: 'diesel_l', unit: 'L' },
    { source: 'gasoline_l', unit: 'L' },
    { source: 'propane_l', unit: 'L' },
] as const;

export const DOCUMENT_CATEGORIES = [
    'ghg_report', 'decarbonization_plan', 'proof', 'contract', 'invoice', 'certificate', 'lab_analysis',
    'fertilization_plan', 'report', 'photo', 'other',
] as const;

/** Derived by the database from the stored file's type (documents.file_kind). */
export const FILE_KINDS = ['image', 'pdf', 'spreadsheet', 'other'] as const;
export type FileKind = (typeof FILE_KINDS)[number];

export const ROLES = ['admin', 'manager', 'advisor', 'viewer', 'partner'] as const;
export const MEMBERSHIP_STATUSES = ['active', 'disabled'] as const;

/** Must match the file size limit of the "private" bucket in Supabase (20 MB). */
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

export const GWP_SETS = ['AR6', 'AR5'] as const;

/** react-admin choices whose names are i18n keys (inputs translate them). */
export const choices = (codes: readonly string[], prefix: string) =>
    codes.map((code) => ({ id: code, name: `${prefix}.${code}` }));

/** Gases, in the order they are always shown. */
export const GASES = ['CH4', 'N2O', 'CO2'] as const;
export type Gas = (typeof GASES)[number];

/** Categorical slots 1–3 (blue, orange, aqua) in fixed order; always shown with the gas name. */
export const GAS_COLORS: Record<Gas, string> = { CH4: '#2a78d6', N2O: '#eb6834', CO2: '#1baf7a' };

// Calendar ---------------------------------------------------------------------

export const EVENT_TYPES = [
    'producer_meeting', 'client_meeting', 'farm_visit', 'data_collection', 'report_review',
    'training', 'internal', 'out_of_office', 'other',
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export type Swatch = { bg: string; text: string; border: string };

// The fill and the text are mixed from the strip's colour with the theme's
// paper and text (CSS variables), so a card reads on light and dark themes.
const swatch = (border: string): Swatch => ({
    bg: `color-mix(in srgb, ${border} 14%, var(--app-paper))`,
    text: `color-mix(in srgb, ${border} 50%, var(--app-text))`,
    border,
});

/** One tint per kind of event: the card fill, its text and its strip. */
export const EVENT_TYPE_COLORS: Record<EventType, Swatch> = {
    producer_meeting: swatch('#2f8f4e'),
    client_meeting: swatch('#336eac'),
    farm_visit: swatch('#b8652a'),
    data_collection: swatch('#0f8b8d'),
    report_review: swatch('#6a55c8'),
    training: swatch('#c98a00'),
    internal: swatch('#5b6b7f'),
    out_of_office: swatch('#c2416b'),
    other: swatch('#868d96'),
};

export const EVENT_TYPE_EMOJI: Record<EventType, string> = {
    producer_meeting: '🧑‍🌾',
    client_meeting: '🤝',
    farm_visit: '🚜',
    data_collection: '📋',
    report_review: '📝',
    training: '🎓',
    internal: '💬',
    out_of_office: '🌴',
    other: '📌',
};

export const EVENT_STATUSES = ['scheduled', 'confirmed', 'completed', 'cancelled'] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export const EVENT_STATUS_COLORS: Record<EventStatus, string> = {
    scheduled: '#5b6b7f',
    confirmed: '#2f8f4e',
    completed: '#868d96',
    cancelled: '#d32f2f',
};

// Documents ----------------------------------------------------------------------

/** Size buckets for the documents filter, in bytes: [from, below). */
export const SIZE_BUCKETS = [
    { key: 'small', from: undefined, below: 100 * 1024 },
    { key: 'medium', from: 100 * 1024, below: 1024 * 1024 },
    { key: 'large', from: 1024 * 1024, below: 10 * 1024 * 1024 },
    { key: 'huge', from: 10 * 1024 * 1024, below: undefined },
] as const;

// Partners and projects --------------------------------------------------------------

/** What a partner does (partners.partner_types, project_partners.roles). */
export const PARTNER_TYPES = [
    'funder', 'auditor', 'advisory', 'cooperative', 'processor', 'government', 'research', 'other',
] as const;
export type PartnerType = (typeof PARTNER_TYPES)[number];

export const PARTNER_TYPE_EMOJI: Record<PartnerType, string> = {
    funder: '💰',
    auditor: '🔎',
    advisory: '🧭',
    cooperative: '🤝',
    processor: '🏭',
    government: '🏛️',
    research: '🔬',
    other: '🏷️',
};

export const PARTNER_STATUSES = ['active', 'inactive'] as const;
export type PartnerStatus = (typeof PARTNER_STATUSES)[number];

export const PARTNER_STATUS_COLORS: Record<PartnerStatus, string> = {
    active: '#1baf7a',
    inactive: '#5b6b7f',
};

export const PROJECT_STATUSES = ['planned', 'active', 'completed', 'cancelled'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const PROJECT_STATUS_COLORS: Record<ProjectStatus, string> = {
    planned: '#2a78d6',
    active: '#1baf7a',
    completed: '#5b6b7f',
    cancelled: '#c2416b',
};

export const ENROLLMENT_STATUSES = ['enrolled', 'withdrawn', 'completed'] as const;
export type EnrollmentStatus = (typeof ENROLLMENT_STATUSES)[number];

export const ENROLLMENT_STATUS_COLORS: Record<EnrollmentStatus, string> = {
    enrolled: '#1baf7a',
    withdrawn: '#c2416b',
    completed: '#5b6b7f',
};

/** Why a farm changed hands (farm_transfers.reason). */
export const TRANSFER_REASONS = ['succession', 'sale', 'incorporation', 'lease', 'correction', 'other'] as const;
export type TransferReason = (typeof TRANSFER_REASONS)[number];

export const TRANSFER_REASON_EMOJI: Record<TransferReason, string> = {
    succession: '👪',
    sale: '🤝',
    incorporation: '🏢',
    lease: '📝',
    correction: '✏️',
    other: '🔁',
};

/** The program's incentives (guide of the program): adoption per year, performance at the end. */
export const DEFAULT_INCENTIVES = { adoption: 1500, performance: 8500 } as const;

// Reduction practices ------------------------------------------------------------------

/** How far a farm is with a practice, in order; abandoned is off the track. */
export const PRACTICE_STATUSES = ['planned', 'in_progress', 'implemented', 'verified', 'abandoned'] as const;
export type PracticeStatus = (typeof PRACTICE_STATUSES)[number];
export const PRACTICE_STEPS = ['planned', 'in_progress', 'implemented', 'verified'] as const;

export const PRACTICE_STATUS_COLORS: Record<PracticeStatus, string> = {
    planned: '#5b6b7f',
    in_progress: '#c98a00',
    implemented: '#2a78d6',
    verified: '#1baf7a',
    abandoned: '#c2416b',
};

/** Oui / non / en attente, as in the program's sheets. */
export const TRI_STATES = ['yes', 'no', 'pending'] as const;
export type TriState = (typeof TRI_STATES)[number];
/** The same, plus "NA" (adoption incentive of a year the practice was not in place). */
export const ELIGIBILITY_STATES = ['yes', 'no', 'pending', 'na'] as const;
export type EligibilityState = (typeof ELIGIBILITY_STATES)[number];

export const TRI_STATE_COLORS: Record<EligibilityState, string> = {
    yes: '#1baf7a',
    no: '#c2416b',
    pending: '#c98a00',
    na: '#868d96',
};

export const COST_LEVELS = ['low', 'medium', 'high'] as const;

/** What a practice acts on (practices.scope): "Champs" and "Superficie" only apply to field practices. */
export const PRACTICE_SCOPES = ['herd', 'fields', 'manure', 'energy', 'other'] as const;
export type PracticeScope = (typeof PRACTICE_SCOPES)[number];

export const PRACTICE_SCOPE_EMOJI: Record<PracticeScope, string> = {
    herd: '🐄',
    fields: '🌾',
    manure: '🛢️',
    energy: '⚡',
    other: '🌱',
};
export type CostLevel = (typeof COST_LEVELS)[number];

/** Suggested colours for a practice: deep tones that keep white text readable. */
export const PRACTICE_PALETTE = [
    '#2f6b3a', '#8a5a0b', '#a63d62', '#2c5f96', '#5845b3', '#22706a', '#3f6183', '#9a4f1c',
    '#1d7a5f', '#7a3fa0', '#b23c2e', '#4d6b1d',
] as const;

// The program's view of a farm ------------------------------------------------------------

export const CLIENT_TYPES = ['full', 'lactascan_only', 'paef_only'] as const;
export type ClientType = (typeof CLIENT_TYPES)[number];

export const ASSESSMENT_KINDS = ['reference', 'follow_up'] as const;
export type AssessmentKind = (typeof ASSESSMENT_KINDS)[number];
