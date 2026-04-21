#!/usr/bin/env bash
set -euo pipefail

# Copies the two video-analyze skills into the user's global Claude Code
# skills directory (~/.claude/skills/) so they are available across all
# sessions, not only inside this repo.

SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEST_DIR="${HOME}/.claude/skills"

mkdir -p "$DEST_DIR"

for skill in video-analyze-local video-analyze-gemini; do
  src="$SRC_DIR/$skill"
  dest="$DEST_DIR/$skill"
  if [ ! -d "$src" ]; then
    echo "skip: $src not found" >&2
    continue
  fi
  mkdir -p "$dest"
  cp "$src/SKILL.md" "$dest/SKILL.md"
  echo "installed: $dest/SKILL.md"
done

echo
echo "Done. Restart your Claude Code session so the skills get indexed."
