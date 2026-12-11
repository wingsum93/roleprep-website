#!/bin/sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$ROOT"
if [ -f .env ]; then
  set -a
  . ./.env
  set +a
fi
# Keep existing .env database paths relative to the repository root.
case "${ROLEPREP_DB:-.sqlite/roleprep.db}" in
  /*|:memory:) ;;
  *) ROLEPREP_DB="$ROOT/${ROLEPREP_DB:-.sqlite/roleprep.db}"; export ROLEPREP_DB ;;
esac
exec go -C "$ROOT/backend" run ./cmd/api
