#!/usr/bin/env bash
# Run the SQL tests in supabase/tests against the database named by PG*.
# Each test file wraps itself in a transaction and rolls back, so nothing stays.
set -euo pipefail
cd "$(dirname "$0")/.."

: "${PGHOST:?Set the PG* connection variables first (see README.md)}"

for file in supabase/tests/*.sql; do
    echo "== $(basename "$file")"
    psql -X -q -v ON_ERROR_STOP=1 -f "$file"
done
echo "all tests passed"
