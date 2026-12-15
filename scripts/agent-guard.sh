#!/bin/sh
# Blocks agent tool calls that touch real secret files (.env, .env.local, *.pem).
# Used as a Kiro PreToolUse hook (exit 2 = block). Reads the tool call JSON on stdin.
# Allowed: .env.example / .env.sample / .env.template.
input=$(cat)
hit=$(printf '%s' "$input" \
  | grep -oE '(^|[^A-Za-z0-9_])(\.env(\.[A-Za-z0-9_-]+)*|[A-Za-z0-9_./-]+\.pem)' \
  | sed -E 's/^[^.A-Za-z0-9_]//' \
  | grep -vE '^\.env\.(example|sample|template)$' \
  | head -n 1)
if [ -n "$hit" ]; then
  echo "Blocked: tool call references secret file '$hit'. Use .env.example for variable names (AGENTS.md section 5)." >&2
  exit 2
fi
exit 0
