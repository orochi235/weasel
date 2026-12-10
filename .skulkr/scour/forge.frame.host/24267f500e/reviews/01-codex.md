# forge.frame_1 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered frame lifecycle, capture, document scroll, accessibility rechecks, and CSS variable reporting.

## Overlapping captures can leave one render promise pending

Medium severity. Confirmed by source inspection in `packages/forge/src/frame/capture/mountCapture.tsx:106`. Every render request replaces the same React root with a new keyed view and resolves only when that view reports paint. If a second request replaces the first before its paint callback, the first view can be unmounted or bypassed without resolving or rejecting its caller. Serialize captures on one root or explicitly settle a request that a newer render supersedes.

## CSS variable reports can stay stale after a viewport resize

Low severity. Confirmed by source inspection in `packages/forge/src/frame/cssVarsWatch.ts:43`. The watcher rescans after DOM mutations and explicit story commits. A viewport-only resize can change the computed value of a custom property via a media query without causing either signal. The report can continue showing the pre-resize value until the next unrelated mutation. Viewport changes affecting computed styles should also schedule a scan.
