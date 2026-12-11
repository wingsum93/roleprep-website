# RolePrep Design Reference

Source: Google Stitch project `5559771898681631662` ("Smart Interview Prep AI").

This file extracts the design direction needed to implement RolePrep as a SwiftUI iOS app. It should guide visual styling, component construction, and screen composition while preserving the project's MVI architecture.

## Product Direction

RolePrep should feel like a calm, professional interview preparation workspace. The Stitch design is branded as "Nexus Prep" and uses modern corporate minimalism: structured screens, generous whitespace, clear hierarchy, quiet cards, and a trustworthy blue accent. The UI should help users focus on preparation content rather than decoration.

Primary app jobs:

- Create or select an interview role.
- Generate a preparation roadmap.
- Study topics and Q&A pairs.
- Practice questions.
- Review weak topics and saved prep history.
- Configure API key and generation settings.

## Design Tokens

### Color

Use a light-first palette. Prefer named semantic colors in SwiftUI instead of scattering hex values through views.

| Token | Hex | Usage |
| --- | --- | --- |
| `background` | `#F9F9FF` | App canvas and grouped screen background |
| `surface` | `#FFFFFF` | Cards, fields, navigation surfaces |
| `surfaceLow` | `#F0F3FF` | Soft grouped sections and selected areas |
| `surfaceContainer` | `#E7EEFE` | Elevated quiet panels |
| `surfaceVariant` | `#DCE2F3` | Progress tracks, subtle fills |
| `primary` | `#003FB1` | Main actions, selected tab, progress fill |
| `primaryContainer` | `#1A56DB` | Strong brand blue, hero accents |
| `onPrimary` | `#FFFFFF` | Text and icons on primary buttons |
| `onSurface` | `#151C27` | Primary text |
| `onSurfaceVariant` | `#434654` | Secondary text |
| `outline` | `#737686` | Strong outlines and metadata |
| `outlineVariant` | `#C3C5D7` | Card/input borders |
| `secondaryContainer` | `#DAE4EE` | Secondary buttons and neutral chips |
| `tertiary` | `#005438` | Success/progress-complete text |
| `tertiaryContainer` | `#006F4B` | Strong success fill |
| `error` | `#BA1A1A` | Error text and destructive actions |
| `errorContainer` | `#FFDAD6` | Error chip or validation background |

Suggested supporting status colors:

- Easy/success: green text on pale green fill.
- Medium/warning: amber text on pale yellow fill.
- Hard/error: red text on pale red fill.

### Typography

Use Inter if it is added to the app bundle. If not, use `.system` with the same sizes and weights until Inter is installed.

| Token | Size | Weight | Line height | Usage |
| --- | ---: | --- | ---: | --- |
| `displayLarge` | 48 | Bold 700 | 60 | Rare marketing/onboarding hero text |
| `displayLargeMobile` | 32 | Bold 700 | 40 | Mobile onboarding title |
| `headlineMedium` | 24 | Semibold 600 | 32 | Screen titles |
| `headlineSmall` | 20 | Semibold 600 | 28 | Card titles and section titles |
| `bodyLarge` | 18 | Regular 400 | 28 | Prominent body copy |
| `bodyMedium` | 16 | Regular 400 | 24 | Standard text and field content |
| `bodySmall` | 14 | Regular 400 | 20 | Secondary descriptions |
| `labelMedium` | 14 | Medium 500 | 20 | Buttons, filters, metadata |
| `labelSmall` | 12 | Semibold 600 | 16 | Chips, captions, percentages |

Avoid negative letter spacing in SwiftUI implementation unless matching a specific title treatment. Keep compact controls readable and never let button text compress.

### Spacing

The design uses a 4 pt base grid.

| Token | Value | Usage |
| --- | ---: | --- |
| `xs` | 4 | Tight icon/text gaps |
| `sm` | 8 | Control internals, chip gaps |
| `md` | 16 | Default screen margin and component spacing |
| `lg` | 24 | Card padding and section gaps |
| `xl` | 40 | Large vertical screen breaks |

Mobile layout should use 16 pt horizontal margins. Most cards and controls are full width. Keep vertical screen rhythm consistent: sections usually need 16-24 pt spacing, while related rows inside a card use 8-12 pt spacing.

### Shape

| Token | Radius | Usage |
| --- | ---: | --- |
| `small` | 4 | Checkboxes, compact tags |
| `standard` | 8 | Buttons, text fields, standard cards |
| `medium` | 12 | Larger cards and grouped panels |
| `large` | 16 | Sheets, modals, hero panels |
| `pill` | 999 | Progress bars, capsules, segmented controls |

### Elevation

Use tonal layering and borders more than shadows.

- Cards: white fill, 1 pt `outlineVariant` border, 16-24 pt padding.
- Raised overlays: white fill, 12-16 pt corner radius, soft shadow.
- Hover behavior from Stitch maps to iOS pressed/selected states: shift border or fill toward `primary`, avoid large shadow changes.

## Core Components

### App Shell

The Stitch project includes a bottom-tab app structure with Home, Practice, History, and Settings.

SwiftUI implementation guidance:

- `TabView` should be coordinated through `AppRouter`.
- Selected tab uses `primary`.
- Unselected tab uses `outline` or `onSurfaceVariant`.
- Each tab owns its screen view model and intent surface; avoid placing navigation policy in child views.

### Navigation Header

Use simple iOS-native navigation bars where possible. Screen titles should use `headlineMedium`. Use icon buttons for back, settings, close, add, regenerate, and more actions. Keep header actions to 1-2 visible buttons when possible.

### Knowledge Cards

Primary container for study material.

- Fill: `surface`
- Border: `outlineVariant`
- Radius: 8-12
- Padding: 16 or 24
- Title: `headlineSmall`
- Body: `bodyMedium`
- Metadata/chips: `labelSmall`

Typical content:

- Topic title.
- Short explanation or summary.
- Progress/completion state.
- Difficulty chip.
- CTA such as Start, Continue, Review, Generate Q&A.

### Progress Indicators

Use horizontal progress bars for roadmap/module completion.

- Track: `surfaceVariant`
- Fill: `primary`
- Height: 6-10
- Radius: pill
- Percentage label: `labelSmall`

Use green only for complete/success states. Blue remains the primary "in progress" color.

### Expandable Q&A

Use a question row with a chevron and an answer body that expands below it.

- Collapsed question: `surface` fill, 1 pt border.
- Expanded answer region: `surfaceLow` or `secondaryContainer` fill.
- Chevron rotates on expansion.
- Question text uses `bodyMedium` or `headlineSmall` depending on density.
- Answer text uses `bodyMedium` with comfortable line spacing.

### Buttons

Primary button:

- Fill: `primary`
- Text: `onPrimary`
- Radius: 8
- Height: 48-52
- Font: `labelMedium`

Secondary button:

- Fill: `secondaryContainer` or `surfaceLow`
- Text: `primary`
- Radius: 8
- Height: 44-52

Tertiary/icon button:

- Transparent or `surfaceLow` fill.
- Icon color: `primary` for active actions, `onSurfaceVariant` for neutral actions.

### Inputs

Use text fields and text editors with explicit labels.

- Fill: `surface`
- Border: `outlineVariant`
- Focus border: `primary`
- Focus halo: primary at low opacity if custom styling is used.
- Radius: 8
- Minimum height: 48
- Helper or validation text: `bodySmall`

### Chips

Use chips for difficulty, topic type, provider/model, saved state, and completion.

- Font: `labelSmall`
- Radius: pill or 4
- Padding: 8 horizontal, 4 vertical
- Keep contrast high enough for accessibility.

## Screen Inventory From Stitch

The Stitch project contains these relevant screens:

- Onboarding
- Onboarding / Role Setup
- Onboarding / Role Setup (iOS)
- Create Role
- Prepare Home
- Knowledge Map
- Knowledge Roadmap
- Knowledge Roadmap (iOS)
- Topic Detail
- Q&A Deep-Dive
- Q&A Deep-Dive (iOS)
- Practice Card
- Practice Result
- Review Weak Topics
- History / Saved Preps
- History / Saved Preps (iOS)
- API Key Setup
- Settings
- Nexus Prep Requirements

## Screen Guidance

### Onboarding

Purpose: explain the app value and move the user into role/API setup.

Layout:

- Full-screen light background.
- Large mobile title using `displayLargeMobile`.
- Short supporting copy in `bodyMedium`.
- Primary CTA at the bottom or after the main content.
- Optional secondary action for users who already have saved prep.

Keep the first screen useful, not decorative. The CTA should lead to API key setup or role setup depending on app state.

### API Key Setup

Purpose: collect and validate the user's model provider key.

Layout:

- Header title: "API Key".
- Card explaining local storage/privacy in concise text.
- Secure input field for key.
- Provider/model selection as chips or a compact picker.
- Primary save/continue button.
- Error state with `error` text and `errorContainer` background if validation fails.

Expected settings from local docs:

- Claude Sonnet
- GPT-5
- Gemini
- DeepSeek

### Role Selection and Create Role

Purpose: let users select an existing role or create a new target role.

Layout:

- Search or input field near top.
- Saved role cards in a vertical list.
- Create role form with role title, company/context, seniority, and optional notes.
- Primary action: Generate Roadmap or Save Role.

Card pattern:

- Role name as `headlineSmall`.
- Metadata as `bodySmall`.
- Progress or last-prepared timestamp as `labelSmall`.

### Prepare Home

Purpose: central dashboard after setup.

Layout:

- Header with current role and quick settings action.
- Progress summary card.
- Primary action card: continue next topic or generate missing ideas.
- Sections for roadmap, recent Q&A, weak topics, and saved preps.

This should map to the Home tab.

### Knowledge Map / Knowledge Roadmap

Purpose: show the generated idea/topic list and completion progress.

Layout:

- Progress summary at top.
- Topic cards grouped by category or preparation phase.
- Each topic shows title, short summary, completion state, and estimated practice count.
- Completed topics use success styling but remain readable.

Interactions:

- Tapping a topic routes to Topic Detail.
- Mark complete should flow through the feature view model intent.
- Generate/regenerate roadmap should be an explicit action with a loading state.

### Topic Detail

Purpose: focused study page for one idea/topic.

Layout:

- Topic title and completion state.
- Explanation/notes card.
- Q&A preview or generated Q&A list.
- Actions: Generate Q&A, Regenerate, Start Practice, Mark Complete.

Use expandable Q&A components when multiple answer sections are shown.

### Q&A Deep-Dive

Purpose: inspect generated question-answer pairs in detail.

Layout:

- Question as the strongest text.
- Answer in a readable card with generous line height.
- Controls for regenerate, copy/save, and mark useful.
- Navigation to next/previous Q&A if there are multiple pairs.

### Practice Card

Purpose: active practice session.

Layout:

- One question per card.
- Optional timer or progress count as small metadata.
- Text area or reflection area if the MVP supports user answers.
- Reveal answer / next question as primary actions.

Keep this screen uncluttered. Practice should have fewer competing controls than study screens.

### Practice Result

Purpose: summarize practice outcome and recommend next steps.

Layout:

- Score or completion summary at top.
- Strengths and weak areas as cards.
- Recommended review topics.
- Primary action: Review Weak Topics or Continue Practice.

Use success green sparingly for completed sections and blue for next action.

### Review Weak Topics / Weakness Dashboard

Purpose: focus the user on gaps.

Layout:

- Summary card with weak topic count or confidence score.
- List of weak topics with difficulty/severity chips.
- Suggested next actions per topic.
- Progress bars where useful.

This should map to the existing `WeaknessDashboardViewModel`.

### History / Saved Preps

Purpose: let users resume previous roles, generated roadmaps, and Q&A sessions.

Layout:

- Search/filter row.
- Saved prep cards with role name, date, progress, and provider/model metadata.
- Empty state with CTA to create a role.

This should map to the History tab.

### Settings

Purpose: configure API key, provider/model, generation count, and app preferences.

Layout:

- Grouped cards or iOS settings-style sections.
- API key section.
- Model selection section.
- Generation count config.
- Data/reset section if needed.

Keep settings dense and native-feeling rather than marketing-style.

## SwiftUI Implementation Notes

Follow the app architecture:

- Screens live under `RolePrep/Presentation`.
- Shared routes belong in `RolePrep/Application/AppRoute.swift`.
- Navigation state and tab selection belong in `AppRouter`.
- View models expose explicit state and intents/actions.
- Dependencies are created through `AppDIContainer`.
- SwiftData access should stay behind repository abstractions.

Suggested reusable SwiftUI layer:

- `DesignTokens` or `AppTheme` for colors, typography, spacing, and radii.
- `PrimaryButton`, `SecondaryButton`, `IconCircleButton`.
- `RolePrepCard` for bordered white cards.
- `ProgressBar`.
- `StatusChip`.
- `ExpandableQACard`.
- `SettingsRow`.

Do not put business rules into these components. They should be presentation-focused and driven by state passed from view models.

## MVP Screen Mapping

Local product docs list four MVP screens:

| MVP screen | Stitch source | Notes |
| --- | --- | --- |
| Role Selection | Onboarding / Role Setup, Create Role | Combine selection and creation if the MVP needs speed. |
| Knowledge Map | Knowledge Map, Knowledge Roadmap | Use topic cards and progress summary. |
| Question Practice | Practice Card, Q&A Deep-Dive | Keep practice simple; use deep-dive styling for answer reveal. |
| Weakness Dashboard | Review Weak Topics, Practice Result | Summarize weak topics and recommend next actions. |

Additional required screens from local docs:

- API Key Setup
- Settings
- History / Saved Preps

## Accessibility Requirements

- Maintain strong contrast for text and chip labels.
- Keep tap targets at least 44 x 44 pt.
- Support Dynamic Type where practical; avoid fixed-height text containers for generated answers.
- Use semantic labels for icon-only buttons.
- Do not rely on color alone for completion, difficulty, or errors.

## Design Decisions For This App

- Prefer native SwiftUI navigation and tab patterns over recreating web-style layout exactly.
- Use the Stitch colors, spacing, and card language as the source of truth.
- Keep mobile cards full width with 16 pt screen margins.
- Avoid heavy shadows, gradients, decorative backgrounds, and nested cards.
- Treat generated content as the center of the experience: the UI should frame it clearly and get out of the way.
