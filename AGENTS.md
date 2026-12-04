# AGENTS.md

`README.md` is the project specification: business rules, API contract, code and testing rules. Read it before changing code; it is not loaded automatically.

## Tooling (mise)

Tools and tasks are defined in `mise.toml`. Run commands through mise so that they use the pinned tool versions.

First-time setup in a clone:

```sh
mise trust
mise install     # tools: pinned in `mise.toml`
mise run hooks   # Git hooks
```

| Command | Does |
| --- | --- |
| `mise run install` | Install npm dependencies. Not the same as `mise install`. |
| `mise run check` | Scan for secrets, check formatting, lint, type-check, test and build. Run before finishing a change. |
| `mise run typecheck` / `test` / `build` | Single checks |
| `mise run test:e2e` | Build, then run the Playwright browser tests in `e2e/` against the real server. Part of `check`; installs Chromium first. |
| `mise run format` | Format code. Fixes `check:format` failures. |
| `mise run generate` | Regenerate `openapi.yaml` and code after changing `spec/` |
| `mise run check:generated` | Fail if generated code does not match `spec/`. Stage regenerated files first. |

Tasks install npm dependencies themselves when needed. `mise tasks` lists all tasks.

Run other tools as `mise x -- <command>`, e.g. `mise x -- npm install <package> -w frontend`.

Run one test file, or one test by name:

```sh
mise x -- node --test backend/src/app.test.ts
mise x -- node --test --test-name-pattern="reports ok" backend/src/app.test.ts
```

Run one e2e spec (after `mise run build`): `mise x -- npx playwright test <file> -c e2e`.

### Generated files

Written by tools and committed. Change the source, then regenerate; hand edits are overwritten.

| Path | Source | Regenerate with |
| --- | --- | --- |
| `spec/openapi.yaml`, `backend/src/generated/`, `frontend/src/generated/` | `spec/*.tsp` | `mise run generate` (then `mise run check:generated`) |
| `CHANGELOG.md`, `.release-please-manifest.json`, the root `package.json` version | Conventional Commits on `main` | release-please's release PR |

### Adding an API operation

1. Define it in `spec/main.tsp` with an explicit `@operationId`.
2. `mise run generate`. Type checking now fails until a handler exists.
3. Add the controller and register it in `serviceHandlers` in `backend/src/app.ts`. Routes and validation come from `openapi.yaml`.
4. Frontend: use the regenerated options from `frontend/src/generated/@tanstack/react-query.gen.ts`.

### Backend folders

`.dependency-cruiser.cjs` enforces the architecture by folder in `backend/src/`: `controllers/`, `use-cases/`, `repositories/`, `domain/` (shared types, errors and pure logic), `generated/`. Other folders fail the check.

### Dev servers

Use daemons: they run in the background and `start` returns once the servers are ready. `mise run dev` blocks the terminal and uses the same ports; do not use it.

| Command | Does |
| --- | --- |
| `mise daemons start [name]` | Start `backend` (port 3000) and `frontend` (port 5173) |
| `mise daemons ls --json` | Show state |
| `mise daemons logs <name>` | Show logs |
| `mise daemons restart <name>` | Restart |
| `mise daemons stop` | Stop all. Do this when finished. |

Use `localhost`, not `127.0.0.1`, for the frontend: Vite may listen on IPv6 only.

### Git hooks

hk (`hk.pkl`) runs `mise run check:commit` on commit, `mise run check:generated` and `mise run check` on push, against the working tree, unstaged changes included. Fix failures; do not bypass hooks with `--no-verify` or `HK=0`. Tests, the build and `lint:unused` run only on push, so a commit can pass and its push fail.

Do not disable a check to get a change through. An exception covers one path and one rule, states the reason and needs the user's approval.

Hooks, agents and CI must call mise tasks, so that each check is defined once.

The hk version must be the same in `mise.toml` and `hk.pkl`. Commit `mise.lock` with version changes.

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/): `type(scope): subject`. Older history does not follow this; do not copy its style.

- Types: `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `build` (dependencies, mise, bundling), `ci` (GitHub Actions), `chore` (linters, hooks, other config).
- Scopes: `spec`, `backend`, `frontend`. Omit if none or several apply.
- A `spec/` change and the code regenerated from it go in one commit, with scope `spec`. Include any backend change needed to type-check, e.g. the handler for a new operation.
- Subject: imperative, lowercase first word, no period. Header at most 72 characters.
- Body: optional. Say why, not what.
- Footer: a commit that implements a ticket ends with `Refs: #<n>` for each ticket it works on, e.g. `Refs: #14`. Not in the header.

## Agent skills

### Issue tracker

GitHub Issues through the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
