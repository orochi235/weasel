# hud_1 — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered HUD binding and focus, accessibility mirroring, hover, font registration, and layer rendering and dependencies. Compared candidates with the existing HUD defects.

## A highlight change can discard a host update to the active descendant

Low severity. Confirmed by source inspection in `packages/hud/src/accessibleMirror.ts` at `pointActive` and `unpointActive`. The mirror saves the host's active descendant when it first takes ownership. If the host replaces the attribute while the mirror is active, a highlight-only render points it back into the mirror without saving the new host value. A later detach then restores the original value. The existing conditional cleanup preserves host changes only when no intervening mirror render takes the attribute again. Detect that ownership was superseded before writing the next highlight.
