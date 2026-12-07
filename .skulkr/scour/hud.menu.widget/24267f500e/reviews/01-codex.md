# hud.menu_1 — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered widget mounting and focus, accessibility, color pickers, menu placement inputs and drawing, and number-chip repeat. Compared candidates with the existing HUD menu defects.

## A held number chip can keep repeating after its row changes

Medium severity. Confirmed by source inspection in `packages/hud/src/menu/chipRepeat.ts` at `createChipHold` and `packages/hud/src/menu/menuWidget.ts` at `setEntries`. The repeat timer captures the original row and checks that object's disabled state. A live menu update replaces the entries without stopping or reconciling the timer. With the pointer stationary, repeats can continue to invoke the old row's step behavior after that row was removed, disabled, or rebound. Revalidate the held chip when the entries change or before each repeat.
