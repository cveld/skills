#!/usr/bin/env bash
# Install a skill from this repo into the local Claude Code skills directory.
#
# Usage (from a local clone):
#   ./skills.sh <skill-name>
#
# Usage (oneliner, no clone needed):
#   curl -fsSL https://raw.githubusercontent.com/cveld/skills/main/skills.sh | bash -s -- <skill-name>
#
# The target directory defaults to ~/.claude/skills and can be overridden with
# the CLAUDE_SKILLS_DIR environment variable.

set -euo pipefail

REPO="https://github.com/cveld/skills.git"
SKILLS_DIR="${CLAUDE_SKILLS_DIR:-$HOME/.claude/skills}"
skill="${1:?Usage: skills.sh <skill-name>}"

local_source="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" && pwd)/skills/$skill"

if [ -d "$local_source" ]; then
  source_dir="$local_source"
else
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
  git clone --depth 1 "$REPO" "$tmp" >/dev/null
  source_dir="$tmp/skills/$skill"
fi

if [ ! -d "$source_dir" ]; then
  echo "Unknown skill: $skill" >&2
  exit 1
fi

mkdir -p "$SKILLS_DIR"
rm -rf "$SKILLS_DIR/$skill"
cp -r "$source_dir" "$SKILLS_DIR/$skill"
echo "Installed '$skill' to $SKILLS_DIR/$skill"
