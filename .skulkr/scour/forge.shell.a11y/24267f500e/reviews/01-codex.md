# forge.shell.part1_2 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered workshop routing and composition, trial hosting, accessibility results and highlighting, and config answers.

## Keyboard users cannot highlight an individual accessibility result

Low severity. Confirmed by source inspection in `packages/forge/src/shell/a11y/A11yPanel.tsx:41`. Each result node has a focus handler for highlighting its specific target, but the handler sits on a list item with plain text and no keyboard focus target. Tabbing to the help link highlights every target for that finding. When a finding has multiple targets, keyboard users cannot isolate one in the story. Give each result node a keyboard-accessible highlight control.
