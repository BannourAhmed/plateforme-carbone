# Console des opérateurs

The operator console of Plateforme Carbone: a separate site, hosted on its own,
for the people who run the platform for every organization. Create an
organization and its first admin; for any account, reset the authenticator of a
lost or new phone, send a password e-mail, give a temporary password, sign it
out everywhere, change a role or disable a membership; read the journal of
every operator action.

```sh
pnpm console           # from the repository root: http://localhost:5190
pnpm console:package   # plateforme-carbone-console.zip, to upload like the platform
```

It reads the repository's `.env.local` (same Supabase project) and imports the
platform's sign-in steps, theme and messages from `src/` as `@app/…`. The
database side is `supabase/migrations/20261126180000_operator_console.sql`;
operators are added with `supabase/seed/operator.sql`. Details, settings and
Supabase redirect URLs: the "Operator console" section of the root README.
