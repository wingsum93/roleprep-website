# Workflow: Generate and Read a Reference Answer

## Metadata

- File: `007-reference-answer-workflow.md`
- App Area: Question Practice → Answer Practice
- Entry Point: Tap a saved question
- Primary User: A user learning how to structure an interview answer
- Goal: Read a saved Cantonese model answer to a question.

## Preconditions

- The question, parent idea, and role exist.
- For a new answer, Agent 1 must be configured and a network connection available.
- Reading an already saved answer does not require an AI call.

## Workflow

1. **Open the question**
   - Screen/Tab: Question Practice.
   - User Action: Tap a question.
   - Expected Result: Answer Practice shows the question and either its saved answer or a Generate answer button.

2. **Generate a missing answer**
   - Screen/Tab: Answer Practice.
   - User Action: Tap Generate answer when no answer exists.
   - Expected Result: “Generating answer...” feedback replaces the button while AI prepares the reference text.

3. **Read the result**
   - Screen/Tab: Answer Practice.
   - User Action: Read and scroll the generated content.
   - Expected Result: A formatted Cantonese Markdown answer appears; the question collapses into a compact header while scrolling. The answer is saved and the question is marked `answered`.

4. **Return later**
   - Screen/Tab: Question Practice / Answer Practice.
   - User Action: Navigate back and reopen the question.
   - Expected Result: The saved answer appears without another generation request.

## Completion Criteria

- The answer survives reloading and its generation is recorded in History.
- The parent idea is not automatically marked complete.

## Edge Cases

- A missing question shows a not-found state and asks the user to go back.
- A failed/empty response leaves no new answer, shows a dismissible error banner, and allows another generation attempt. The banner is scheduled to disappear after ten seconds.
- There is no visible answer-regeneration button once loaded, no user-response form, and no scoring step.
- `answered` indicates generated reference content, not demonstrated interview proficiency.
