# Workflow: Create and Activate a Role

## Metadata

- File: `002-create-role-workflow.md`
- App Area: Home / role selection
- Entry Point: Home role control or Change role menu action
- Primary User: A user preparing for a different professional role
- Goal: Create a custom preparation role and make it the active workspace.

## Preconditions

- The user can access Home and the role-selection sheet.
- No API key is required to create a role.

## Workflow

1. **Open saved roles**
   - Screen/Tab: Home.
   - User Action: Tap the role control or choose Change role / Set role from the menu.
   - Expected Result: The role sheet lists saved roles and indicates the active role.

2. **Start creation**
   - Screen/Tab: Role selection.
   - User Action: Choose the add-role action.
   - Expected Result: Create Role opens with blank text fields, idea count 5, and questions per idea 3.

3. **Enter the role**
   - Screen/Tab: Create Role.
   - User Action: Enter a role name and target level; optionally add focus text and adjust counts.
   - Expected Result: The form permits creation when required text is nonblank; ideas range from 1–20 and questions from 1–10.

4. **Save the new role**
   - Screen/Tab: Create Role.
   - User Action: Tap Create role.
   - Expected Result: The creation form closes and the new role appears in the role sheet. The previous active role stays active.

5. **Activate the role**
   - Screen/Tab: Role selection.
   - User Action: Select the newly created role.
   - Expected Result: The role sheet closes; Home displays the new role and an empty idea list.

## Completion Criteria

- The new role remains active after reloading.
- Other roles and their preparation data remain available.

## Edge Cases

- Whitespace-only role name or target level is invalid; focus may be empty.
- Cancelling creation saves nothing and returns to role selection.
- A persistence error is shown without reporting creation/activation success.
- To switch to an existing role, select it in the role sheet; creation is unnecessary.
- Creating/activating a role does not generate ideas. Use the separate idea-generation action after AI setup.
