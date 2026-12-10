#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PARTS="$ROOT/.zora-upload/parts"
ARCHIVE="$ROOT/zora-source.tar.xz"
count=$(find "$PARTS" -maxdepth 1 -type f -name 'part*.b64' | wc -l | tr -d ' ')
if [ "$count" != "12" ]; then
  echo "Expected 12 archive parts, found $count. Re-clone the repository." >&2
  exit 1
fi
cat "$PARTS"/part*.b64 | tr -d '\r\n' | base64 -d > "$ARCHIVE"
tar -xJf "$ARCHIVE" -C "$ROOT"
rm -f "$ARCHIVE"
echo "Zora source restored. Next run: npm install && npm run dev"
