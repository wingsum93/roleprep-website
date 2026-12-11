# Workflow: Configure a Voice Model

## Metadata

- File: `008-voice-configuration-workflow.md`
- App Area: Settings / Voice Model
- Entry Point: Settings → Voice Model
- Primary User: A user saving a future transcription preference
- Goal: Save a supported provider and voice-model selection.

## Preconditions

- This is a configuration-only feature; no recording/transcription screen is connected.
- A configured ChatGPT or OpenRouter provider is needed for selectable models. Adding a key requires online verification.

## Workflow

1. **Open voice preferences**
   - Screen/Tab: Settings.
   - User Action: Select Voice Model.
   - Expected Result: Voice model selection shows supported configured-provider groups or an empty state.

2. **Configure a provider if needed**
   - Screen/Tab: Voice model selection / Voice Providers.
   - User Action: Open provider management, choose ChatGPT or OpenRouter, enter domain/key, and verify/save; then close management.
   - Expected Result: A supported provider becomes available in the picker. The provider/key is shared with chat settings.

3. **Select and save the model**
   - Screen/Tab: Voice model selection.
   - User Action: Browse or search with at least two characters, select a voice model, and Save.
   - Expected Result: Settings shows the chosen voice model and restores it after reload.

## Completion Criteria

- The provider/model preference is saved; no audio recording or transcription begins.

## Edge Cases

- ChatGPT has three voice-model entries; OpenRouter exposes all ten catalog entries.
- An unsupported/missing configured provider does not appear in the voice picker.
- Verification errors prevent saving the new provider draft.
- Clearing a shared provider key can also affect chat generation.
- Current voice Save can reset Agent 2/3 choices. The proposed website should preserve all unrelated preferences.
