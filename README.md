# RolePrep

A personal interview preparation website: role → preparation ideas → questions → saved Cantonese reference answers.

**Go backend · React/TypeScript frontend · SQLite · OpenAPI-generated client**

## Run locally

Requirements: Go 1.26+, Node.js 24+, npm, and a C compiler for SQLite's Go driver (Xcode Command Line Tools on macOS, build-essential on Linux).

```sh
npm ci
npm run setup
npm run server
```

In another terminal:

```sh
npm run dev
```

Open http://127.0.0.1:5173. Vite proxies `/api` to the Go server at port 8080.

For a single-server production build:

```sh
npm run build
npm run server
```

Open http://127.0.0.1:8080. Go serves the built React app, supports direct page URLs, and exposes the contract at `/openapi.json`.

`npm run setup` creates a private `.env` without overwriting an existing file. The server script loads it. Keep `ROLEPREP_ENCRYPTION_KEY` unchanged to decrypt saved API keys; back up it and `data/roleprep.db` together while the server is stopped. Missing/invalid encryption configuration stops startup rather than silently storing plaintext.

## Demonstration mode

Set `ROLEPREP_DEMO=true` in `.env` and restart the backend. The UI displays a demonstration banner. Use `demo-key` for a provider, then save an Agent 1 model. All generated content is simulated without external requests. Set it back to `false` and clear/re-enter any demo provider keys before using live providers. The default is real provider integration, with no fallback to fake responses.

No API key is required to onboard into the four bundled preset roles or to read/edit saved content. For real generation, configure a provider and Agent 1 model under Settings. Agent 2/3 and voice model choices are saved preferences only.

## API contract workflow

1. Edit `api/openapi.json`.
2. Run `make generate` to regenerate `internal/api/api.gen.go` and `web/src/api/schema.gen.ts`.
3. Implement the generated Go handler interface and use `web/src/api/client.ts` in React. Paths, parameters, request/response DTOs are inferred from the generated schema; do not duplicate API interfaces manually.
4. Run `make check-generated`, `go test -race ./...`, and `npm run build`.

Runtime requests are validated against OpenAPI, and API integration tests validate responses against it. All frontend API calls use the typed OpenAPI client. See [openapi-fetch documentation](https://openapi-ts.dev/openapi-fetch/) and [oapi-codegen](https://github.com/oapi-codegen/oapi-codegen) for the generator architecture.

## Checks

```sh
make check-generated
make test
npm run format:check
go vet ./...
npm audit
```

Browser journey checks (isolated SQLite database, explicit fake provider):

```sh
npx playwright install chromium
npm run build
npm run test:e2e
```

The browser suite starts its own Go server on port 8088. It never reads your `.env` or calls a paid provider. Screenshots and traces are written under `test-results/` and excluded from source control.

## Project layout

- `api/`: OpenAPI contract and Go generator configuration.
- `cmd/server/`: loopback-only server and graceful shutdown.
- `internal/api/`: generated Go API types/routes.
- `internal/app/`: services, repositories, embedded SQL migrations, provider adapters, encryption, and integration tests.
- `internal/assets/`: exact iOS presets and a copied model catalog from the local LLMKit source, captured 2026-12-11. Catalog entries reflect that source snapshot, not verified live model availability.
- `web/src/`: React pages, explicit state/effect hooks, presentation components, styles, and the generated API schema/client binding.
- `docs/`: original conversion analysis, build prompt, and architecture decision.

## Scope

Implemented: onboarding, create/select roles, role-specific counts, ideas/read/edit/replace, questions/read/replace, reference answers/read/generate, provider verification/key clearing, three saved model slots, voice configuration, activity history, theme, and contact/version details.

Deliberate fixes over the iOS behavior: transactional replacements/onboarding, request deduplication, retry-mode preservation, settings patches that preserve other slots, deterministic question ordering, safe rendering, and server-side credential handling. No placeholder Practice/Weak Topics screens, scoring, recording, accounts, payments, cloud sync, or deployment.

This is a private local workspace. Live provider calls require user-supplied credentials; actual account/model availability has not been certified. No iOS data import is included.
