# Website Conversion Plan

Everything in this document is a proposed implementation plan derived from the iOS behavior. No web framework, hosting service, account model, or database has been selected by the user.

## Product scope for the first web version

Implement onboarding, role creation/selection, role generation counts, Home ideas, idea editing/replacement, question generation/replacement, reference-answer reading/generation, AI configuration, activity history, and appearance. Keep the successful study-content loop clear.

Preserve stored Agent 2/3 and voice preferences if full configuration parity is required, while labeling their lack of connected execution. A smaller first release can defer these configuration screens by explicit product choice. The placeholder Practice tab, Knowledge Map route, Weak Topics route, Notifications, and Help Center do not need invented behavior to reach functional parity.

## Proposed page and URL map

| URL | iOS equivalent | Main content / actions |
| --- | --- | --- |
| `/` | App entry | Resolve workspace state; send to onboarding if no roles, otherwise Home. |
| `/onboarding` | Onboarding cover | Introduction, preset selection, create seeded active role. |
| `/home` | Home tab | Active role, ideas, counts dialog, refresh, edit mode. |
| `/roles` | Role-selection sheet | Existing roles and activate action. Can also open as a dialog from Home. |
| `/roles/new` | Create Role sheet | Role name, level, focus, idea count, question count; returns to role selection. |
| `/ideas/:ideaId` | Question Practice | Idea summary/status/scores, question list, Generate / Regenerate. |
| `/ideas/:ideaId/questions/:questionId` | Answer Practice | Question header, saved reference answer or Generate answer, error/loading states. |
| `/history` | History tab | AI activity grouped by relative date. |
| `/settings` | Settings tab | Appearance and configuration summaries. |
| `/settings/models/:slot` | Agent model picker | Grouped/searchable models, slot-specific Save; slots `agent1`–`agent3`. |
| `/settings/providers` | Provider manager | Provider tiles, domain/key verification, linked state, clear key. |
| `/settings/voice` | Voice model picker | Optional configuration parity. |

Actual iOS navigation uses in-memory route objects and sheets, without web URLs. Resolve resources from their IDs on every direct web load. Validate that a question belongs to the route's idea and that both belong to the authorized workspace. Browser Back should return through the prior page; a direct link should also provide an explicit parent link.

## Responsive UI mapping

On desktop, use persistent navigation plus a constrained reading column; on small screens, use a compact navigation pattern with the same destinations. Home can use a wider idea list; answer pages should prioritize readable line length, headings, lists, and code. Use dialogs or pages for role creation, counts, and editing without changing save/cancel semantics.

Keep the existing calm card-based visual language as a starting point. The iOS design lives in [Design.swift](../../RolePrep/Core/UI/Design/Design.swift); [design.md](../design.md) contains older visual intent and includes screens beyond implemented scope. Translate platform controls into semantic web forms, buttons, dialogs, status messages, and keyboard interactions. Respect reduced motion and keep errors readable without color alone. Use a platform-native toggle for any genuinely two-state setting; appearance requires a three-option control.

## Proposed architecture

Retain explicit state/actions/effects: presentation components render state and call callbacks; feature controllers perform operations through repositories/services. Translate SwiftUI concepts, not Swift syntax.

| iOS component | Proposed web responsibility |
| --- | --- |
| SwiftUI screen and child views | Page and presentation components with callbacks. |
| `@Observable` view-model state | Feature state with explicit loading, empty, success, error, and draft states. |
| Intent handler | Action/reducer plus asynchronous effects. |
| `AppDIContainer` | Composition root that supplies content repository, settings store, generation service, and navigation. |
| `AppRouter` | URL routing plus local dialog state; active role remains workspace state. |
| SwiftData repositories | Server persistence layer for a hosted app, or browser database for a local-only variant. |
| Keychain / `APIKeyManager` | Server credential store for a hosted app; session-only secret handling if that alternative is chosen. |
| `ChatManager` / LLMKit | Server generation and provider adapters preserving prompts, validation, and usage mapping. |
| Bundled preset JSON | Versioned seed asset, applied by onboarding operation. |

For a hosted app with saved provider keys, keep provider calls behind the application server. The server loads the resource context, selected Agent 1 configuration, and key; calls the provider; validates the output; commits content; records activity; and returns saved resources. Avoid trusting browser-supplied ownership, prompts, model availability, or stored-key claims.

```mermaid
sequenceDiagram
    participant U as Browser
    participant A as Application API
    participant D as Content / Settings Store
    participant K as Credential Store
    participant P as AI Provider
    U->>A: Generate questions for idea ID + operation ID
    A->>D: Load authorized idea, role, Agent 1 model
    A->>K: Read selected provider key
    A->>P: Send current question prompt
    P-->>A: Content + optional usage
    A->>A: Parse and validate complete question set
    A->>D: Transaction: replace/insert + successful activity
    A-->>U: Saved question resources
```

This transactional/operation-ID design is a proposed reliability improvement. The current iOS code performs sequential saves and logs activity separately.

## Proposed application API

These are **new internal website APIs**, not existing routes in this repository. Exact naming can change while preserving operation semantics.

| Method and route | Input | Result / rule |
| --- | --- | --- |
| `GET /api/bootstrap` | Workspace session | Roles, active role ID, non-secret settings, capability flags; onboarding needed if roles empty. |
| `GET /api/presets` | None | Bundled preset roles and ideas. |
| `POST /api/onboarding` | `presetId`, `operationId` | Atomically create one active seeded role; retry is idempotent. |
| `GET /api/roles` | None | Saved roles ordered by recent update. |
| `POST /api/roles` | Name, level, focus, counts | Create inactive role, preserving current selection. |
| `PUT /api/settings/active-role` | `roleId` | Atomically activate one role for the workspace. |
| `PATCH /api/roles/:id/counts` | `ideaCount`, `questionCountPerIdea` | Normalize ranges; do not regenerate existing content. |
| `GET /api/roles/:id/ideas` | None | Ideas ordered by activity then recent update. |
| `POST /api/roles/:id/generate-ideas` | `operationId`, explicit replacement acknowledgement if adopted | Resolve role/settings server-side; replace role ideas and Q&A atomically after output validation. |
| `PATCH /api/ideas/:id` | `title`, `summary`, optional expected version | Trim/validate/update; retain existing questions and answers unless a new policy is chosen. |
| `GET /api/ideas/:id` | None | Idea, role context, and saved question list. |
| `POST /api/ideas/:id/generate-questions` | `mode: initial | replace`, `operationId` | Initial mode should reject or return existing content if already populated; replace only this idea's pairs. Preserve mode on retries. |
| `GET /api/questions/:id` | None | Saved question/reference answer and parent IDs. |
| `POST /api/questions/:id/generate-answer` | `operationId` | Return an existing answer for duplicate initial requests; otherwise generate and save `answered`. |
| `GET /api/providers` | None | Non-secret metadata, static model catalogs, `hasAPIKey`. |
| `POST /api/providers/verify-and-save` | Provider type, domain, key, `operationId` | Verify before upsert; do not expose the stored key in the result. |
| `DELETE /api/providers/:id/api-key` | None | Delete credential only; keep metadata; expose invalidated configuration clearly. |
| `GET /api/settings` | None | Current slot choices, voice choice, appearance. |
| `PATCH /api/settings` | Only changed slot/preference fields | Merge without resetting unrelated slots; validate model/provider compatibility. |
| `GET /api/events` | Optional cursor | Activity snapshots, newest first. Pagination is a web scalability improvement. |

Generation responses should distinguish a completed saved result from a failed operation. If requests outlive HTTP limits, add an operation resource and polling; background jobs are optional infrastructure, not existing iOS semantics. Streaming is also optional new behavior and should not persist partial answers as completed content.

## Storage and ownership choices

Choose one before production implementation:

| Option | Behavior | Additional work |
| --- | --- | --- |
| Personal/local workspace | Closest to current single-user iOS behavior; content remains on one browser/device. | Browser persistence, backup behavior, and a deliberate session-key/server-proxy policy. No Keychain equivalent can be assumed. |
| Hosted account/workspace | Saved content and encrypted provider credentials can follow the user across browsers. | Authentication, ownership checks, per-user active role/settings/providers, account/data deletion. These are new features. |

A server database deployment does not automatically migrate an existing iOS install. No export/import endpoint exists. If migration is required, add an explicit iOS export and web import contract for roles, ideas, pairs, settings, and events. Preserve original UUIDs/timestamps, validate parent references, and require keys to be re-entered. Define duplicate-import behavior before shipping it.

## Recommended delivery sequence

1. **Domain and read paths:** translate models, seed assets, sorting/validation rules, and page/resource loading. Exit: a seeded role's topics and saved Q&A can be browsed by URL.
2. **Role/onboarding/settings writes:** transactional onboarding, create/activate roles, counts, idea editor, appearance. Exit: reload preserves all non-AI changes.
3. **Provider setup:** credential storage, verification adapters, configured-provider filtering, Agent 1 selection. Exit: failed verification saves nothing and a valid configuration is selectable.
4. **AI study loop:** exact prompts and parsers, generate/replace ideas, generate/replace questions, generate answer, usage/events. Exit: the primary journey passes the acceptance checklist with fake providers and controlled failures.
5. **Parity polish:** History date groups, optional Agent 2/3 and voice settings, responsive layouts, direct links, accessibility, concurrency/retry protection. Exit: known iOS traps are resolved, not copied accidentally.
6. **Optional new product work:** accounts/sync/import, real practice sessions, completion tracking, weakness analysis, recording/transcription. Estimate separately from conversion parity.
