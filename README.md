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

`.htaccess` is generated from `deploy/htaccess` with the Supabase address of `.env.local` filled in. It sends HTTP to HTTPS, turns typed addresses like `/calendar` into the app's `/#/calendar`, keeps `index.html` from being cached (new builds show at once) while caching the hashed build files for a year, serves the home-screen app description (`manifest.webmanifest`) with its type, and sets the security headers, including a Content-Security-Policy that only allows the page's own scripts and its Supabase project. `'unsafe-eval'` in that policy is required by the HEIC photo converter (without it, iPhone photos cannot be uploaded from Chrome or Firefox). The file was checked under Apache 2.4 with the whole app running behind it; LiteSpeed reads it the same way.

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

`supabase/seed/showcase.sql` is the small, clean alternative to all of the above, for presenting the platform (run it instead of the demo, after `organization.sql`, on an organization without producers): two partners, two producers with three farms, one project (Lait carboneutre 2027-2031) and three calendar events. Ferme Lachance (Daniel Lachance) is the workbook's example, value for value, under a real-sounding name; Ferme Gendron has two dairy sites. Each farm has its 2026 herd and inputs but no estimate, so the only emission figures are the workbook's carbon assessments. Its seven documents (GHG reports, plans, an agreement, a quote) are in `supabase/seed/files/showcase/`: `node scripts/showcase-documents.mjs upload` puts them in Storage (secret key, as above), then `psql -f supabase/seed/showcase_documents.sql` files them as the admin and shares the two final GHG reports with the project's partners. `node scripts/showcase-documents.mjs prune` lists the files Storage still holds for producers deleted outside the app (in SQL); `prune --yes` removes them.

## Data model

| Table | What it holds |
|---|---|
| `organizations`, `memberships`, `role_permissions` | Who belongs where, with which role |
| `profiles` | One per auth user, kept in sync by a trigger on `auth.users` |
| `producers` | The client: an individual or a company (`kind`), with a lifecycle `status` |
| `producer_contacts` | A producer's contact people: owners and their shares, successor, manager, accountant, agronomist; at most one primary |
| `producer_assignments` | Which advisor follows which producer |
| `farms` | The operations a producer runs; estimates are per farm. Productions follow SCIAN / NAICS Canada 2022 (`20261126190000_productions_scian`) |
| `livestock_inventories` | Average head count per farm, year and IPCC category, with the manure management system |
| `farm_inputs` | Per farm and year: synthetic and organic nitrogen, urea, limestone, dolomite, diesel, gasoline, propane |
| `emission_factor_sets`, `emission_factors`, `gwp_sets` | Reference data with sources (IPCC 2006 Tier 1, AR5/AR6); the farm engine's factor book is `emission_factor_sets.factors` |
| `emission_estimates` | Calculated results with every line and its numbers; never edited, a new one supersedes the old |
| `documents`, `document_versions` | Files about a producer (optionally a farm, or one of its practices), a project, a partner, any of these together, or the organization alone: title, description, category, document date; every uploaded version of the file |
| `calendar_events`, `calendar_event_members` | Team calendar: meetings, farm visits, data collection, training, time off; participants |
| `notifications` | One user's notifications (assignments, invitations, new documents, welcome), written by triggers |
| `partners` | The partners that fund, advise or buy in the projects (types, contact person, logo); the only outside organizations that can be given access to the platform |
| `external_parties`, `external_party_types` | The outside organizations that are not partners (auditors, laboratories, consultants, public bodies), each with one or more types of the organization's own list; those of type `verifier` can be named as a project's third-party verifier |
| `projects`, `project_partners`, `project_farms` | A project over a few years with its incentives and its optional third-party verifier (`verifier_id`); its partners (each with roles) and enrolled farms (with their producer). Always at least one of each |
| `farm_transfers` | A farm handed over to another producer: when, from whom, to whom, why. The farm moves with its data and keeps its projects |
| `practices` | Each organization's catalogue of reduction practices (A1 … V6 by default): code, name, description, colour, archived or not |
| `partner_types` | Each organization's list of partner types (the eight former built-in ones by default): name, description, emoji, colour, order, archived or not; `partners.partner_types` and `project_partners.roles` hold their codes |
| `client_types`, `event_types`, `document_categories` | The organization's other lists (`20261126190100_organization_lists`), same shape plus `system` (values the app relies on: they keep their name and stay offered); `farms.client_type`, `calendar_events.event_type` and `documents.category` hold their codes |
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
| partner | the name and picture of their projects' producers | in their portal, read only: the enrolled farms, practices under those projects with their years, carbon assessments, the documents shared with their partner | their projects (no notes), co-partners' names and logos | no | none |

A partner user represents one partner (`memberships.partner_id`) and reads no table of the program directly: `public.partner_portal()` returns their portal (their projects, the farms enrolled in them, the practices' follow-up and carbon assessments, the documents shared with their partner, the meetings they are invited to), column by column, without the team's notes or the producers' details. A document reaches a partner only once shared with it (`document_shares`, by admins and managers); the database refuses a share to a partner outside the document's projects. Admins and managers open a partner's portal as its users see it (Partenaire → Portail). Everything the rest of the team sees of the organization as a whole requires the `organization.read` permission, which every role but partner has. Only admins change the practice catalogue and the organization's lists (`settings.manage`). An admin adds a partner user from the partner's Portail tab, or under Utilisateurs like a colleague, choosing the partner they represent. `supabase/tests/011_partner_portal.sql` checks the portal and the shares.

Every rule is enforced by RLS policies and checked by `supabase/tests/001_access_and_estimates.sql`; the app only hides what a role cannot use. On top of the roles, every request needs the second factor (see "Sign-in, second factor and sessions"). `000_catalog_safety.sql` fails if a table lacks RLS or the second-factor rule, or anything is granted to `anon`.

Rules that keep it that way:

- New tables get no API access automatically: grant what the app needs, to `authenticated` only, in the migration that creates the table, and enable RLS there.
- New functions: `revoke execute ... from public, anon` unless anonymous callers truly need them.
- Policies call the `authz.*` helpers as `= any ((select authz.orgs_with('…'))::uuid[])`. The cast is required, and the `select` makes Postgres evaluate the call once per query.
- Estimates are created only by `public.create_emission_estimate()`; there is no insert, update or delete grant on the table.

## Documents

A document is about a producer (and maybe one of its farms or practices), a project (a third-party verification report, an agreement), a partner (`partner_id` says what it is about; partners still see only what is shared with them), an external party (`external_party_id`: the auditor's report, a laboratory's analysis; the link opens no right, migration `20261128235000_external_parties`), several of these, or the organization alone (migration `20261128233000_documents_without_producer`). A practice brings its farm and a farm its producer; all links are in the document's organization, which never changes, and they can be changed afterwards. Deleting a project, a partner or an external party leaves its documents to the organization; deleting a producer still deletes its documents. Who reads and writes: a producer's document follows the producer's rules (`producers.read_all` / `write_all`, or the producers assigned to the user); any other is read by the whole team (`organization.read`) and written by admins and managers (`producers.write_all`, or `projects.manage` for a project's, `partners.manage` for a partner's). An advisor can link their producer's document to a project but not take it out of the producer. A document without a producer cannot be shared with partners, and moving a document to another producer or farm withdraws the shares its new place no longer allows. `supabase/tests/022_documents_without_producer.sql` checks the rules.

Files live in the private Storage bucket `private`, a producer's document under `<organization>/producers/<producer>/<document>/<file>`, any other under `<organization>/documents/<document>/<file>`, and a new version in a `v-<id>/` folder inside its document's folder; the browser only ever gets signed links valid for an hour (one minute for downloads). Upload order: the browser compresses photos (`src/lib/images.ts`, ported from Corhexia Med: HEIC conversion, 1920 px, about 0.5 MB, plus a 320 px thumbnail), uploads the file, then inserts the row. The insert is refused unless the file is really in the document's own folder, and the size and type are read from Storage, not from the client. Storage policies apply the document's own read and write rules once its row exists, whatever folder the file is in (a document moved to another producer, or out of the producers, keeps its files where they were uploaded); before that, the folder decides (the producer's rules, or those who may add a document without a producer). The bucket accepts PDF, Office, CSV, text and image files only (no HTML or SVG), up to 20 MB.

In the app, Documents (the menu) lists every document the user can see and adds any document. The upload dialog's "Lié à" block offers a producer, a farm, a project, a partner and an external party, each in its own field and all optional: a farm brings its producer, and nothing chosen keeps the document as the organization's own. On a producer's, farm's, project's, partner's or external party's page, that link is set and the others are offered; a project's page offers only its farms and its partners. An advisor has to pick one of their producers. Lists show the links in one "Lié à" column (a project by its code) and filter by "Lié à…": a producer, farm, project, partner or external party, or "Sans lien". A document's page shows its links as chips and in a "Lié à" card where they can be changed; a practice's proof keeps its producer and farm. Each of those pages has a Documents tab (`DocumentsTab` in `src/documents/DocumentsGrid.tsx`); the pickers, labels and the rule for who may keep a document without a producer are in `src/documents/links.tsx`, mirrored in `authProvider.canAccess` for the buttons. The table fits the room it is given (a CSS container): the title takes what the other columns leave, and a narrow room (a laptop with the menu open) drops the size column, then the upload date.

`document_date` is the date of the document itself (received, issued, photo taken); `created_at` is the upload; `year` is the follow-up year a proof or GHG report is for (set by the row it was attached from, empty for other documents, which then count for the year of their date). A file is never replaced in place: "Nouvelle version" uploads into the document's folder and `public.add_document_version()` makes it current, either keeping the previous version (still listed, downloadable, deletable) or dropping it (the app then deletes its file). `public.delete_document_version()` refuses the current version. Deleting a document deletes the files of all its versions.

A producer's picture lives in `<organization>/producers/<producer>/avatar/`; a trigger refuses any other path or a file that was not uploaded. The browser shrinks it to 512 px first and removes the old file once the new one is saved.

## Users

An admin adds a colleague (or a partner user) under Utilisateurs with a temporary password (generated, two farm words and four digits). `public.add_member` creates the confirmed account directly in `auth.users`, so no e-mail is needed. "Must change password" is derived, not a flag: it holds while the account's password hash is still the temporary one, and the app shows only the password screen until then. Before that screen, the first sign-in also has them set up their authenticator app (see below). `public.reset_member_password` issues a new temporary password and signs the person out; it refuses accounts that also belong to an organization the admin does not run. Disabling a membership ends access immediately. Advisors see only the producers assigned to them (producer page, "Suivi par").

## Sign-in, second factor and sessions

Everyone signs in with a password and then the six-digit code of an authenticator app (TOTP: Google Authenticator, Microsoft Authenticator, 1Password…), partner users included. The flow and its screens follow Corhexia Med (`src/auth`, `src/login/LoginPage.tsx`): after the password, an account with an authenticator gets the code step (sent as soon as the sixth digit is in); an account without one goes through the setup. It first asks whether the phone already has an authenticator app, showing Google's and Microsoft's by their icons (App Store artwork in `src/auth/app-icons`) so people recognise them: if so it goes straight to adding the account, if not to the store links first. The account is then added (scan the QR code or type the key, or on a phone open the app directly) and its code typed. Paramètres → Mon compte shows since when it is on and signs out the other devices. A new phone is not set up from there: an admin of the organization (Utilisateurs) or an operator ([console](#operator-console)) removes the old authenticator, and the person sets up the new one at the next sign-in.

**The database enforces it** (migration `20261126120000_second_factor.sql`). `authz.session_ok()` passes only an aal2 token (password and code) whose session still exists in `auth.sessions` and is younger than `private.auth_settings.session_max_hours`. A restrictive policy built on it sits on every table and on the private bucket's files, and every `SECURITY DEFINER` function starts with `perform private.require_mfa()` (they skip the table rules). A password alone, a signed-out session (its token is refused at once, not when it expires) or a session over 12 hours reads nothing, writes nothing and gets `MFA_REQUIRED` from the functions. Only `my_access()` answers at aal1: the sign-in needs it to turn away an account without an organization before asking for a code. `supabase/tests/013_second_factor.sql` checks all of this; `000_catalog_safety.sql` fails when a table, the bucket or a function is left without it.

**Testing period: the second factor is switched off** (migration `20261128210000_second_factor_switch.sql`, since 2026-11-28). `private.auth_settings.second_factor_required` is `false`. The e-mail and password are then enough, for the team and for partner users: the sign-in asks for no code and sets up no authenticator. `authz.session_ok()` then accepts an aal1 token, but every other rule above stays in force: the session must still exist and be younger than 12 hours, and the roles are unchanged. Authenticators already set up are kept. An account that has one is still asked for its code when its password changes, because Supabase Auth requires it (Paramètres, the temporary-password screen and the reset page all ask for it). The app reads the switch from `my_access()` (`session.second_factor_required`), and Paramètres → Mon compte and Utilisateurs word it accordingly. The [operator console](#operator-console) keeps the code whatever the switch says. To end the testing period, there is nothing to upload:

```sql
update private.auth_settings set second_factor_required = true;
```

From then on, password-only sessions are refused at once. The app sends their users back to the sign-in page within a minute ("Confirmez votre connexion avec le code…"). People who have an authenticator type its code, and the others set one up. Tests `013` (both positions), `014`, `015` and `017` set the switch themselves, so they pass on a database in either position.

**Sessions.** `private.auth_settings` holds the length of a session (12 hours from the password step) and how long the app stays open without a click, a key or a scroll (240 minutes). The database enforces the first; the app enforces both (`src/auth/SessionGuard.tsx`: a one-minute warning, activity shared by the tabs, and a computer woken after a night signs out before anything else) and says on the sign-in page why the session ended. Change them with SQL, for every organization at once:

```sql
update private.auth_settings set session_max_hours = 8, idle_minutes = 120;
```

Signing out ends this device's session only; a password reset ends them all.

**Forgot password.** "Mot de passe oublié ?" on the sign-in page sends Supabase's recovery e-mail to the address typed above it. Its link opens `/reset-password` (`src/auth/mailLink.ts` holds the sign-in check until then, or react-admin would sign that password-only session out). When the account has an authenticator, Supabase changes the password only with its code, so the page asks for it too. A spent or expired link lands on the sign-in page with a word on why.

**A lost phone.** An admin opens the member under Utilisateurs and uses "Réinitialiser la double authentification" (`public.reset_member_mfa`): the authenticator and every session of the person go, and they set up a new one at their next sign-in. The list shows who has one (`public.member_security`). Refused for one's own account and for an account that also belongs to an organization the admin does not run; logged in the organization's history. Operators do the same from the console, for any organization.

**No active access, no sign-in.** When someone's last active membership is disabled or removed (Utilisateurs, a partner's page, the console), their login account is blocked (`auth.users.banned_until`, 100 years) and their sessions end. Supabase Auth then refuses the password ("Ce compte a été désactivé…" on the sign-in page) and every token refresh. Someone still active in another organization keeps signing in. Turning a membership back on, or adding the person again, lifts the block. Only blocks placed this way are lifted (`private.login_locks` remembers them): a ban set by hand in the dashboard stays. Operators are never blocked this way. Migration `20261126200000_block_disabled_logins.sql`, test `018_block_disabled_logins.sql`; the console shows a blocked account under Sécurité.

Rules that keep it that way:

- A migration that creates a table ends with `select private.require_mfa_on('public.<table>');`.
- A new `SECURITY DEFINER` function begins with `perform private.require_mfa();` and lives in schema `privileged`, which the API does not expose. It is granted to `authenticated`, and `public` gets a `SECURITY INVOKER` function with the same name, arguments and defaults that only calls it; the app calls that one (`20261126150000_privileged_schema.sql`). Supabase's Security Advisor warns about any `SECURITY DEFINER` function the API can call in `public`, and `000_catalog_safety.sql` fails on one.
- SQL tests sign in through `test.become()`, which gives an aal2 token of a live session; a hand-made `request.jwt.claims` needs `"aal": "aal2"` and the `session_id` of a row in `auth.sessions`.
- A test that expects a password-only (aal1) token to be refused first runs `update private.auth_settings set second_factor_required = true;`. The live switch may be off, and the test's rollback undoes the update.
- UI tests against a mock: the fake access token needs `"aal": "aal2"`, or the app stops at the code step.

**Supabase dashboard, once per project:**

1. Authentication → URL Configuration: Site URL = the app's address; Redirect URLs: `https://<the app's address>/**` and `http://localhost:5180/**` (the reset e-mail returns to the address it was asked from, with `?reset=true`).
2. Authentication → Emails: the built-in sender only reaches members of the Supabase team, about two e-mails an hour. Real users need a custom SMTP server (Resend, Postmark, Brevo, Microsoft 365…), which also allows French templates.
3. Authentication → Sign In / Providers: turn off "Allow new users to sign up" (accounts come from Utilisateurs).
4. Authentication → Multi-Factor: TOTP is on by default on every plan; keep it on.
5. On the Pro plan, Authentication → Sessions: Time-box user sessions = 12 hours and Inactivity timeout = 4 hours (the values of `private.auth_settings`). Supabase then also refuses to refresh such a session, which the app takes as a session ended elsewhere. Turn on leaked password protection there too.

## Operator console

`console/` is a second site, hosted on its own, for the people who run the platform for every organization (as Corhexia Med's carthage does for its clinics). It talks to the same Supabase project and reuses the platform's sign-in steps, theme and messages (`@app/…` is `src/`), in the slate theme so it never passes for the platform.

- **Organisations**: every organization with its users, those still without an authenticator and its admins; create one with its first admin (the practice catalogue comes with it); rename it.
- **An organization's page, and Comptes** (every account, searchable): for each person, "Réinitialiser la double authentification" (lost or new phone: the authenticator and every session go, the person sets up the new phone at the next sign-in), "Envoyer un courriel pour choisir un mot de passe" (Supabase's recovery e-mail, its link opens the platform's reset page), "Donner un mot de passe temporaire", "Déconnecter de tous les appareils", change a role, disable or enable a membership, add a user. A new account gets either the e-mail (it has no password until the person chooses one) or a temporary password to pass on.
- **Journal**: every operator action (`private.operator_log`); a reset is also written to the organization's own history.

An operator is a row in `private.operators`, not a claim in the token: removing it (or `active = false`) takes the console away at the next request. Operators sign in with a password and an authenticator code like everyone else, including while the platform's testing period has the code switched off (`private.require_operator()` asks for aal2 itself), and need no organization; anyone else is turned away right after the password, before any code (`public.is_operator()`, which answers at aal1 about the caller only, like `my_access()`). The database does the checking: each `public.operator_*` function (migration `20261126180000_operator_console.sql`, test `015_operator_console.sql`) asks for the code, then for an active operator, and refuses one's own account for the resets. Add the first operator after creating the account in the Supabase dashboard:

```sh
psql -v email=prenom.nom@example.com -f supabase/seed/operator.sql
```

```sh
pnpm console           # http://localhost:5190
pnpm console:package   # build console/dist (with its .htaccess) into plateforme-carbone-console.zip
```

Deploy it like the platform, in its own subdomain folder. Settings:

- `VITE_PLATFORM_URL` (in `.env.local`, read by both builds): the platform's address, where the password e-mails sent from the console lead. Without it, Supabase uses the project's Site URL; in development it is `http://localhost:5180/`.
- Supabase → Authentication → URL Configuration → Redirect URLs: add `https://<the console's address>/**` and `http://localhost:5190/**` (the operators' own "Mot de passe oublié ?" returns to the console).
- The e-mails need the custom SMTP server above; until then, give a temporary password.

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

A project brings partners and farms together over a few years: the program measures farms (each has its reference assessment, practices, reductions and incentives), so a project enrolls farms, picked producer by producer, and a producer takes part through their farms. It is created with both at once (`public.create_project`), and the database refuses a project without at least one farm, or the removal of the last one (deleting the project, a producer or a farm still works). A project is of one of two kinds (`projects.kind`): with partners (`partnership`, the default), which keeps at least one partner on the same terms, or a *démarche volontaire* (`voluntary`), an independent farm asking for the service itself, which has no partner. `public.set_project_kind` switches a project between them with its partners in the same transaction (becoming voluntary removes them; taking partners on adds at least one); `supabase/tests/019_project_kinds.sql` checks the rules. A partner taking part in a project, or represented by a user, cannot be deleted.

External parties (*Intervenants externes*; migration `20261128235000_external_parties`, `src/externalParties`) are the outside organizations that are not partners: auditors, laboratories, consultants, suppliers, public bodies. Partners are the only ones that take part in projects and can be given access to the platform, so external parties have their own table (`external_parties`), list, page and inputs: a partner and an external party are never picked in the same field, and since project partners, portal users and document shares all point to `partners`, an external party can be given none of them. Each has one or more types of the organization's own list (`external_party_types`, Paramètres → Listes, one more list of `src/orgLists`). One type is the app's own, "Audit et vérification" (code `verifier`): a project names its third-party verifier, optionally and whatever its kind, in `projects.verifier_id`, among the external parties that have it. The database keeps the rules: a project's verifier is an external party of its organization with that type; one that verifies projects keeps the type and cannot be deleted until the projects name another one, or none. Documents can be filed under an external party. The migration moved the partners whose only type was "Audit et vérification", in no project, without portal users and with nothing shared, to the external parties under the same id, and removed that partner type from the organizations where nothing used it any more (it is no longer a default). `supabase/tests/023_external_parties.sql` checks the rules. Its incentives follow the program's guide: the adoption incentive (1 500 $ by default) is paid each year in which at least one of a farm's practices is eligible, whatever their number; the performance incentive (8 500 $) at the end, in proportion to the observed over the estimated reduction of the farm's practices in the project, as the workbook's total row computes it (`=8500*(réel/estimé)`), capped at the full amount; a practice answered "no" to "Admissibilité à l'incitatif de performance" is left out, an unanswered or pending one counts (`src/farmPractices/incentives.ts`; the guide's example gives 5 × 1 500 $ and 8 500 $ × 325 ÷ 350 = 7 893 $). A project often starts with preparation years (papers signed, plans made): `projects.incentives_start_year` (migration `20261129001000_incentives_start_year`, `src/projects/period.ts`) is the first year it counts. From that year run the follow-up columns, the adoption incentive (an earlier year is "NA" whatever its proof), the observed totals and a practice's default duration, so its estimated total; empty, the project counts from the year it starts. Changing the year, or the project's dates, moves the durations still at their default and recomputes the years' eligibility (`supabase/tests/024_incentives_start_year.sql`).

Each organization has its own catalogue of reduction practices (Paramètres), seeded with the guide's A1 … V6 for every new organization; "Restaurer" puts back deleted defaults. A practice used on a farm can be archived, not deleted. A farm follows practices once its "Pratiques de réduction" flag is yes or pending: each practice has a progress status, the columns of the program's sheet, a year-by-year follow-up, a thread of notes (edited by their author, or by admins and managers) and documents with versions. A practice filed under a project needs the farm to be enrolled in it (a composite foreign key); when the farm leaves, the practice stays, without project.

A farm can be handed over to another producer (Ferme → Transférer: a sale, the next generation, an incorporation, a lease, or a correction). `public.transfer_farm` records the handover (`farm_transfers`) and moves the farm: every table filed under a farm references it by `(farm_id, producer_id)` with ON UPDATE CASCADE, so its livestock, inputs, estimates, assessments, practices with their years and notes, documents with their versions and its project enrollments follow in one statement, and its projects keep it. Coming meetings at the farm go to the new producer; the producer's own documents, contacts and other farms stay. Files stay where they were uploaded, and access to a document's files follows the document. The handover is in both producers' history, the farm lists its successive producers, the date, reason and notes can be corrected, and the latest handover can be undone (`public.undo_farm_transfer`).

The farm's Programme tab holds the dashboard sheet's columns (coop, client type, expert advisors, comments) and its carbon assessments: the reference, then one row per project year, ready to fill and each compared with the reference, with its GHG reports (attaching one marks the report as delivered). Its two questions are answered with one click: the decarbonization plan (its document attached there), and "Pratiques de réduction". As in the workbook, the farm's practices are only followed once that answer is yes or pending: answering yes opens the choice of practices (the catalogue as cards to tick, for a project), and the farm's Pratiques tab only shows then.

The workbook's rules are applied, not typed (migration `20261123230600_program_rules`): eligibility for a year's adoption incentive follows from the proof and the advisor's verification (NA before the practice is in place, recomputed when its implementation year changes); an actual implementation year makes a practice implemented and a verification makes it verified; "Champs" and "Superficie" only apply to practices done in the fields (`practices.scope`); a practice's duration defaults to the end of its project. Documents have three more categories: GHG report, decarbonization plan, proof of adoption; attaching a proof to a year files it under that year (`documents.year`, whatever its date) and marks it received.

"Suivi du programme" shows both sheets live over every farm, for one project or all, in three views: "Vue simple" by default (a table with aligned columns, one line per farm or practice with only what is needed to follow it; a farm's line opens onto the rest of its row, a practice opens over the page; `src/tracking/SimpleView.tsx`, `src/farmPractices/PracticesTable.tsx`, parts in `src/common/DataTable.tsx`), "Vue détaillée" (every field in cards) and "Vue Excel" (the workbook's wide table). The practices of a project, a farm and a producer use the same table by default, grouped by farm (or project) with its totals and incentives, the cards staying as the detailed view. "Exporter pour Excel" writes a real .xlsx shaped like plateforme.xlsx: its three sheets, titles, column widths, frozen columns, drop-down lists and Excel tables in the same table style (TableStyleMedium21) on the workbook's own theme, so Excel shows the same colours (`src/lib/xlsx.ts`, no library; `src/tracking/workbook.ts`). The "Guide" page explains every column of the workbook: where it is in the platform, what it says, why it is there, its choices, the incentives with the worked example, and the legend.

The overview (Vue d'ensemble) tells the program from the same lists (`src/dashboard/figures.ts`). The program is every project that is not cancelled, and its farms are the farms enrolled in them (withdrawals left out). It shows four figures: the participating farms; their reference emissions (each farm's latest reference assessment added up, the intensity over all the milk, and the change at the latest yearly assessment); the reductions observed against those estimated; and the incentives earned against the most the enrolled farms could earn. Reductions and incentives are computed project by project with the project page's rules, so the numbers match. Below come a card per project (time elapsed, reductions, incentives, who takes part), where the farms stand on the dashboard sheet's three yes / no / pending columns, what is waiting (assessments to enter, GHG reports, yearly follow-ups, proofs, verifications, each linking to the farm), the practices ranked by the yearly reduction they bring, and the coming meetings. A partner user sees the same page for their own projects.

What a partner does is also the organization's own list (Paramètres → Types de partenaire, migration `20261126170000_partner_types`), seeded with seven types (funder, advisory, cooperative, processor, government, research, other; "auditor" was one until auditors became external parties, and stays where a partner still has it), which keep their codes; a type an admin adds gets a `custom-…` code from the database, and codes never change. Admins rename and describe types, give them an emoji and a colour, add their own, reorder them and restore deleted defaults (`public.restore_default_partner_types`). A trigger accepts on a partner or a project role only codes of the organization's list; a type in use cannot be deleted, only archived (it stays where it is, but the pickers no longer offer it). A partner's form picks its types as tiles (emoji, name, what it means) that light up in the type's colour, two small tiles per row on a phone; project roles are coloured chips. A built-in type nobody renamed reads in the user's language; any other name is shown as written. Everyone of the organization reads the list, partner users included, so the portal names their roles (`src/partnerTypes`).

Three more lists work the same way (Paramètres → Listes, migration `20261126190100_organization_lists`, `src/orgLists`): client types (Lactascan, PAEF…), meeting types and document categories, seeded with the values the app had built in. Some values are the app's own (`system`): the program's document categories (GHG report, decarbonization plan, proof of adoption, which drive the program's rules), "other" (a document's default category) and the meeting type "out of office" (its participants are the people away); they keep their name, cannot be archived or deleted, and only their description, emoji, colour and place change. `public.restore_default_options(organization, list)` puts back deleted defaults. Client types are picked as tiles on the farm's Programme tab, and the Excel export's drop-down list follows the organization's list (the built-in ones keep the workbook's own wording).

A farm's productions are the same for every organization and follow the industry's classification, SCIAN / NAICS Canada 2022 (Statistics Canada): animal production (subsector 112: dairy 112120, beef 112110, hogs 112210, poultry and eggs 1123, sheep and goats 1124, other animals 1125/1129) and crops (111: grains and oilseeds 1111, vegetables 1112, fruits 1113, greenhouse and nursery 1114, maple syrup 111994, other crops 1119). Each tile of the farm form shows its code and, on hover, the official title. Migration `20261126190000_productions_scian` retired "horticulture", "mixed" and "other": a farm marked mixed or other took the productions its livestock shows, and one whose livestock says nothing keeps its old code, still shown.

`supabase/tests/006_partners_projects.sql`, `007_practices.sql`, `008_partner_role.sql`, `014_partner_types.sql`, `016_productions_scian.sql`, `017_organization_lists.sql` and `023_external_parties.sql` check these rules, the partner role included.

## Producer search

Ctrl K (⌘ K on a Mac), or the box in the top bar, opens a search palette ported from Corhexia Med's patient search (`src/search`). It finds producers by the words of their names, reference, business number, email, phone (bare digits match too), town, region or postal code, or by the name or town of one of their farms: every word must match, in any order, case and accents ignored. Names that start with what was typed come first, then names where every word starts a word, then other name matches, then matches found elsewhere (a farm, a town). A flag button filters by status.

Enter opens the profile, ⇧ Enter opens it in a new tab, and Ctrl/⌘ Enter plans a meeting with the producer. → or Tab lists that producer's actions: each farm, add a farm, documents, estimates, history, copy the email or phone. Actions a role cannot perform are not offered. With nothing typed, the six producers opened last come first. They are kept per user and organization in the browser's localStorage (only what a row shows, no email or phone) and checked against the database each time the palette opens.

`public.search_producers()` runs as the caller, so RLS decides what is found: an advisor finds only their producers. It stores nothing; the searched text is assembled per query, so producers get no extra column or trigger and their history only shows real changes (about 30 ms for 5,000 producers). It needs the `unaccent` extension, which its migration creates in `extensions` and grants to `authenticated`: the project's no-public-execute default would otherwise leave it uncallable. `supabase/tests/004_producer_search.sql` checks matching, order, paging and access.

## Interface

- Profiles (producers, farms, documents) are edited in place: the pencil on a card turns it into a form, saved on its own. There are no edit pages; only creation has a page.
- Every form is `common/Form.tsx` (react-admin's `Form` with the feedback below; no `SimpleForm`, which would hand its options to a `<div>`). When a save is refused, it does not just say "Le formulaire n'est pas valide": the page or dialog glides to the first field to fix, which pulses red and takes the cursor (not on a phone, where the keyboard would cover the page); every field to fix is red with its reason; the cards holding one are outlined in red; and `FormErrorSummary`, next to the buttons, names the fields left to fix, each a link to its field, until they are fixed. A form without a summary names them in the notification. Fields are found by react-admin's `ra-input-<source>` class: a custom input puts it on its root (with `data-label` when its label is not a `<label>`).
- Numbers are typed as text (`common/DecimalInput.tsx`): comma or point, an emptied field stays empty, letters are ignored.
- A record a form lacks is created from the picker that lacks it, without leaving the form (`src/quickCreate`): the picker's list ends with "Créer « … »" (the name typed) or "Nouveau partenaire", and a link sits under the field. It opens a dialog over the form, with the name and the few fields that matter (the rest of the page under "Plus de détails"), and the new record is picked as soon as it is saved; the form behind keeps everything. Partners, producers, farms and external parties, wherever one is picked: a project's partners, farms and verifier (creation page and "add" dialogs), a new farm's producer, a handover's new producer, a meeting's producer and farm, a document's links, a partner user's partner. In a project's farm picker a new producer goes on with their farm in the same dialog (a project enrols farms), several with the "add another" switch, and a producer without a farm gets one from their card. Offered only to those who may create the record (`useCanAccess`), and not where a picker is limited to a project's own farms or partners. The dialog warns when the name already exists (pickers hide what is inactive or already taken), asks before dropping what was typed, and its form is its own (record, resource, submit): saving it never saves the form behind. A new picker of one of these records should offer the same: `withCreateOption` / `CreateOptionLine` / `CreateLink` / `useCreated` from `quickCreate/createOption.tsx` and the record's `…QuickCreate` dialog.
- Years are picked, never typed (`common/YearInput.tsx`: `YearInput` in react-admin forms, `YearPicker` outside them, e.g. the upload dialog): a small scrolling grid of tiles, five years per row (2030–2034), twenty years back and ahead plus the saved year if it falls outside. It opens on the saved year, or on this year (outlined) when empty; arrows move, typing "2031" jumps to it, Enter picks; the cross empties an optional year.
- Addresses (producers, partners, farms) share one set of fields (`src/address`), country first: every country, named by the browser in the app's language (`Intl.DisplayNames`), Canada, the United States and France on top. For Canada it suggests the provinces and about 4,800 municipalities (Québec's from the MAMH's Répertoire des municipalités, the rest from Statistics Canada's 2021 census subdivisions); picking a municipality or typing a postal code fills in the province, "st-hyacinthe" or "qc" become "Saint-Hyacinthe" and "Québec", and postal codes are checked and written "A1A 1A1" (ZIP codes for the United States, five digits for France). The list is a hashed JSON file fetched the first time a Canadian address form opens; `node scripts/municipalities.mjs` rebuilds it from the sources. The columns are unchanged: `country_code`, `region` (the province's name), `city`, `postal_code`.
- The top bar has the producer search and the notifications bell (polled every minute); there is no refresh button. The user menu leads to Paramètres.
- Paramètres (`src/settings`) is for everyone, partner users included, in tabs kept in the address (`?tab=`): Préférences (language, theme), Mon compte (who is signed in, change the password); admins (`settings.manage`) also get Partage des documents and Pratiques de réduction.
- Icons are a two-tone family ported from Corhexia Med (`src/icons`, strokes in `styles/app.css`), one colour pair per area.
- Six themes, picked per device in Paramètres > Préférences: Forêt (the original green), Érable, Fleuve, Blé, Ardoise and Nuit (dark). Each is one set of colours in `src/themes/palettes.ts`; `theme.ts` builds the MUI theme from it and writes every colour as a `--app-*` CSS variable, which `tokens` points to, so components follow a change without reloading. Mix tokens with `tint()` / `areaTint()` (CSS `color-mix`), never with `alpha()` or a hex suffix. The choice is kept in localStorage (`plateforme-carbone.theme`), apart from react-admin's store, which signing out empties. Excel exports keep the workbook's own colours whatever the theme.
- The calendar is the factory app's react-big-calendar setup (`src/calendar`, `Calendar.css`), with farm event types. Links like `/calendar?event=<id>` open an event; `/calendar?producer=<id>` opens a new one for that producer.
- Phones get a layout of their own (`src/compact`, `src/layout/compact`, ported from Corhexia Med's compact mode): below 900 px, `<html data-compact>` is set and `useCompact()` is true, so CSS (`COMPACT_SEL`) and components switch together. There is no sidebar: a bottom bar (Accueil, Producteurs, Fermes, Calendrier, Plus; for partner users Accueil, Calendrier, Documents, Plus) and a "Plus" sheet with every page of the menu, the computer layout switch and sign-out. The top bar has a back arrow on inner pages. Nothing scrolls sideways: a record's tabs become tiles that wrap (`SectionTiles`), banners shrink, lists and tables become one line per item with their details underneath (`PhoneList`/`PhoneRow` in `common/DataTable.tsx`), filters move into a bottom sheet (`PhoneFilterBar`), dialogs fill the screen with their buttons kept at the bottom, the week view and the Excel view are left to computers. The overview fits in about two screens: its four figures are small tiles, two by two, and a tap opens one across the width while the three others glide into a row beside it (`src/dashboard/KeyFigures.tsx`, `src/compact/motion.ts`; still when the device asks for less motion); projects and to-dos are lines that open in place, the next three meetings and the top three practices show, the rest is one tap away. Documents: "Prendre une photo" opens the camera from the upload dialog (photos taken in a row are added together), every line has a download button, a document's page has Ouvrir / Télécharger / Partager (the phone's share sheet, with the file), PDFs open in the phone's own viewer, photos swipe. "Affichage ordinateur" (the Plus sheet, or Paramètres > Préférences) shows the computer layout on that device (localStorage `plateforme-carbone.layout`); a button floats to come back. Installed from the browser ("Add to Home Screen"), the app opens full screen with its own icon (`public/manifest.webmanifest`, `public/icons`).

## Code layout

```
src/
  App.tsx              resources, routes and providers
  providers/           Supabase data provider, auth provider, access cache
  i18n/                fr.ts (default), en.ts
  theme.ts, styles/    MUI theme built from the active theme, colour tokens (CSS variables); global CSS (icon classes)
  themes/              the six colour themes, the device's choice, the picker (Paramètres > Préférences)
  icons/               two-tone icon family
  layout/              top bar (search, bell), user menu, side menu, the menu's model (navModel); compact/: the phone's bars and "Plus" sheet
  compact/             the phone layout: when it is on (layoutMode, useCompact), bottom sheets, section tiles, swipe
  search/              producer search palette (Ctrl K), recently viewed
  dashboard/           overview page
  producers/ farms/ livestock/ documents/ photos/
  partners/            partner list (cards), profile with logo, creation
  externalParties/     external parties (outside organizations that are not partners): list, page, creation, their types, the project's verifier field
  projects/            project list (partner and producer bubbles), page, creation with its partners (none for a démarche volontaire) and farms, the kind (ProjectKind)
  practices/           practice catalogue (chip, settings editor)
  orgLists/            the organization's lists (partner, client and meeting types, document categories): hook, chips, tile picker, Paramètres → Listes editor
  partnerTypes/        partner-type wrappers over orgLists for the partner screens
  farmPractices/       a farm's practices: summary cards, practice dialog (progress; tabs for years, details, notes, documents), incentives
  program/             a farm's programme tab (dashboard columns, carbon assessments), a producer's projects
  settings/            Paramètres: preferences, account, organization settings (tabs)
  guide/               the program guide (the workbook's columns explained)
  tracking/            the workbook's sheets, organized by farm or as in Excel, and the .xlsx export
  estimates/           estimate page, formulas, shared breakdown with tooltips
  calculator/          quick estimator
  calendar/            team calendar
  notifications/       the bell
  history/             change history wording and timeline
  common/              section cards, in-place editing, number inputs, fields
  quickCreate/         creating a partner, producer, farm or external party from a picker, over the form that needs it (dialog, forms, the pickers' "create" line)
  address/             address fields: countries, provinces and states, Canadian municipalities, postal codes
  domain.ts            codes shared with the database CHECK constraints
```
