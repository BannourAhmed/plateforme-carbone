# Source this file (do not run it) to point psql and the db:* scripts at the
# project's LIVE database:
#
#     ( . scripts/db-live-env.sh && pnpm db:test )
#
# The address comes from .env.local (VITE_SUPABASE_URL). The password comes
# from the macOS Keychain, item "plateforme-carbone-db": it is in no file.
# To store it, or to replace it after changing it in the Supabase dashboard:
#
#     security add-generic-password -U -s plateforme-carbone-db -a postgres -w
#
# (the command asks for the password and does not show it). The connection is
# always encrypted (PGSSLMODE=require). PGHOST, PGPORT, PGUSER and PGDATABASE
# set beforehand are kept, for the session pooler on an IPv4-only network.

# Where this file is, whichever shell sources it and from wherever.
if [ -n "${BASH_SOURCE:-}" ]; then
    _pc_self=${BASH_SOURCE[0]}
elif [ -n "${ZSH_VERSION:-}" ]; then
    eval '_pc_self=${(%):-%x}'
else
    _pc_self=$0
fi
_pc_root=$(cd "$(dirname "$_pc_self")/.." && pwd)

_pc_ref=$(sed -n 's#^VITE_SUPABASE_URL=https://\([a-z0-9]*\)\.supabase\.co.*#\1#p' "$_pc_root/.env.local" 2>/dev/null)
if [ -z "$_pc_ref" ] && [ -z "${PGHOST:-}" ]; then
    echo "db-live-env: VITE_SUPABASE_URL was not found in $_pc_root/.env.local" >&2
    unset _pc_self _pc_root _pc_ref
    return 1 2>/dev/null || exit 1
fi

if ! _pc_password=$(security find-generic-password -s plateforme-carbone-db -a postgres -w 2>/dev/null) || [ -z "$_pc_password" ]; then
    echo "db-live-env: no password in the Keychain (item plateforme-carbone-db): see the top of scripts/db-live-env.sh" >&2
    unset _pc_self _pc_root _pc_ref _pc_password
    return 1 2>/dev/null || exit 1
fi

export PGHOST="${PGHOST:-db.$_pc_ref.supabase.co}"
export PGPORT="${PGPORT:-5432}"
export PGUSER="${PGUSER:-postgres}"
export PGDATABASE="${PGDATABASE:-postgres}"
export PGSSLMODE=require
export PGPASSWORD="$_pc_password"
unset _pc_self _pc_root _pc_ref _pc_password
