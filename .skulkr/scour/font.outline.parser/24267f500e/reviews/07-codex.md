# font.outline_2 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered local font variant selection, parser dispatch, and glyph outline and metric behavior for ordinary font faces.

## A joined width qualifier can register a wide face at normal width

Low severity. Confirmed by source inspection in `packages/font/src/outline/localFonts.ts:95`. The filter rejects a style such as Wide Thin but requires word boundaries around Wide and Cond, so joined forms such as WideThin pass. The weight reader recognizes Thin in the same string. If no plain Thin face is present for that family, the wide face can then occupy the normal-width outline slot. Text can change width when rendering switches to outlines. Width filtering should recognize joined names consistently with weight and slant detection.
