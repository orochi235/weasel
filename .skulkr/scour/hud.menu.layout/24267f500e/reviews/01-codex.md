# hud.menu_2 — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered menu placement, text measurement and editing, bidirectional typed lines, and value-row rendering.

## Text insertion can leave the caret inside a newly joined grapheme

Low severity. Confirmed by source inspection in `packages/hud/src/menu/textEdit.ts` at `splice`, `clusterStep`, and `editKey`. A replacement puts the caret immediately after the inserted code points without checking the new text's grapheme boundaries. Inserting a base character before a standalone combining mark joins the two into one grapheme and puts the caret between them. A subsequent deletion can remove only part of that grapheme, despite the editor treating whole graphemes as its movement and deletion units. Reconcile the caret with the grapheme boundaries after a splice.
