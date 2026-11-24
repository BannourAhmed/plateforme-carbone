# Farmer decarbonation platform: architecture plan

*Planning document, 22 November 2026.*

> **Update, 23 November 2026:** the smoke test is built on **Supabase Cloud** (free plan) instead of the GCP stack below: Supabase Auth, Postgres with RLS, Supabase Storage, and the same react-admin front end. The access model, data model, history and estimate rules in this document carry over unchanged; sections 2–5 and 12 describe the GCP alternative. Region: North America for now. See `README.md` for what exists today.

## 1. What the platform does

An internal dashboard (a small CRM) for managing farmers and estimating their farms' emissions.

- **Farmer profiles:** name, address, contact details, joining date, farmer type(s), status, plus fields that can be added later without a migration (the way patient profiles grew in Corhexia Med).
- **Documents** per farmer, mostly PDF and Excel, with every version kept.
- **Emission calculations** from profile data (herd size per animal category, manure handling, fertilizer use…): carbon dioxide (CO2), methane (CH4), nitrous oxide (N2O) and ammonia (NH3). Every result is stored with its inputs and method.
- **A history of changes** for profiles, documents and calculations.
- **Role-based access:** admins, plus other users who see only what their role and assignments allow.
- **Front end:** react-admin with i18n (French and English), no dark mode for now, image compression before upload.
- **Priority:** security first.

## 2. Recommended stack

| Layer | Choice | Why |
|---|---|---|
| Front end | react-admin 5 + ra-i18n-polyglot, built with Vite | Same recipe as the other Corhexia apps |
| Sign-in | Google Cloud Identity Platform (Firebase Auth SDK in the browser, firebase-admin in the API) | Managed passwords and MFA; free under 50,000 monthly active users with email/password |
| API | Node.js + TypeScript on Cloud Run: Fastify or Hono, with Kysely for SQL | Replaces PostgREST and holds the calculation engine |
| Database | Cloud SQL for PostgreSQL: private IP only, IAM database login, automated backups with point-in-time recovery | Managed patching and backups; RLS works as in any Postgres |
| Files | Cloud Storage: one private bucket, short-lived signed URLs | No disk limit, redundant storage, pay per GB |
| Secrets | Secret Manager | No secrets in env files or in the repo |
| Environments | One GCP project for dev, one for prod | A dev mistake can't touch prod data |

The region depends on where the farmers are (section 13): `northamerica-northeast1` (Montréal) or `northamerica-northeast2` (Toronto) for Canada, an EU region such as `europe-west1` (Belgium) or `europe-west9` (Paris) under GDPR.

## 3. How a request flows

```
react-admin ──sign in (Firebase Auth SDK)──► Identity Platform (passwords, MFA)
     ◄──────── ID token (JWT, 1 h, refreshed automatically) ───────┘
     │ every request: Authorization: Bearer <token>
     ▼
API on Cloud Run (Node/TS)
     │ 1. verify the token → which user is this?
     │ 2. BEGIN; set app.user_id; run queries; COMMIT
     ├──► Cloud SQL Postgres (private IP only; RLS decides which rows)
     └──► Cloud Storage (private; the API hands out short-lived signed URLs)
              ▲
              └── the browser uploads and downloads files directly with those URLs
```

## 4. Authentication and RLS

Supabase combines three parts: GoTrue issues the JWT, PostgREST verifies it and tells Postgres who is asking, and RLS policies use that. Here Identity Platform issues the token and the API does PostgREST's job. The RLS mechanism doesn't change.

On every request, the API runs:

```ts
const token = await auth.verifyIdToken(bearer, true); // true: also reject revoked sessions
const userId = await findUserId(token.uid);           // Identity Platform uid → users.id
return db.transaction().execute(async (tx) => {
  await sql`select set_config('app.user_id', ${userId}, true)`.execute(tx);
  return tx.selectFrom('farmers').selectAll().execute(); // RLS filters the rows
});
```

In the database, `app.user_id()` plays the role of Supabase's `auth.uid()`:

```sql
create function app.user_id() returns uuid language sql stable as $$
  select nullif(current_setting('app.user_id', true), '')::uuid
$$;

create policy farmers_select on farmers for select to app_api using (
  (select app.can('farmers.read'))
  and organization_id = (select app.organization_id())
);
```

If no user is set, `app.user_id()` returns null and every policy denies.

Our own `users` table maps the Identity Platform uid to an internal UUID, and every foreign key points to `users.id`. Changing auth provider later means changing one column.

In react-admin, the authProvider wraps the Firebase JS SDK (sign-in, MFA prompt, token refresh). The dataProvider follows `ra-data-simple-rest` conventions, so the API needs one generic list/get/create/update/delete handler per allowed resource.

## 5. Security rules

1. **Scope the user to the transaction.** The `true` in `set_config('app.user_id', …, true)` makes the value transaction-local. Without it, the value stays on the pooled connection and the next request, from another user, inherits it.
2. **The API's database role owns nothing and can't bypass RLS.** Table owners skip RLS. Migrations run as `app_owner`. The API connects as `app_api` with IAM database login (Cloud SQL Node.js Connector), so there is no database password at all.
3. **Roles live in tables, not in the token.** The token only identifies the user. A role change or removal takes effect on the next request, with no forced re-login and no claims to keep in sync.
4. **The API enforces MFA.** Identity Platform adds `firebase.sign_in_second_factor` to the token when the user completed a second factor. The API rejects tokens without it.
5. **No self sign-up.** An admin creates the account (firebase-admin `createUser`) and sends a password-reset link (`generatePasswordResetLink`). The person sets their own password, then enrolls MFA.
6. **Deactivation is immediate.** Set `users.status = 'disabled'`, which the API checks on every request, and call `revokeRefreshTokens(uid)`.
7. **The database is never on the internet.** Cloud SQL has no public IP; deletion protection and pgaudit are on.
8. **The bucket is locked.** Public access prevention and uniform bucket-level access are on, only the API's service account can read or write, and CORS allows only the app's own origin.
9. **Excel files are data, never code.** They can carry macros. The server never opens them with formula evaluation. If data is imported from them, parse the cells with a library and validate every value.

## 6. Roles and permissions

Starting point, to confirm before building:

| Permission | admin | manager | advisor | viewer |
|---|---|---|---|---|
| farmers.read | all | all | assigned farmers | all |
| farmers.write | all | all | assigned farmers | — |
| documents.read | all | all | assigned farmers | all |
| documents.write | all | all | assigned farmers | — |
| calculations.run | all | all | assigned farmers | — |
| calculations.approve | all | all | — | — |
| users.manage | yes | — | — | — |

A `farmer` role can be added later if farmers log in to see their own file.

Tables: `roles`, `role_permissions`, `user_roles` (user, organization, role) and `farmer_assignments` (advisor ↔ farmer). The helpers `app.can(permission)` and `app.sees_farmer(farmer_id)` read those tables. This is the design of Thaalbi's `authz.can()` (`management-factory/thaalbi/docs/RBAC.md`), reading tables instead of JWT claims.

Two rules:

- Mark the helpers `stable` and call the ones that don't depend on the row as `(select app.can(…))`, so Postgres evaluates them once per query instead of once per row.
- Every table carries `organization_id` from day one, even with a single organization. Adding it to child tables later is a painful migration.

## 7. Data model, first cut

| Table | Holds | Notes |
|---|---|---|
| `organizations` | The organizations using the platform | |
| `users` | id, Identity Platform uid, email, name, status | Every foreign key points here |
| `farmers` | Identity, address, contact, `joined_on`, type, status, `details` (jsonb) | Fields you filter, sort or calculate on are real columns; the rest go in `details` |
| `custom_field_definitions` | key, labels (fr/en), type, required | Describes what `details` may contain, per organization |
| `livestock_inventories` | farmer, year, animal category, head count, average weight, milk yield, manure system | Calculation inputs, one row per category per year |
| `land_inputs` | farmer, year, crop areas, nitrogen applied, lime, urea | Calculation inputs |
| `documents` | farmer, kind, title, current version | |
| `document_versions` | document, version number, object key, original filename, content type, size, SHA-256, status, uploaded by and at | Never changed after upload |
| `emission_factor_sets`, `emission_factors` | methodology, version, region, gas, value, unit, source reference | Factors are data, not constants in code |
| `calculations` | farmer, year, methodology and version, factor set, GWP set, inputs snapshot, results per source and gas, total CO2e, engine version, created by and at, `supersedes_id` | Append-only; a correction is a new row |
| `calculation_approvals` | calculation, approved by and at | Separate table, so calculations stay immutable |
| `audit.log` | table, row id, action, old row, new row, actor, time | Filled by one generic trigger on every table |

Calculation inputs are structured columns with explicit units, not free JSON: they need validation, and they feed the formulas.

## 8. Documents

- **Upload:**
  1. The browser asks the API to add a document for a farmer.
  2. The API checks through RLS that the user may do that, inserts a `document_versions` row with status `pending`, and returns a signed upload URL valid for about 10 minutes, limited to one content type and a size cap.
  3. The browser sends the file directly to Cloud Storage.
  4. The browser tells the API it's done. The API checks the object's size and type, records its SHA-256, and marks the row `stored`.
- **Download:** the API checks the row is visible under RLS and returns a signed URL valid for 1–5 minutes, with `Content-Disposition: attachment`.
- **Object names** are IDs, for example `farmers/<farmer_id>/<document_id>/<version_id>`. The original filename lives only in the database.
- **Versions:** a new version is a new object plus a new row. Nothing is overwritten, so the history lives in Postgres and the bucket only holds immutable files.
- **Images:** compress in the browser before upload by reusing Corhexia Med's `normalizeImage.ts` (`corhexia_med/hannibal/src/lib/storage/normalizeImage.ts`: HEIC conversion, 1920 px longest edge, about 0.5 MB per photo). PDFs and Excel files don't compress meaningfully (an .xlsx is already a zip archive), so cap their size instead.
- **Gotcha:** Cloud Run has no key file, so signing URLs goes through the IAM API. The API's service account needs the Service Account Token Creator role on itself.

## 9. Emission calculations

**Principles**

- Calculations run in the API as pure TypeScript functions (inputs in, results out), never in the browser.
- Each methodology is versioned, and the engine version (git commit) is stored with every result.
- Unit tests come from the worked examples in the guidelines and, for Canada, from Holos outputs.
- Quantities are stored in kilograms of each gas per year and converted only for display.
- A result is never overwritten. If an input was wrong, a new calculation supersedes the old one.
- Factor tables are entered with the IPCC's published corrections applied (see Sources).

**Global warming potentials (100-year).** Each calculation records which set it used, because the same farm gives a different CO2e total under each:

| Gas | AR5 | AR6 |
|---|---|---|
| CH4 (biogenic) | 28 | 27 |
| N2O | 265 | 273 |

National inventories under the Paris Agreement report with AR5 values. Check what each carbon program or subsidy scheme requires.

**Methods**

- **Greenhouse gases:** IPCC 2006 Guidelines for National Greenhouse Gas Inventories with the 2019 Refinement, Volume 4 (Agriculture, Forestry and Other Land Use).
  - Chapter 10, livestock: methane from digestion (enteric fermentation), and methane and nitrous oxide from manure management.
  - Chapter 11, soils: nitrous oxide from managed soils, and CO2 from lime and urea.
  - Tier 1 multiplies head count by a default emission factor per animal category and region.
  - Tier 2 derives the factor from the animal's feed energy: `EF = GE × (Ym / 100) × 365 / 55.65`, in kg CH4 per head per year. GE is gross energy intake in MJ per day, Ym the percentage of that energy lost as methane, and 55.65 MJ/kg the energy content of methane.
- **Ammonia and other air pollutants:** IPCC doesn't cover these. Use the EMEP/EEA air pollutant emission inventory guidebook (2023), chapters 3.B (manure management) and 3.D (agricultural soils).
- **Canada:** Holos, the whole-farm model from Agriculture and Agri-Food Canada. Its core algorithms are open source on GitHub (GPLv3). Implement the equations in our own code and use Holos to check the results.

Start with Tier 1, which only needs head counts. Add Tier 2 for cattle once weights, milk yield and feed data are collected.

## 10. Running it on a VPS instead

The architecture stays the same. Identity Platform and Cloud Storage work from any server; only Postgres and the API move onto the VPS. What changes:

- Backups (with an off-site copy), OS and Postgres patching, and firewalling become our job.
- Docker publishes container ports past host firewalls such as UFW, so every published port must be bound to 127.0.0.1.
- Signing URLs needs a service-account key stored on the VPS, which becomes one more secret to protect.

## 11. Keeping Supabase instead

Self-hosted Supabase with `STORAGE_BACKEND: s3` and `GLOBAL_S3_ENDPOINT` sends files to a bucket and keeps the familiar stack (GoTrue, PostgREST, storage policies). Supabase can reach Cloud Storage through Google's S3-compatible API with HMAC keys, but Supabase doesn't document Google as a tested backend, so test uploads, resumable uploads and moves before relying on it.

The trade-off: PostgREST exposes the database directly, so RLS is the only barrier between the internet and the tables, and running about a dozen Supabase containers securely is our job.

## 12. Rough monthly cost

| Service | Cost |
|---|---|
| Cloud Storage | about $0.02–0.03 per GB (100 GB ≈ $3) |
| Identity Platform | free under 50,000 monthly active users (SMS codes billed per message) |
| Cloud Run | close to free at this traffic |
| Cloud SQL | about $10 for a shared-core dev instance, $50 for a small dedicated one, $100 with high availability |

These figures are approximate (November 2026); confirm them with Google's pricing calculator for the chosen region. A comparable VPS costs about $15 a month, with operations as the hidden cost.

## 13. Open decisions

1. **Where are the farmers?** This sets the GCP region, the privacy law (GDPR, PIPEDA and Quebec's Law 25, …) and the starting methodology (IPCC regional defaults, or Holos for Canada).
2. **GCP-managed, or keep Supabase?** Writing the API is the main extra cost of the recommended stack.
3. **One organization or several?** The schema carries `organization_id` either way; this decides whether onboarding new organizations is a feature.
4. **Will farmers log in?** If so, add a `farmer` role and a portal limited to their own file.
5. **Do calculations need approval** for certification or subsidy files? The table design supports it; the approval workflow is a separate feature.

## 14. Reuse from the existing Corhexia apps

- `corhexia_med/hannibal/src/lib/storage/normalizeImage.ts`: image normalization and compression.
- `management-factory/thaalbi/docs/RBAC.md`: the permission matrix and `authz.can()` design.
- The react-admin + ra-i18n-polyglot setup from hannibal and Thaalbi.
- Corhexia Med's invitation flow: create the account with a random password, then send a password-reset link, so there is never an open invite someone else could claim.

## Sources

- Supabase: [Configure S3 storage (self-hosted)](https://supabase.com/docs/guides/self-hosting/self-hosted-s3)
- Google Cloud: [Cloud Storage interoperability with S3 tools](https://docs.cloud.google.com/storage/docs/interoperability)
- Google Cloud: [Identity Platform pricing](https://cloud.google.com/identity-platform/pricing)
- IPCC: [2019 Refinement, Volume 4, Chapter 10: Emissions from Livestock and Manure Management (PDF)](https://www.ipcc-nggip.iges.or.jp/public/2019rf/pdf/4_Volume4/19R_V4_Ch10_Livestock.pdf) and [Volume 4 corrigenda](https://www.ipcc-nggip.iges.or.jp/public/2019rf/corrigenda4.html)
- European Environment Agency: EMEP/EEA guidebook 2023, [3.B Manure management](https://www.eea.europa.eu/publications/emep-eea-guidebook-2023/part-b-sectoral-guidance-chapters/3-agriculture/3-b-manure-management-2023) and [3.D Agricultural soils](https://www.eea.europa.eu/publications/emep-eea-guidebook-2023/part-b-sectoral-guidance-chapters/3-agriculture/3-d-agricultural-soils-2023)
- Agriculture and Agri-Food Canada: [Holos](https://agriculture.canada.ca/en/agricultural-production/holos), [source code on GitHub](https://github.com/holos-aafc/holos)
