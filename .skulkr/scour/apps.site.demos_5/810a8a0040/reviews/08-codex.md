# apps.site.demos.part3_1 review

- Main revision: `effc2d7db0de8bd74b3e54c13aa3274d998afb6f`
- Passes: 1
- Verification: source inspection
- Scope: site demos from Keymap through Measure, including settings, selection, layout, loupe, and 3D lines.

## Findings

1. **The 3D Lines demo can show an empty stage when its WebGL context is unavailable.** The drawing effect returns if the overlay canvas cannot obtain WebGL2, without setting any state for that case (`apps/site/demos/Lines3dDemo.tsx:72`). The underlying scene canvas deliberately suppresses its own node drawing and the overlay has no fallback content (`:93`). A user can get an empty stage without an indication that the renderer failed to initialize.
