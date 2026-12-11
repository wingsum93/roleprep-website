# Workflow: Configure an AI Provider and Agent 1 Model

## Metadata

- File: `003-ai-setup-workflow.md`
- App Area: Settings / AI Configuration
- Entry Point: Settings → Agent 1
- Primary User: A user supplying their own AI provider key
- Goal: Save a usable provider and model for topic, question, and reference-answer generation.

## Preconditions

- The user has an API key for a provider with a supported chat-model catalog.
- Provider verification requires a network connection.

## Workflow

1. **Open the model picker**
   - Screen/Tab: Settings.
   - User Action: Select Agent 1.
   - Expected Result: The model picker opens, showing configured provider groups or an empty configuration state.

2. **Open provider management**
   - Screen/Tab: Agent 1 model selection.
   - User Action: Choose the provider-management action.
   - Expected Result: Model Providers opens with provider tiles and the default provider detail.

3. **Verify a provider**
   - Screen/Tab: Model Providers.
   - User Action: Select a provider, enter its endpoint domain and API key, and tap Verify & Save Provider.
   - Expected Result: “Verifying...” appears. Success shows a saved confirmation and “Key linked”; failure shows an error and does not save the new draft.

4. **Choose a model**
   - Screen/Tab: Agent 1 model selection.
   - User Action: Close provider management, browse the updated groups, optionally search with at least two characters, and select a model.
   - Expected Result: The chosen provider/model is selected in the picker; a valid prior choice is restored when possible.

5. **Save the model selection**
   - Screen/Tab: Agent 1 model selection.
   - User Action: Save and return to Settings.
   - Expected Result: Settings shows the chosen model. Future idea/question/answer generation uses this selection.

## Completion Criteria

- A provider key is linked and an Agent 1 model selection is saved.
- The configured choice survives reload.

## Edge Cases

- Saving with a blank endpoint/key is unavailable or rejected.
- OpenCode appears as a provider tile but currently has no selectable chat models.
- An already linked provider shows read-only endpoint/key details. Clear API Key first to replace the key through the current UI.
- Clearing a key retains provider metadata but removes that provider from configured-model lists. A previous Agent 1 choice can still reference it and fail generation until repaired.
- Closing the model picker without Save does not commit a newly selected model.
- Agent 2/3 have equivalent configuration pickers, but they do not control current generation calls.
