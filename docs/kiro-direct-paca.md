# Kiro Engineer directly through Paca's ACP bridge (no Orca)

This guide shows how to run the **Kiro Engineer** agent on your own machine, driven by Paca task
automations through the local `paca-acp-bridge`. Orca is not involved.

Placeholders used below: `<project-id>`, `<agent-id>`, `<bridge-token>`, `<paca-url>`,
`<project-checkout>`. Replace them with your own values and never commit real ones.

## 1. Architecture

```
Paca task automation (status -> Todo, tag kiro)
        |  trigger_ai_agent
        v
Kiro Engineer (ACP agent member in Paca)
        |  websocket, outbound from your machine
        v
paca-acp-bridge  (runs on your machine, fixed workspace)
        |  stdio (ACP)
        v
kiro-cli acp --agent-engine v3   ->  Paca MCP server  ->  Paca tasks/docs
```

The bridge connects outward to Paca, so no inbound port is opened on your machine.

## 2. Prerequisites

- Kiro CLI installed (`kiro-cli --version`) and authenticated with `KIRO_API_KEY`. Keep the key in
  your shell profile or a protected file, never in the repository.
- Node.js is **not** required for a custom ACP agent. (This repo still needs Node >= 22 and pnpm
  to run its own quality gates, see `AGENTS.md`.)
- The Paca MCP server is configured in the local Kiro CLI (user-level
  `~/.kiro/settings/mcp.json` or the workspace `.kiro/settings/mcp.json`), using the Paca agent MCP
  key from step 3. Do not paste that key into docs, commits or task comments.
- `git` and `gh` (authenticated with `gh auth login`) in the `PATH` of the bridge process, plus
  `corepack` for `corepack pnpm`.

## 3. Create the agent in Paca

In the Paca project settings, add an agent member:

| Field    | Value                                                                  |
| -------- | ---------------------------------------------------------------------- |
| Name     | Kiro Engineer                                                          |
| Type     | `acp`                                                                  |
| Provider | `custom`                                                               |
| Command  | `kiro-cli acp --agent-engine v3`                                       |
| MCP key  | the Paca agent MCP key generated for this agent (store it as a secret) |

Launchd and other background runners often have a minimal `PATH`. If the bridge cannot find the
command, use the full path, for example the output of `command -v kiro-cli`.

Note the agent id (`<agent-id>`) shown for the member.

## 4. Install the bridge and create a bridge token

1. Download `paca-acp-bridge` from the official Paca release page for your platform, make it
   executable and put it on your `PATH`:

   ```bash
   chmod +x paca-acp-bridge
   mv paca-acp-bridge ~/.local/bin/
   paca-acp-bridge --help
   ```

2. In Paca, open the agent and generate an **agent bridge token** (`<bridge-token>`). It is shown
   once. Save it to a file readable only by you:

   ```bash
   mkdir -p ~/.config/paca
   umask 077
   printf '%s' '<bridge-token>' > ~/.config/paca/kiro-bridge.token
   ```

## 5. Run the bridge

Use a dedicated checkout of the project. The bridge workspace is fixed and the agent works in it.

```bash
git clone <repo-url> <project-checkout>

export KIRO_API_KEY=...   # from your secret store, do not type it into shared shells or scripts
paca-acp-bridge run \
  --agent-id <agent-id> \
  --token "$(cat ~/.config/paca/kiro-bridge.token)" \
  --server <paca-url> \
  --workspace <project-checkout>
```

### Keep it running on macOS (LaunchAgent)

Put the secrets in a mode-600 wrapper script so they never appear on a command line or in the
plist. Create `~/.config/paca/run-kiro-bridge.sh`:

```bash
#!/bin/zsh
# chmod 700 this file. It reads secrets from files only you can read.
export KIRO_API_KEY="$(cat ~/.config/paca/kiro-api-key)"
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
exec paca-acp-bridge run \
  --agent-id <agent-id> \
  --token "$(cat ~/.config/paca/kiro-bridge.token)" \
  --server <paca-url> \
  --workspace <project-checkout>
```

Create `~/Library/LaunchAgents/dev.paca.kiro-bridge.plist`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>dev.paca.kiro-bridge</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/zsh</string>
    <string>-c</string>
    <string>$HOME/.config/paca/run-kiro-bridge.sh</string>
  </array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>/tmp/paca-kiro-bridge.log</string>
  <key>StandardErrorPath</key><string>/tmp/paca-kiro-bridge.log</string>
</dict>
</plist>
```

```bash
chmod 700 ~/.config/paca/run-kiro-bridge.sh
chmod 600 ~/.config/paca/kiro-api-key ~/.config/paca/kiro-bridge.token
launchctl load ~/Library/LaunchAgents/dev.paca.kiro-bridge.plist
launchctl list | grep kiro-bridge
```

Stop it with `launchctl unload ~/Library/LaunchAgents/dev.paca.kiro-bridge.plist`.

A simple alternative without launchd:

```bash
nohup ~/.config/paca/run-kiro-bridge.sh > /tmp/paca-kiro-bridge.log 2>&1 &
```

## 6. Paca automation

Create an automation in project `<project-id>`:

- **Trigger:** task status becomes `Todo`
- **Condition:** tags contain `kiro`
- **Action:** `trigger_ai_agent` to the **Kiro Engineer** member

Recommended message:

```text
Task is in Todo and has the tag kiro. You are Kiro Engineer, running directly through Paca's local
ACP bridge without Orca. Use the Paca MCP tools with project ID <project-id> to read this task, its
comments, acceptance criteria and linked docs before coding. Move the task to In Progress first.
Work only in your bridge workspace git checkout: run `git fetch origin`, start a fresh branch from
`origin/main` for this task, read AGENTS.md, implement the task end-to-end, add or update tests,
and run the project quality gates with `corepack pnpm`. Commit with a Conventional Commit, push the
branch and open a pull request with `gh`. Post a concise comment on the task with the summary, PR
link and test evidence, then move the task to Review. Never merge the PR and never set the task to
Done. Never print or commit API keys, tokens, .env contents or MCP configuration values. If blocked,
comment exactly what you need and stop.
```

## 7. Typical flow

1. Someone moves a task tagged `kiro` to **Todo**.
2. The automation starts Kiro Engineer; the bridge launches `kiro-cli acp` in `<project-checkout>`.
3. The agent reads the task, moves it to **In Progress**, and runs `git fetch origin`.
4. It creates a branch from `origin/main`, implements, tests, and runs `corepack pnpm typecheck`,
   `lint`, `test`, `build`.
5. It commits, pushes, opens a PR with `gh`, comments on the task and moves it to **Review**.
6. The Code Reviewer reviews the work and moves the task to **Done** if accepted. It does not merge
   the PR; a human decides when to merge.

The bridge workspace is a single fixed checkout shared by every task. The agent must therefore
create a **fresh branch per task** from `origin/main` and never reuse another task's branch. Run
one task at a time per bridge.

## 8. Troubleshooting

| Symptom                                              | Check                                                                                                                                                                               |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bridge_offline` or agent shows not connected        | Is the bridge process running (`launchctl list`, `ps aux \| grep paca-acp-bridge`)? Are `--agent-id` and `--server` correct, and can the machine reach `<paca-url>`? Read the log.  |
| Authentication or 401 errors from the bridge         | The bridge token was rotated or revoked. Generate a new token in Paca, update `~/.config/paca/kiro-bridge.token`, restart the bridge. Old tokens stop working at once.              |
| Agent starts then exits, Kiro login errors           | `KIRO_API_KEY` is missing in the bridge process environment. Launchd does not read your shell profile; export it in the wrapper script.                                             |
| Agent cannot see Paca tools (missing Kiro MCP config) | The Paca MCP server is not configured for `kiro-cli`, or the key is wrong. Check the MCP config file (do not print its values) and restart the bridge.                              |
| Command not found                                    | Use the full path in the agent command and set `PATH` in the wrapper script.                                                                                                        |
| Tool calls blocked or the agent waits for approval   | ACP sessions are non-interactive. Make sure the workspace is trusted by Kiro CLI and that your Kiro agent config allows the tools the flow needs.                                   |
| Agent refuses to branch or commits fail              | The checkout has uncommitted changes. Run `git status` in `<project-checkout>`; commit or discard leftovers from an earlier run, then retry. Keep the checkout clean between tasks. |
| Need more detail                                     | Read `/tmp/paca-kiro-bridge.log` (or the path you chose), and run the bridge in a terminal for live output.                                                                         |

## 9. Security notes

- Never commit `KIRO_API_KEY`, bridge tokens, the Paca MCP key, `.env` files or MCP config values.
  Do not paste them in task comments, PRs or chat.
- Store tokens and keys in files with mode `600`, in a directory only you can read. Rotate them if
  they might have leaked.
- Prefer files or a secret store over command-line arguments: arguments can be visible in process
  listings.
- The agent runs commands with your user's permissions. Point the bridge only at repositories you
  control and trust, and use a dedicated checkout.
- Do not weaken the repo's own protections (see `AGENTS.md` section 5) to make the agent work.
