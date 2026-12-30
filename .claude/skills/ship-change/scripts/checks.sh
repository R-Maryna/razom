#!/usr/bin/env bash
# Runs the same checks as CI (.github/workflows/ci.yml).
# The database and sign-in tests need a local Supabase (npm run db:start). Without it they are NOT RUN, and
# the result is not a pass.
# Exit code: 0 all passed, 1 something failed, 2 cannot start, 3 passed but incomplete.
set -uo pipefail
cd "$(dirname "$0")/../../../.."

[ -d node_modules ] || { echo "Run npm ci first."; exit 2; }

# Next also reads .env files, but never over a variable that is set. Set everything
# that could point the build or the tests at the real site or its database.
export NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY= NEXT_PUBLIC_APP_URL=
export NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=false APP_SITE_URL= APP_ALLOW_INDEXING=false
export NEXT_DIST_DIR= NEXT_TELEMETRY_DISABLED=1

[ -z "${PW_CHROMIUM_PATH:-}" ] && [ -x /opt/pw-browsers/chromium ] && export PW_CHROMIUM_PATH=/opt/pw-browsers/chromium

# Prints why the database tests cannot run, or nothing when they can.
database_problem() {
  local url applied newest
  url=$(npx --no-install supabase status -o env 2>/dev/null | sed -nE 's/^API_URL="?([^"]*)"?$/\1/p')
  case "$url" in
    http://127.0.0.1:*|http://localhost:*) ;;
    *) echo "no local Supabase: npm run db:start, then npm run db:settlements"; return ;;
  esac
  local_sql() { docker exec -i supabase_db_razom psql -U postgres -d postgres -v ON_ERROR_STOP=1 -qtA -c "$1" 2>/dev/null; }
  applied=$(local_sql "select max(version) from supabase_migrations.schema_migrations")
  newest=$(ls supabase/migrations | sed -nE 's/^([0-9]+)_.*\.sql$/\1/p' | sort | tail -1)
  if [[ "$applied" > "$newest" ]]; then
    echo "the local database has a migration this branch lacks: use that branch, or ask before npm run db:reset, which erases local data"; return
  fi
  [ "$applied" = "$newest" ] || { echo "the local database is missing this branch's newest migration: npx supabase migration up"; return; }
  [ "$(local_sql "select count(*) > 1000 from public.settlements")" = t ] || echo "the settlements list is missing: npm run db:settlements"
}
db_problem=$(database_problem)

logs=$(mktemp -d)
failed=0
names=() pids=()
start() { local name=$1; shift; "$@" >"$logs/$name.log" 2>&1 & names+=("$name"); pids+=($!); }
finish() {
  local i
  for i in "${!pids[@]}"; do
    if wait "${pids[$i]}"; then echo "PASS ${names[$i]}"
    else echo "FAIL ${names[$i]} (all of it: $logs/${names[$i]}.log)"; tail -40 "$logs/${names[$i]}.log"; failed=1; fi
  done
  names=() pids=()
}

start build npm run build
start lint npm run lint
# CI=1: Vitest then fails on a leftover .only, as it does in CI.
start unit env CI=1 npm test
[ -n "$db_problem" ] || start database env CI=1 bash -c 'npm run db:check && npm run test:db'
finish
# After the build, because both write the route types.
start typecheck npm run typecheck
finish
[ $failed = 0 ] || exit 1

# Each has its own port and build folder. The sign-in tests use a production build.
start browser-guest npm run test:e2e -- --forbid-only --trace off --output test-results/guest
[ -n "$db_problem" ] || start browser-sign-in env E2E_PROD=1 npm run test:auth -- --forbid-only --trace off --output test-results/sign-in
finish

grep -hE "^ +[0-9]+ (passed|failed|skipped|flaky)|Tests +[0-9]" "$logs"/*.log
[ $failed = 0 ] || exit 1
if [ -n "$db_problem" ]; then
  echo "NOT RUN database, browser-sign-in ($db_problem)"
  exit 3
fi
