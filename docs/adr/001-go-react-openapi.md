# Go, React, and a shared OpenAPI contract

Status: Accepted, 2026-12-11.

## Context

The user selected Go for the backend, React for the frontend, and OpenAPI-generated TypeScript client integration. The iOS app is a single private workspace without accounts or synchronization.

## Decision

Use Go net/http, React/TypeScript with Vite, and SQLite. `backend/api/openapi.json` is the contract source of truth. Pinned oapi-codegen generates the Go server interface/routes and DTOs. openapi-typescript generates the client schema; openapi-fetch creates the typed runtime client used by every frontend API operation. Backend request validation and API response contract tests cover runtime alignment. `make check-generated` detects stale generated artifacts independently of Git.

SQLite stores normalized role/idea/question/provider rows with parent foreign keys, encrypted credentials, settings, events, and operation records. Each small private-workspace mutation loads a consistent snapshot, then atomically saves its rows. A service mutex serializes mutations, including generation, while reads remain available. This favors straightforward atomic replacement and idempotency for a personal app; it is not a multi-user scalability design.

Provider keys use AES-256-GCM with an environment key. The server binds to loopback only, validates Host/Origin, and outbound provider transport resolves and checks public addresses at connection time with redirects/proxies disabled. Demo mode is explicit and never calls a provider.

## Alternatives

Handwritten frontend contracts would permit drift. A TypeScript backend conflicts with the user's choice. A hosted account system or distributed job service would add unrequested product scope. Row-level repository updates could improve efficiency later, but are not necessary for this bounded personal workspace.

## Consequences

Regenerate both sides after API changes and commit generated files. Keep the encryption key and database together for local restoration. All mutations are serialized; larger datasets/concurrent workspaces will require narrower SQL updates, per-resource concurrency controls, and scoped ownership. The local workspace is not intended to be exposed as a public service.
