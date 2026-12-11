# RolePrep

A personal interview preparation website: role → preparation ideas → questions → saved Cantonese reference answers.

**Go backend · React/TypeScript frontend · SQLite · OpenAPI-generated client**

## Run locally

Requirements: Go 1.26+, Node.js 24+, npm, and a C compiler for SQLite's Go driver (Xcode Command Line Tools on macOS, build-essential on Linux).

```sh
npm ci
npm run setup
npm run dev
```

Open http://127.0.0.1:5173. This starts Vite and the Go API together, with frontend
hot reload and backend auto-restart. Vite proxies `/api` to port 8080. Press
Ctrl+C to stop both, or run `npm run dev:stop` from another terminal. Use
`npm run dev:web` only when you want to run Vite separately.

For a single-server production build:

```sh
npm run build
npm run server
```

Open http://127.0.0.1:8080. Go serves the built React app, supports direct page URLs, and exposes the contract at `/openapi.json`.

`npm run setup` creates a private `.env` without overwriting an existing file. The server script loads it. Local SQLite databases are stored in the ignored `.sqlite/` folder, which is created automatically. Keep `ROLEPREP_ENCRYPTION_KEY` unchanged to decrypt saved API keys; back up it and `.sqlite/roleprep.db` together while the server is stopped. Missing/invalid encryption configuration stops startup rather than silently storing plaintext.

For an existing installation using `data/roleprep.db`, stop the server, move the database and any matching `-wal`/`-shm` files into `.sqlite/`, and set `ROLEPREP_DB=.sqlite/roleprep.db` in `.env` before restarting. Keep the existing encryption key.

### VS Code development tasks

After the initial `npm ci` and `npm run setup`, open this repository folder in VS Code. Use **Tasks: Run Task** from the Command Palette:

- **RolePrep: Start Dev** starts the Go API and Vite together, with both logs in a dedicated terminal. It is also the default build task (**Shift+Cmd+B** on macOS).
- **RolePrep: Stop Dev** stops both services and their child processes. **Ctrl+C** in the Start task terminal also stops both.

Vite updates the frontend automatically. Start Dev also watches backend Go files,
JSON assets, and `go.mod` / `go.sum`, recompiling and restarting the API after saves
while keeping Vite running. Use port 5173 for development; port 8080 serves the
last production build. A standalone `npm run server` starts the API once and does
not watch for changes.

Open http://127.0.0.1:5173 once the terminal prints `[RolePrep] Ready`. These tasks require `ROLEPREP_ADDR=127.0.0.1:8080` in `.env` to match the Vite proxy. Ports 8080 and 5173 must be free; the tasks never terminate an unrelated service using those ports. Starting twice reports that the services are already running; stopping twice is harmless. If either service fails, the other is stopped as well.

The tasks use your existing `.env` and database, do not install dependencies, and do not start automatically when the folder opens. The control socket is local to this checkout under the ignored `.cache/` directory. Only services launched by Start Dev are controlled; manually launched servers remain separate. You can also run `node scripts/dev.mjs start` and `node scripts/dev.mjs stop` from a terminal.

## Demonstration mode

Set `ROLEPREP_DEMO=true` in `.env` and restart the backend. The UI displays a demonstration banner. Use `demo-key` for a provider, then save an Agent 1 model. All generated content is simulated without external requests. Set it back to `false` and clear/re-enter any demo provider keys before using live providers. The default is real provider integration, with no fallback to fake responses.

No API key is required to onboard into the four bundled preset roles or to read/edit saved content. For real generation, configure a provider and agent model under Settings. Use Switch agent beside Change role on Preparation to choose which configured agent powers ideas, questions, and reference answers. Agent 1 is selected by default; voice model choices are saved preferences only.

## Website theme

All shared design settings live in [`frontend/src/theme/`](frontend/src/theme/README.md).
Change the preset import in `frontend/src/theme/index.css` to switch the whole
website from the original blue theme to the included Forest theme. Both presets
support the existing Light, Dark, and System appearance settings. Typography,
radii, motion, and shared layout widths are in `tokens.css`; colors and shadows
are in `presets/`. See [the extracted design reference](.stitch/DESIGN.md) for the
visual system.

## API contract workflow

1. Edit `backend/api/openapi.json`.
2. Run `make generate` to regenerate `backend/internal/api/api.gen.go` and `frontend/src/api/schema.gen.ts`.
3. Implement the generated Go handler interface and use `frontend/src/api/client.ts` in React. Paths, parameters, request/response DTOs are inferred from the generated schema; do not duplicate API interfaces manually.
4. Run `make check-generated`, `go -C backend test -race ./...`, and `npm run build`.

Runtime requests are validated against OpenAPI, and API integration tests validate responses against it. All frontend API calls use the typed OpenAPI client. See [openapi-fetch documentation](https://openapi-ts.dev/openapi-fetch/) and [oapi-codegen](https://github.com/oapi-codegen/oapi-codegen) for the generator architecture.

## Checks

```sh
make check-generated
make test
npm run format:check
node --test scripts/dev.test.mjs
go -C backend vet ./...
npm audit
```

Browser journey checks (isolated SQLite database, explicit fake provider):

```sh
npx playwright install chromium
npm run build
npm run test:e2e
```

The browser suite starts its own Go server on port 8088. It never reads your `.env` or calls a paid provider. Screenshots and traces are written under `frontend/test-results/` and excluded from source control.

## Project layout

```text
backend/
  cmd/api/              # HTTP server entry point and graceful shutdown
  api/                  # OpenAPI contract and generator configuration
  internal/
    auth/               # Provider credential encryption
    users/              # Local workspace preferences and preparation roles
    agents/             # Provider clients, network restrictions, and model metadata
    conversations/      # Prompts, response parsing, and study content queries
    tools/              # Shared request parsing, errors, and small helpers
    jobs/               # Persisted operation results and request fingerprints
    database/           # SQLite snapshots and embedded migrations
    api/                # Generated Go DTOs and routes
    app/                # HTTP adapters and transactional feature orchestration
    assets/             # Embedded role presets and model catalog
  go.mod
frontend/
  src/
    features/           # Study and settings pages
    components/         # Shared presentation components and formatting
    hooks/              # Async state hooks and workspace context
    api/                # Typed OpenAPI client and generated schema
  tests/e2e/            # Browser journey checks
  package.json
docker-compose.yml
```

The root `package.json` provides npm workspace shortcuts; frontend dependencies and scripts live in `frontend/package.json`. Run `npm ci` at the repository root to install from the shared lockfile. You can also run frontend commands from `frontend/`, and Go commands from `backend/`.

`app` coordinates mutations under one lock and saves one SQLite transaction, preserving atomic replacements and operation deduplication across modules. `users` represents the local workspace owner and their preparation roles; it does not introduce accounts. `jobs` persists synchronous operation results; it does not introduce a background worker.

Bundled assets are the exact iOS presets and a copied model catalog from the local LLMKit source, captured 2026-12-11. Catalog entries reflect that snapshot, not verified live model availability. `docs/` contains the original conversion analysis, build prompt, and architecture decisions.

The OpenCode catalog is supplemented with chat models from the [OpenCode Go model list API](https://opencode.ai/inference/go/v1/models), captured 2026-12-11. It excludes decision and embedding models. [OpenCode Go](https://opencode.ai/docs/console/go/) translates text models to the OpenAI-compatible chat completions API used by this app. Availability still depends on your Go plan and workspace settings; the bundled list is not refreshed at runtime.

## Docker

```sh
npm run setup
docker compose up --build
```

Open http://127.0.0.1:8080. A multi-stage image builds the frontend and Go API, then Go serves both in one container. Compose publishes only on the host loopback interface. Container mode permits binding to an unspecified address inside the container; HTTP host and origin restrictions remain enabled. The encryption key comes from the root `.env`, and SQLite data persists in the `roleprep-data` Docker volume. This volume is separate from your local `.sqlite/roleprep.db`; keep its backup together with the same encryption key.

Set `ROLEPREP_PORT` to change the host port. `docker compose down` stops the app while retaining its volume. Image builds exclude local credentials, databases, dependencies, and test output.

## Scope

Implemented: onboarding, create/select roles, role-specific counts, ideas/read/edit/replace, questions/read/replace, reference answers/read/generate, provider verification/key clearing, three saved model slots, voice configuration, activity history, theme, and contact/version details.

Deliberate fixes over the iOS behavior: transactional replacements/onboarding, request deduplication, retry-mode preservation, settings patches that preserve other slots, deterministic question ordering, safe rendering, and server-side credential handling. No placeholder Practice/Weak Topics screens, scoring, recording, accounts, payments, cloud sync, or deployment.

This is a private local workspace. Live provider calls require user-supplied credentials; actual account/model availability has not been certified. No iOS data import is included.
