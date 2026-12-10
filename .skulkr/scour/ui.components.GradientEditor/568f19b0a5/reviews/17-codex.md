# ui.components.GradientEditor — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. Static review of the editor, stop selection and focus, and geometry overlay.

## Findings

### [Low] A delayed stop commit can pull keyboard focus back into the editor

`packages/ui/src/components/GradientEditor/GradientStops.tsx:96` records whether the handle should take focus and calls `focus()` whenever that request lands. `packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:41` keeps the request pending until a caller applies the matching stop list. A caller applying a structural edit asynchronously can therefore finish after the user has tabbed to another control. The response pulls focus back to a stop, redirecting subsequent keyboard input. The landing checks the stop list but does not check whether focus has since left the interaction.
