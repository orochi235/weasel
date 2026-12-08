# hud_2 — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered layer and text measurement, pointer routing and press cleanup, React attachment and loupe hooks, text input, and widget contracts.

## A theme change can dismiss an active HUD menu or edit

Medium severity. Confirmed by source inspection in `packages/hud/src/react/useHud.ts` at `useHud` and `useAttachOptions`, and in `packages/hud/src/attach.ts` at `bindHud` cleanup. A new theme provider value supplies a new options object, so the hook detaches and reattaches even when the canvas handle is unchanged. Detach clears widget focus, and the HUD menu host closes its menu on focus loss. A theme change can therefore interrupt keyboard navigation or end an edit on the same canvas. Update paint options without dropping interaction state when the attachment stays on the same canvas.
