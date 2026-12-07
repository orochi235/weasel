# labkit.annotations_1 — Codex single pass

Reviewed Weasel main at c1cbb7b3ca6e50574bff36ac5dd65e36e4f22ce3. Static review covered annotation overlays and target observation, options and mark lists, export controls, and associated styles.

## Idle annotation overlays remain in the tab order

Low severity. Confirmed by source inspection in `packages/labkit/src/annotations/AnnotationOverlay.tsx` and `packages/labkit/src/annotations/Annotations.less`. When the active tool does not make marks, the overlay stops taking pointer input but keeps an unconditional tab stop and its annotation keymap. Keyboard navigation can still land on a transparent annotation surface while the instrument's own controls are meant to receive input. Align the idle overlay's keyboard availability with its pointer availability.
