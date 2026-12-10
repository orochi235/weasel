# diagram.part2_2 — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of data-to-scene conversion, drop targeting, image lifetime, grid layout, and connector labels.

## Drop permission can be reused after the pointer moves to a forbidden point

`packages/diagram/src/itemDrop.ts:105` caches the host's drop verdict by target, container, and insertion index. The host also receives the precise pointer position, so it can allow one part of a surface and reject another within the same cache key. Both the preview and release can reuse the first verdict at a new position. Recheck the verdict at release and include the position in the preview cache contract when the host uses it.
