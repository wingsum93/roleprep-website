# Workflow: First-Run Onboarding

## Metadata

- File: `001-onboarding-workflow.md`
- App Area: First launch
- Entry Point: Launch with no saved roles
- Primary User: A new interview-preparation user
- Goal: Start with a useful role and preparation topics without configuring AI first.

## Preconditions

- The local workspace contains no saved roles.
- No API key or network connection is required for the bundled content.

## Workflow

1. **Read the introduction**
   - Screen/Tab: Onboarding introduction.
   - User Action: Open the app and move to the next onboarding page.
   - Expected Result: The app presents preset role choices; onboarding cannot be dismissed interactively.

2. **Choose a role**
   - Screen/Tab: Onboarding role selection.
   - User Action: Select Senior iOS Engineer, Product Manager, Backend Engineer, or Senior Android Developer.
   - Expected Result: The selected role is highlighted. The first preset is selected initially.

3. **Confirm the selection**
   - Screen/Tab: Onboarding role selection.
   - User Action: Confirm the selected role.
   - Expected Result: The app saves the role as active and copies its bundled topics; Home opens with those topics.

## Completion Criteria

- Home shows the selected role and its seeded ideas.
- Relaunching with saved roles does not show onboarding again.

## Edge Cases

- A preset-load failure leaves an error and no usable selection.
- Confirming without a selection shows “Choose a role to continue.”
- A save failure leaves onboarding showing an error. Current saves can be partial; the proposed website should make this operation atomic and safe to retry.
- API configuration is completed separately before AI generation; it is not a step in current onboarding.
