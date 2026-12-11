# font_1 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered atlas results, CSS family handling, DOM face registration, dynamic atlas pages, and glyph baking.

## A failed outline replacement can leave DOM editing on an obsolete face

Low severity. Confirmed by source inspection in `packages/font/src/domFace.ts:139`. Suppose a family has loaded regular and bold private DOM faces, then the regular outline registration is replaced and its source fails before returning bytes. The cleanup keeps the obsolete regular DOM face because that variant is still registered, and the failed replacement is filtered out before face loading. The private family remains in the CSS stack because bold is still available, so regular DOM text can use the obsolete face while the canvas falls back. Cleanup should compare the loaded registration with the current one.
