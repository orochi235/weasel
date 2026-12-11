# font.outline_1 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered the face interface, contour normalization, embedding lookup, and normal kerning and font-container handling.

## Stroked glyphs can lose a closing edge before a relative move

Low severity. Confirmed by source inspection in `packages/font/src/outline/closeContours.ts:19`. A custom outline parser can emit an unclosed contour followed by a relative move into another contour. Contour normalization leaves that earlier contour open to preserve the origin from which the relative move is measured. The fill still closes the contour implicitly, but an outline stroke leaves a gap on its closing edge. Preserve the next contour's absolute start while explicitly closing the earlier one.
