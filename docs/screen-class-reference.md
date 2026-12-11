# Screen Reference

A quick map of RolePrep screens and the small SwiftUI widgets that shape them.

## Main Screens

| Friendly name | Swift type | Where it appears | Purpose |
| --- | --- | --- | --- |
| App shell | `AppRootView` | App entry | Hosts tabs, navigation, sheets, settings, and onboarding. |
| Home | `HomeScreen` | Home tab | Shows the active role, ideas, idea editing, and idea count settings. |
| Practice placeholder | `AppTabPlaceholderView` | Practice tab | Temporary screen for future practice workflows. |
| History | `HistoryScreen` | History tab | Shows local AI activity grouped by time. |
| Settings | `SettingsScreen` | Settings tab, settings sheet, settings route | Manages AI setup, appearance, account, and support options. |
| Onboarding | `OnboardingScreen` | First-run full-screen cover | Introduces the app and helps the user pick a first role. |
| Role selection | `RoleSelectionSheet` | Sheet from Home/app router | Lets the user switch roles or start creating one. |
| Create role | `CreateRoleSheet` | Sheet inside role selection | Creates a role with level, focus, idea count, and question count. |
| Question practice | `QuestionPracticeScreen` | Home route from an idea | Generates and lists practice questions for one idea. |
| Answer practice | `AnswerPracticeScreen` | From a question in question practice | Generates and displays a model answer for one question. |
| Chat model selection | `ModelSelectionScreen` | Settings sheet | Searches, browses, selects, and saves an LLM chat model. |
| LLM provider manager | `LLMProviderScreen` | Full-screen cover from model selection | Adds, edits, deletes, and verifies LLM providers. |
| Voice model selection | `VoiceModelSelectionScreen` | Settings sheet | Searches, browses, selects, and saves a voice model. |
| Voice provider manager | `VoiceProviderScreen` | Full-screen cover from voice model selection | Adds, edits, deletes, and verifies voice providers. |
| Role route placeholder | `AppTabPlaceholderView` | `AppRoute.roleSelection` | Temporary role-selection route screen. |
| Knowledge map placeholder | `AppTabPlaceholderView` | `AppRoute.knowledgeMap(roleID:)` | Temporary topic map route screen. |
| Weak topics placeholder | `AppTabPlaceholderView` | `AppRoute.weaknessDashboard` | Temporary weak-area route screen. |
| Component gallery | `RolePrepComponentGalleryView` | Preview/dev screen | Shows shared UI components for design checks. |

## Screen Widgets

| Screen area | Small widget names |
| --- | --- |
| App shell | `AppTabPlaceholderView` |
| Home | `HomeIdeasHeader`, `HomeIdeaCountSettingsSheet`, `HomeCountStepper`, `IdeaRow` |
| Onboarding | `OnboardingIntroPage`, `OnboardingRoleSelectionPage`, `PresetRoleRow`, `OnboardingBackground`, `OnboardingIllustration`, `OnboardingBadge`, `OnboardingCopy`, `OnboardingProgressDots` |
| Role selection | `AddRoleCard`, `CreateRoleSheet`, `RoleCountStepper` |
| Question practice | `QuestionPracticeRow` |
| Answer practice | `AnswerPracticeErrorBanner`, `AnswerPracticeHeaderOffsetKey` |
| History | `HistoryEventSectionView`, `HistoryEventRow` |
| Settings | `RolePrepSettingsSection`, `ThemeSettingsRow`, `ThemeToggleButton`, `SettingsModelSummaryView`, `RolePrepSettingsDivider`, `SettingsViewPreview` |
| Chat model selection | `ModelSelectionContent`, `ModelSelectionSectionList`, `ModelSelectionSectionView`, `ModelSelectionProviderHeader`, `ModelSelectionRowsCard`, `ModelSelectionRow`, `ModelSelectionErrorMessage`, `ModelSelectionEmptyState`, `ModelSelectionNoResultsState`, `ModelSelectionManageProviderButton` |
| LLM provider manager | `LLMProviderRow` |
| Voice model selection | `VoiceModelSelectionContent`, `VoiceModelSelectionSectionList`, `VoiceModelSelectionSectionView`, `VoiceModelSelectionProviderHeader`, `VoiceModelSelectionRowsCard`, `VoiceModelSelectionRow`, `VoiceModelSelectionErrorMessage`, `VoiceModelSelectionEmptyState`, `VoiceModelSelectionNoResultsState`, `VoiceModelSelectionManageProviderButton` |
| Voice provider manager | `VoiceProviderRow` |

## Shared UI Widgets

| Friendly name | Swift type | Purpose |
| --- | --- | --- |
| Role chip | `RoleCapsule` | Compact role label or selected-role row. |
| Role icon button | `RoleIconButton` | Small icon button tuned for role actions. |
| App button | `RolePrepButton` | Primary or secondary action button. |
| Card | `RolePrepCard` | Standard rounded content container. |
| Empty state | `RolePrepEmptyStateView` | Empty, missing, or error-state layout. |
| Q&A card | `RolePrepExpandableQACard` | Expandable question and answer card. |
| Icon button | `RolePrepIconButton` | Design-system icon-only button. |
| Knowledge card | `RolePrepKnowledgeCard` | Topic card with chips and optional action. |
| Knowledge chip | `RolePrepKnowledgeCardChip` | Small label inside a knowledge card. |
| Progress summary | `RolePrepProgressSummaryCard` | Summary card for progress metrics. |
| Progress metric | `RolePrepProgressSummaryMetric` | One metric inside the progress summary. |
| Section header | `RolePrepSectionHeader` | Section title with optional trailing control. |
| Settings row | `RolePrepSettingsRow` | Row layout for settings lists. |
| Status chip | `RolePrepStatusChip` | Small status label with tone styling. |
| Progress bar | `RolePrepProgressBar` | Thin progress indicator. |
| Text field | `RolePrepTextField` | Styled plain text input. |
| Secure field | `RolePrepSecureField` | Styled secret/API-key input. |
| Input shell | `RolePrepInputContainer` | Shared field container used by text and secure inputs. |
| Text editor | `ComposeTextEditView` | Multi-line editor with optional actions. |
| Text editor action | `TextEditActionButton` | Small icon action inside the text editor. |
| Loading dots | `DotProgressView` | Animated dot loading indicator. |
| Chip flow | `RolePrepChipFlow` | Wraps chips inside knowledge cards. |

## Shared Styles And Helpers

| Friendly name | Swift type | Purpose |
| --- | --- | --- |
| Primary button style | `RolePrepPrimaryButtonStyle` | Main filled button styling. |
| Secondary button style | `RolePrepSecondaryButtonStyle` | Outlined/secondary button styling. |
| Settings row button style | `RolePrepSettingsRowButtonStyle` | Tap styling for settings rows. |
| Role icon button style | `RoleIconButtonStyle` | Press styling for role icon buttons. |
| Answer header offset key | `AnswerPracticeHeaderOffsetKey` | Tracks when the answer header should collapse. |

## File Map

| Area | Files |
| --- | --- |
| App shell and routes | `RolePrep/App/AppRootView.swift`, `RolePrep/App/AppRoute.swift` |
| Home | `RolePrep/Features/Home/HomeScreen.swift` |
| Onboarding | `RolePrep/Features/Onboarding/OnboardingScreen.swift` |
| Role selection | `RolePrep/Features/RoleSelection/RoleSelectionSheet.swift` |
| Question and answer practice | `RolePrep/Features/QuestionPractice/QuestionPracticeScreen.swift`, `RolePrep/Features/QuestionPractice/AnswerPracticeScreen.swift` |
| History | `RolePrep/Features/History/HistoryScreen.swift` |
| Settings | `RolePrep/Features/Settings/SettingsScreen.swift` |
| LLM setup | `RolePrep/Features/ChooseLLMProvider/ModelSelectionScreen.swift`, `RolePrep/Features/ChooseLLMProvider/LLMProviderScreen.swift` |
| Voice setup | `RolePrep/Features/VoiceModelSelect/VoiceModelSelectionScreen.swift`, `RolePrep/Features/VoiceModelSelect/VoiceProviderScreen.swift` |
| Shared UI | `RolePrep/Core/UI/Components`, `RolePrep/Core/UI/Design/Design.swift` |
