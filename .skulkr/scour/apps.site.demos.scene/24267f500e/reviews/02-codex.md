# apps.site.demos.part4_5 review

- Main revision: `effc2d7db0de8bd74b3e54c13aa3274d998afb6f`
- Passes: 1
- Verification: source inspection
- Scope: routing, rulers, sanding, scales, scene demos, and scroller styles.

## Findings

1. **A Routing demo press can outlive the demo when pointer capture is unavailable.** The demo opens a pointer session without keeping its cancellation handle (`apps/site/demos/RoutingDemo.tsx:315`). The session installs document and window listeners and attempts pointer capture on a best-effort basis (`packages/routing/src/interactions/pointerSession/pointerSession.ts:120`, `:211`). If capture was unavailable and the demo unmounts mid-press, there is no capture-loss event or component cleanup to end that session immediately. It can continue processing input against the detached demo until it receives a terminating event.
