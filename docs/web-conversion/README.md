# RolePrep: iOS-to-Web Conversion Guide

Source analysis date: 2026-12-11. Repository HEAD: `8a3c288`. Analysis includes the working tree, including existing local changes. This is a source-based analysis; the app was not launched and live AI providers were not called.

## What the app does

RolePrep is a personal, AI-assisted interview preparation workspace. A user selects a target professional role, studies preparation topics called **ideas**, generates interview questions for a topic, and generates a Cantonese reference answer for an individual question. Roles, topics, questions, answers, and AI activity are saved locally. Users supply their own AI provider API keys.

The working product is primarily a **study-content generator and reader**. It does not currently collect the user's interview answers, score performance, run mock interviews, or calculate weak areas. Those concepts appear in earlier designs but are not implemented user flows.

## Read in this order

| Document | Use |
| --- | --- |
| [Feature inventory](01-feature-inventory.md) | Product scope, implemented features, partial features, and placeholders. |
| [How features work](02-feature-implementation.md) | Inputs, state changes, repository calls, side effects, and failure behavior for each feature. |
| [Data and AI contracts](03-data-and-ai-contracts.md) | Data dictionary, persistence rules, generation prompts, response formats, provider behavior. |
| [Website conversion plan](04-website-conversion-plan.md) | Proposed URLs, architecture boundaries, backend operations, implementation sequence. |
| [Acceptance criteria and decisions](05-acceptance-and-decisions.md) | Testable parity checklist, known implementation traps, unresolved product choices. |
| [Workflows](workflows/001-onboarding-workflow.md) | Concrete user journeys; one workflow per file, linked below. |

## Main user journey

```mermaid
flowchart LR
    A[First launch: no roles] --> B[Choose bundled preset]
    B --> C[Home: seeded ideas]
    C --> D[Open idea]
    D --> E[Generate questions]
    E --> F[Open question]
    F --> G[Generate reference answer]
    H[Settings: verify provider and select Agent 1 model] -. required for AI calls .-> E
    H -. required for AI calls .-> G
    C --> I[Generate replacement ideas]
    H -. required for AI calls .-> I
    I --> D
    I -. records activity .-> J[History]
    E -. records activity .-> J
    G -. records activity .-> J
```

Bundled onboarding ideas are available without an API key or network connection. New custom roles start without ideas. Generation is explicitly triggered; opening a topic or question does not automatically generate content.

## Workflow documents

1. [First-run onboarding](workflows/001-onboarding-workflow.md)
2. [Create and activate a role](workflows/002-create-role-workflow.md)
3. [Configure an AI provider and model](workflows/003-ai-setup-workflow.md)
4. [Generate or replace ideas](workflows/004-generate-ideas-workflow.md)
5. [Edit an idea](workflows/005-edit-idea-workflow.md)
6. [Generate or replace questions](workflows/006-generate-questions-workflow.md)
7. [Generate and read a reference answer](workflows/007-reference-answer-workflow.md)
8. [Configure a voice model](workflows/008-voice-configuration-workflow.md)

## Evidence and scope

The analysis follows the app entry point, navigation, feature views and view models, repository implementations, model definitions, bundled JSON, and relevant unit-test cases. The code graph was refreshed before final analysis; direct source reads filled gaps where graph snippets resolved to extensions rather than complete types.

The Xcode project references a sibling project at `../LLMKit`. Its `LLMCore` and `LLMNetworking` source was inspected to explain provider catalogs, endpoint normalization, verification, and API dispatch. These are external dependencies of this repository; a checkout of RolePrep alone does not include their implementation. The provider descriptions here describe the inspected code, not independently verified provider service availability.

Existing [feature.md](../feature.md), [must-have.md](../must-have.md), and [design.md](../design.md) describe earlier intentions. Where they disagree with reachable production code, this guide describes the code. In particular, API setup is implemented, the role-level question count is **1–10**, History is an AI operation log, and Knowledge Map / Weak Topics / the Practice tab are placeholders.

All website URLs, backend APIs, database choices, and delivery phases in this guide are **proposals**, not features already present in the repository. No website code or iOS behavior was changed for this documentation task.
