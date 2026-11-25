# Plateforme Carbone

The decarbonization service's platform (Service de décarbonation, Sollio AG) for agricultural producers: profiles, farms, livestock and yearly inputs, the program's carbon assessments and reduction practices, projects with their partners and incentives, documents with versions and photos, a team calendar, whole-farm emission estimates (CH₄, N₂O, CO₂) and a full change history. React-admin front end, Supabase (Postgres, Auth, Storage) back end. French by default, English available.

## Run it

```sh
pnpm install
cp .env.example .env.local   # fill in the project URL and publishable key
pnpm dev                     # http://localhost:5180
```

`pnpm build` typechecks (strict) and builds into `dist/`, including `dist/.htaccess` (see Deploy).

## Deploy (Hostinger, static)

The app is static files that talk to Supabase from the browser; no server code runs on the host.

```sh
pnpm package   # build, then zip dist/ (with its hidden .htaccess) into plateforme-carbone-web.zip
```

In hPanel, open the subdomain's folder in the File Manager (e.g. `public_html/agr` for agr.corhexia.com), upload `plateforme-carbone-web.zip`, extract it there and delete the zip. `index.html`, `.htaccess` and `assets/` must sit directly in that folder. Turn SSL on for the subdomain first. To update, do the same again: extracting over the old files keeps the previous `assets/` files, which people who still have the old page open may need.

When a link to the app is shared (WhatsApp, iMessage, Slack...), the preview comes from the `og:` tags in `index.html` and the picture `public/og-image.jpg`. That picture is rendered from `deploy/og-image.html` with `pnpm og-image` (macOS, Google Chrome). Messaging apps keep a preview for a long time, so after changing the picture, rename it or add `?v=2` to its address in `index.html`.

`.htaccess` is generated from `deploy/htaccess` with the Supabase address of `.env.local` filled in. It sends HTTP to HTTPS, turns typed addresses like `/calendar` into the app's `/#/calendar`, keeps `index.html` from being cached (new builds show at once) while caching the hashed build files for a year, and sets the security headers, including a Content-Security-Policy that only allows the page's own scripts and its Supabase project. `'unsafe-eval'` in that policy is required by the HEIC photo converter (without it, iPhone photos cannot be uploaded from Chrome or Firefox). The file was checked under Apache 2.4 with the whole app running behind it; LiteSpeed reads it the same way.

## Database

Migrations live in `supabase/migrations` and are applied in order by `scripts/db-apply.sh`, which records them in `supabase_migrations.schema_migrations` (the Supabase CLI's table, so `supabase db push` stays usable). Tests in `supabase/tests` run in a transaction and roll back.

```sh
export PGHOST=db.<project-ref>.supabase.co PGPORT=5432 PGUSER=postgres PGDATABASE=postgres PGSSLMODE=require
export PGPASSWORD='<database password>'   # never commit it
export PATH="/opt/homebrew/opt/libpq/bin:$PATH"   # psql from Homebrew's libpq
pnpm db:apply
pnpm db:test
```

The direct host is IPv6-only on the free plan. On an IPv4-only network, use the session pooler from the dashboard (Connect → Session pooler) instead: `PGHOST=aws-0-<region>.pooler.supabase.com` and `PGUSER=postgres.<project-ref>`.

`supabase/seed/organization.sql` creates the organization (Sollio AG) and makes an existing account its first admin. Create the account in the dashboard first (Authentication → Add user, auto-confirmed), then run `psql -v admin_email=<email> -f supabase/seed/organization.sql`. The migrations also create the private Storage bucket, so a new project needs nothing set up by hand.

`supabase/seed/demo.sql` loads twelve fictional producers (references `DEMO-01` … `DEMO-12`) with farms, livestock for 2024–2025 and estimates, so the screens and filters have something to show. It does nothing if they are already there. Delete them from the app as an admin; deleting a producer also removes its documents' files and picture.

`supabase/seed/demo_farm_details.sql` (run after `demo.sql`) adds what the whole-farm engine needs: each farm's mean temperature and position, manure systems, yearly inputs (fertiliser, lime, urea, fuel), estimates recalculated with the engine, two weeks of calendar events and a welcome notification. Each part is skipped once loaded.

`supabase/seed/demo_contacts.sql` (run after `demo.sql`) gives the demo producers their contact people: the owners of the partnerships and companies with their shares, successors, a manager, an accountant, an agronomist. On a database migrated from the single contact name, it fills in the moved names and adds the others. It does nothing once loaded.

`supabase/seed/demo_program.sql` (run after the two above) adds the decarbonization program, following the program's workbook and using every option of its lists: the workbook's own example (DEMO-13, Daniel, Ferme Test: its dashboard row and its practices A1 and A3, value for value), six partners, four projects (active, planned, completed, cancelled), practices in every state, farms whose "Pratiques de réduction" is yes, pending, no or unanswered, and carbon assessments. It adds a field practice C1 to the catalogue to show the "Champs" and "Superficie" columns.

Demo documents (GHG reports, decarbonization plans, proofs, invoices, an agreement, a soil analysis, two illustrations) are small fictitious files in `supabase/seed/files/`, each tied to its producer, farm or practice. `node scripts/demo-documents.mjs build` renders them again (Chrome); `pnpm demo:documents` uploads them and files them, with the project's secret key in `SUPABASE_SECRET_KEY` or `.env.seed.local` (dashboard → Project Settings → API Keys). Files cannot be put in Storage from SQL, hence the key.

## Data model

| Table | What it holds |
|---|---|
| `organizations`, `memberships`, `role_permissions` | Who belongs where, with which role |
| `profiles` | One per auth user, kept in sync by a trigger on `auth.users` |
| `producers` | The client: an individual or a company (`kind`), with a lifecycle `status` |
| `producer_contacts` | A producer's contact people: owners and their shares, successor, manager, accountant, agronomist; at most one primary |
| `producer_assignments` | Which advisor follows which producer |
| `farms` | The operations a producer runs; estimates are per farm |
| `livestock_inventories` | Average head count per farm, year and IPCC category, with the manure management system |
| `farm_inputs` | Per farm and year: synthetic and organic nitrogen, urea, limestone, dolomite, diesel, gasoline, propane |
| `emission_factor_sets`, `emission_factors`, `gwp_sets` | Reference data with sources (IPCC 2006 Tier 1, AR5/AR6); the farm engine's factor book is `emission_factor_sets.factors` |
| `emission_estimates` | Calculated results with every line and its numbers; never edited, a new one supersedes the old |
| `documents`, `document_versions` | Files about a producer (optionally a farm, or one of its practices): title, description, category, document date; every uploaded version of the file |
| `calendar_events`, `calendar_event_members` | Team calendar: meetings, farm visits, data collection, training, time off; participants |
| `notifications` | One user's notifications (assignments, invitations, new documents, welcome), written by triggers |
| `partners` | Organizations that fund, audit, advise or buy in the projects: types, contact person, logo |
| `projects`, `project_partners`, `project_farms` | A project over a few years with its incentives; its partners (each with roles) and enrolled farms (with their producer). Always at least one of each |
| `farm_transfers` | A farm handed over to another producer: when, from whom, to whom, why. The farm moves with its data and keeps its projects |
| `practices` | Each organization's catalogue of reduction practices (A1 … V6 by default): code, name, description, colour, archived or not |
| `farm_practices`, `farm_practice_years`, `farm_practice_notes` | A practice on a farm, optionally under a project the farm is enrolled in: progress, years, estimated reduction, follow-up, cost, subsidy; its year-by-year observed reduction, proof, verification and incentive eligibility; its notes |
| `farm_carbon_assessments` | A farm's reference carbon assessment and yearly follow-ups (t CO₂e, kg CO₂e/kg milk, GHG report), typed in from the reports |
| `audit_log` | Every insert, update and delete, with old and new values and the author |
| `private.temporary_passwords` | Hash of a colleague's temporary password, until they choose their own |

## Access

Roles live in tables, never in the JWT, so a change applies on the next request.

| Role | Producers | Farms, practices, livestock, estimates | Partners, projects | Delete producers | History |
|---|---|---|---|---|---|
| admin | all, read and write | write | manage | yes | all, including membership changes |
| manager | all, read and write | write | manage | no | producers' history |
| advisor | assigned (and the ones they create) | write, for those | read | no | for those |
| viewer | all, read only | read only | read | no | producers' history |
| partner | those whose farms are enrolled in their partner's projects, read only | read only: the enrolled farms, practices under those projects with their years and documents, carbon assessments, handovers | their projects and co-partners | no | none |

A partner user represents one partner (`memberships.partner_id`) and sees nothing else of the organization: no other producer or project, no team, calendar, notes, livestock or estimates. Everything the rest of the team sees of the organization as a whole requires the `organization.read` permission, which every role but partner has. Only admins change the practice catalogue (`settings.manage`). Under Utilisateurs, an admin adds a partner user like a colleague, choosing the partner they represent.

Every rule is enforced by RLS policies and checked by `supabase/tests/001_access_and_estimates.sql`; the app only hides what a role cannot use. `000_catalog_safety.sql` fails if a table lacks RLS or anything is granted to `anon`.

Rules that keep it that way:

- New tables get no API access automatically: grant what the app needs, to `authenticated` only, in the migration that creates the table, and enable RLS there.
- New functions: `revoke execute ... from public, anon` unless anonymous callers truly need them.
- Policies call the `authz.*` helpers as `= any ((select authz.orgs_with('…'))::uuid[])`. The cast is required, and the `select` makes Postgres evaluate the call once per query.
- Estimates are created only by `public.create_emission_estimate()`; there is no insert, update or delete grant on the table.

## Documents

Files live in the private Storage bucket `private` under `<organization>/producers/<producer>/<document>/<file>`; the browser only ever gets signed links valid for an hour (one minute for downloads). Upload order: the browser compresses photos (`src/lib/images.ts`, ported from Corhexia Med: HEIC conversion, 1920 px, about 0.5 MB, plus a 320 px thumbnail), uploads the file, then inserts the row. The insert is refused unless the file is really in the document's own folder, and the size and type are read from Storage, not from the client. Storage policies apply the producer's read and write rules to the path. The bucket accepts PDF, Office, CSV, text and image files only (no HTML or SVG), up to 20 MB.

`document_date` is the date of the document itself (received, issued, photo taken); `created_at` is the upload; `year` is the follow-up year a proof or GHG report is for (set by the row it was attached from, empty for other documents, which then count for the year of their date). A file is never replaced in place: "Nouvelle version" uploads into the document's folder and `public.add_document_version()` makes it current, either keeping the previous version (still listed, downloadable, deletable) or dropping it (the app then deletes its file). `public.delete_document_version()` refuses the current version. Deleting a document deletes the files of all its versions.

A producer's picture lives in `<organization>/producers/<producer>/avatar/`; a trigger refuses any other path or a file that was not uploaded. The browser shrinks it to 512 px first and removes the old file once the new one is saved.

## Users

An admin adds a colleague (or a partner user) under Utilisateurs with a temporary password (generated, two farm words and four digits). `public.add_member` creates the confirmed account directly in `auth.users`, so no e-mail is needed. "Must change password" is derived, not a flag: it holds while the account's password hash is still the temporary one, and the app shows only the password screen until then. `public.reset_member_password` issues a new temporary password and signs the person out; it refuses accounts that also belong to an organization the admin does not run. Disabling a membership ends access immediately. Advisors see only the producers assigned to them (producer page, "Suivi par").

## Emission estimates

Method 2 (`ipcc2006_tier1_farm`, the default) is the whole farm, IPCC 2006 Guidelines Tier 1, in `private.compute_farm_emissions()`:

| Gas | Sources | Equations |
|---|---|---|
| CH₄ | enteric fermentation; manure management by mean annual temperature | Vol. 4 eq. 10.19–10.22, tables 10.11, 10.14–10.16 |
| N₂O | manure management (direct, by system; indirect volatilisation); dung and urine on pasture; synthetic and organic nitrogen applied (direct, volatilisation, leaching in a humid climate) | eq. 10.25–10.30, tables 10.19–10.22; ch. 11 eq. 11.1, 11.9, 11.10, tables 11.1, 11.3 |
| CO₂ | liming (limestone, dolomite), urea, farm fuels | eq. 11.12, 11.13; Vol. 2 ch. 3 |

Every line of a result keeps its numbers, so the app shows each formula with its values on hover (ƒx). Manure factors start at 10 °C in the IPCC tables, so colder farms use the 10 °C values; a farm without a temperature uses 10 °C too. CO₂e uses the chosen GWP set (AR6: CH₄ 27, N₂O 273; AR5: CH₄ 28, N₂O 265), stored with each estimate. `public.preview_emission_estimate()` runs the same engine without saving anything: it powers the quick calculator (Calculateur).

Method 1 (`ipcc2006_tier1_enteric`, enteric fermentation only) remains readable for the estimates made with it.

`supabase/tests/003_farm_engine_versions_calendar.sql` checks the engine against a calculation done by hand.

## Partners, projects and reduction practices

A project brings partners and farms together over a few years: the program measures farms (each has its reference assessment, practices, reductions and incentives), so a project enrolls farms, picked producer by producer, and a producer takes part through their farms. It is created with both at once (`public.create_project`), and the database refuses a project without at least one partner and one farm, or the removal of the last one (deleting the project, a producer or a farm still works). A partner taking part in a project, or represented by a user, cannot be deleted. Its incentives follow the program's guide: the adoption incentive (1 500 $ by default) is paid each year in which at least one of a farm's practices is eligible, whatever their number; the performance incentive (8 500 $) at the end, in proportion to the observed over the estimated reduction of the practices eligible for it, capped at the full amount (`src/farmPractices/incentives.ts`; the guide's example gives 5 × 1 500 $ and 8 500 $ × 325 ÷ 350 = 7 893 $).

Each organization has its own catalogue of reduction practices (Paramètres), seeded with the guide's A1 … V6 for every new organization; "Restaurer" puts back deleted defaults. A practice used on a farm can be archived, not deleted. A farm follows practices once its "Pratiques de réduction" flag is yes or pending: each practice has a progress status, the columns of the program's sheet, a year-by-year follow-up, a thread of notes (edited by their author, or by admins and managers) and documents with versions. A practice filed under a project needs the farm to be enrolled in it (a composite foreign key); when the farm leaves, the practice stays, without project.

A farm can be handed over to another producer (Ferme → Transférer: a sale, the next generation, an incorporation, a lease, or a correction). `public.transfer_farm` records the handover (`farm_transfers`) and moves the farm: every table filed under a farm references it by `(farm_id, producer_id)` with ON UPDATE CASCADE, so its livestock, inputs, estimates, assessments, practices with their years and notes, documents with their versions and its project enrollments follow in one statement, and its projects keep it. Coming meetings at the farm go to the new producer; the producer's own documents, contacts and other farms stay. Files stay where they were uploaded, and access to a document's files follows the document. The handover is in both producers' history, the farm lists its successive producers, the date, reason and notes can be corrected, and the latest handover can be undone (`public.undo_farm_transfer`).

The farm's Programme tab holds the dashboard sheet's columns (coop, client type, expert advisors, comments) and its carbon assessments: the reference, then one row per project year, ready to fill and each compared with the reference, with its GHG reports (attaching one marks the report as delivered). Its two questions are answered with one click: the decarbonization plan (its document attached there), and "Pratiques de réduction". As in the workbook, the farm's practices are only followed once that answer is yes or pending: answering yes opens the choice of practices (the catalogue as cards to tick, for a project), and the farm's Pratiques tab only shows then.

The workbook's rules are applied, not typed (migration `20261123230600_program_rules`): eligibility for a year's adoption incentive follows from the proof and the advisor's verification (NA before the practice is in place, recomputed when its implementation year changes); an actual implementation year makes a practice implemented and a verification makes it verified; "Champs" and "Superficie" only apply to practices done in the fields (`practices.scope`); a practice's duration defaults to the end of its project. Documents have three more categories: GHG report, decarbonization plan, proof of adoption; attaching a proof to a year files it under that year (`documents.year`, whatever its date) and marks it received.

"Suivi du programme" shows both sheets live over every farm, for one project or all, in three views: "Vue simple" by default (a table with aligned columns, one line per farm or practice with only what is needed to follow it; a farm's line opens onto the rest of its row, a practice opens over the page; `src/tracking/SimpleView.tsx`, `src/farmPractices/PracticesTable.tsx`, parts in `src/common/DataTable.tsx`), "Vue détaillée" (every field in cards) and "Vue Excel" (the workbook's wide table). The practices of a project, a farm and a producer use the same table by default, grouped by farm (or project) with its totals and incentives, the cards staying as the detailed view. "Exporter pour Excel" writes a real .xlsx shaped like plateforme.xlsx: its three sheets, titles, column widths, frozen columns, drop-down lists and Excel tables in the same table style (TableStyleMedium21) on the workbook's own theme, so Excel shows the same colours (`src/lib/xlsx.ts`, no library; `src/tracking/workbook.ts`). The "Guide" page explains every column of the workbook: where it is in the platform, what it says, why it is there, its choices, the incentives with the worked example, and the legend.

The overview (Vue d'ensemble) tells the program from the same lists (`src/dashboard/figures.ts`). The program is every project that is not cancelled, and its farms are the farms enrolled in them (withdrawals left out). It shows four figures: the participating farms; their reference emissions (each farm's latest reference assessment added up, the intensity over all the milk, and the change at the latest yearly assessment); the reductions observed against those estimated; and the incentives earned against the most the enrolled farms could earn. Reductions and incentives are computed project by project with the project page's rules, so the numbers match. Below come a card per project (time elapsed, reductions, incentives, who takes part), where the farms stand on the dashboard sheet's three yes / no / pending columns, what is waiting (assessments to enter, GHG reports, yearly follow-ups, proofs, verifications, each linking to the farm), the practices ranked by the yearly reduction they bring, and the coming meetings. A partner user sees the same page for their own projects.

`supabase/tests/006_partners_projects.sql`, `007_practices.sql` and `008_partner_role.sql` check these rules, the partner role included.

## Producer search

Ctrl K (⌘ K on a Mac), or the box in the top bar, opens a search palette ported from Corhexia Med's patient search (`src/search`). It finds producers by the words of their names, reference, business number, email, phone (bare digits match too), town, region or postal code, or by the name or town of one of their farms: every word must match, in any order, case and accents ignored. Names that start with what was typed come first, then names where every word starts a word, then other name matches, then matches found elsewhere (a farm, a town). A flag button filters by status.

Enter opens the profile, ⇧ Enter opens it in a new tab, and Ctrl/⌘ Enter plans a meeting with the producer. → or Tab lists that producer's actions: each farm, add a farm, documents, estimates, history, copy the email or phone. Actions a role cannot perform are not offered. With nothing typed, the six producers opened last come first. They are kept per user and organization in the browser's localStorage (only what a row shows, no email or phone) and checked against the database each time the palette opens.

`public.search_producers()` runs as the caller, so RLS decides what is found: an advisor finds only their producers. It stores nothing; the searched text is assembled per query, so producers get no extra column or trigger and their history only shows real changes (about 30 ms for 5,000 producers). It needs the `unaccent` extension, which its migration creates in `extensions` and grants to `authenticated`: the project's no-public-execute default would otherwise leave it uncallable. `supabase/tests/004_producer_search.sql` checks matching, order, paging and access.

## Interface

- Profiles (producers, farms, documents) are edited in place: the pencil on a card turns it into a form, saved on its own. There are no edit pages; only creation has a page.
- Numbers are typed as text (`common/DecimalInput.tsx`): comma or point, an emptied field stays empty, letters are ignored.
- Years are picked, never typed (`common/YearInput.tsx`: `YearInput` in react-admin forms, `YearPicker` outside them, e.g. the upload dialog): a small scrolling grid of tiles, five years per row (2030–2034), twenty years back and ahead plus the saved year if it falls outside. It opens on the saved year, or on this year (outlined) when empty; arrows move, typing "2031" jumps to it, Enter picks; the cross empties an optional year.
- Addresses (producers, partners, farms) share one set of fields (`src/address`), country first: every country, named by the browser in the app's language (`Intl.DisplayNames`), Canada, the United States and France on top. For Canada it suggests the provinces and about 4,800 municipalities (Québec's from the MAMH's Répertoire des municipalités, the rest from Statistics Canada's 2021 census subdivisions); picking a municipality or typing a postal code fills in the province, "st-hyacinthe" or "qc" become "Saint-Hyacinthe" and "Québec", and postal codes are checked and written "A1A 1A1" (ZIP codes for the United States, five digits for France). The list is a hashed JSON file fetched the first time a Canadian address form opens; `node scripts/municipalities.mjs` rebuilds it from the sources. The columns are unchanged: `country_code`, `region` (the province's name), `city`, `postal_code`.
- The top bar has the producer search, the notifications bell (polled every minute) and the language switch; there is no refresh button.
- Icons are a two-tone family ported from Corhexia Med (`src/icons`, strokes in `styles/app.css`), one colour pair per area.
- Six themes, picked per device from the user menu (Thème): Forêt (the original green), Érable, Fleuve, Blé, Ardoise and Nuit (dark). Each is one set of colours in `src/themes/palettes.ts`; `theme.ts` builds the MUI theme from it and writes every colour as a `--app-*` CSS variable, which `tokens` points to, so components follow a change without reloading. Mix tokens with `tint()` / `areaTint()` (CSS `color-mix`), never with `alpha()` or a hex suffix. The choice is kept in localStorage (`plateforme-carbone.theme`), apart from react-admin's store, which signing out empties. Excel exports keep the workbook's own colours whatever the theme.
- The calendar is the factory app's react-big-calendar setup (`src/calendar`, `Calendar.css`), with farm event types. Links like `/calendar?event=<id>` open an event; `/calendar?producer=<id>` opens a new one for that producer.

## Code layout

```
src/
  App.tsx              resources, routes and providers
  providers/           Supabase data provider, auth provider, access cache
  i18n/                fr.ts (default), en.ts
  theme.ts, styles/    MUI theme built from the active theme, colour tokens (CSS variables); global CSS (icon classes)
  themes/              the six colour themes, the device's choice, the picker (user menu > Thème)
  icons/               two-tone icon family
  layout/              top bar (search, bell, language), side menu
  search/              producer search palette (Ctrl K), recently viewed
  dashboard/           overview page
  producers/ farms/ livestock/ documents/ photos/
  partners/            partner list (cards), profile with logo, creation
  projects/            project list (partner and producer bubbles), page, creation with its partners and producers
  practices/           practice catalogue (chip, settings editor)
  farmPractices/       a farm's practices: summary cards, practice dialog (progress; tabs for years, details, notes, documents), incentives
  program/             a farm's programme tab (dashboard columns, carbon assessments), a producer's projects
  settings/            organization settings
  guide/               the program guide (the workbook's columns explained)
  tracking/            the workbook's sheets, organized by farm or as in Excel, and the .xlsx export
  estimates/           estimate page, formulas, shared breakdown with tooltips
  calculator/          quick estimator
  calendar/            team calendar
  notifications/       the bell
  history/             change history wording and timeline
  common/              section cards, in-place editing, number inputs, fields
  address/             address fields: countries, provinces and states, Canadian municipalities, postal codes
  domain.ts            codes shared with the database CHECK constraints
```
