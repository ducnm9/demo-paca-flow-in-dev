# Playbooks

Step-by-step checklists for recurring changes. Written for any AI agent or human. Each one lists
the files to touch, in order, and how to verify. They describe what the code does **today**; if the
code and a playbook disagree, trust the code and fix the playbook.

| I want to...                             | Playbook                                               |
| ---------------------------------------- | ------------------------------------------------------ |
| Add a backend domain (endpoints + logic) | [add-api-module.md](add-api-module.md)                 |
| Change the database schema               | [change-database-schema.md](change-database-schema.md) |
| Add or change an environment variable    | [add-env-var.md](add-env-var.md)                       |
| Add a background job or periodic sweep   | [add-background-job.md](add-background-job.md)         |
| Add a screen or API call in the web app  | [add-web-feature.md](add-web-feature.md)               |

Every playbook ends with the same gate (from `AGENTS.md`):

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```
