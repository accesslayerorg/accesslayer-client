#!/usr/bin/env sh
# Runs the unused-code checker (knip) for CI (#1561).
#
# Before KNIP_ENFORCE_FROM (YYYY-MM-DD, UTC) findings are printed as a
# warning and the step passes (report mode). From that date on, any finding
# that knip.jsonc treats as an error fails the step (enforce mode).
#
# Usage: sh ./scripts/knip-ci.sh [extra knip arguments]

ENFORCE_FROM="${KNIP_ENFORCE_FROM:-}"

if [ -z "$ENFORCE_FROM" ]; then
   echo "KNIP_ENFORCE_FROM is not set; running knip in enforce mode."
   exec pnpm exec knip "$@"
fi

if ! echo "$ENFORCE_FROM" | grep -Eq '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'; then
   echo "KNIP_ENFORCE_FROM must look like YYYY-MM-DD, got: $ENFORCE_FROM"
   exit 2
fi

TODAY=$(date -u +%Y%m%d)
ENFORCE_DAY=$(echo "$ENFORCE_FROM" | tr -d '-')

pnpm exec knip "$@"
STATUS=$?

if [ "$STATUS" -eq 0 ]; then
   exit 0
fi

if [ "$TODAY" -lt "$ENFORCE_DAY" ]; then
   echo "::warning title=Unused code (knip)::knip reported unused files or dependencies. This becomes a CI failure on $ENFORCE_FROM. See docs/unused-code-checker.md."
   exit 0
fi

echo "knip found unused files or dependencies (enforced since $ENFORCE_FROM). See docs/unused-code-checker.md."
exit "$STATUS"
