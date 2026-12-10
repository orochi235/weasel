# apps.site.demos.part5_2 review

- Main revision: `effc2d7db0de8bd74b3e54c13aa3274d998afb6f`
- Passes: 1
- Verification: source inspection
- Scope: sequence diagrams, shape tools, skinning, slide navigation, type, and path-editing labs.

## Findings

1. **Adjusting skin falloff during playback restarts both rigs at the straight pose.** Changing falloff rebuilds the skin map, and `useRig` rebinds when that map changes (`apps/site/demos/SkinDemo.tsx:63`, `packages/core/src/animation/rig/useRig.ts:14`). The playback effect depends on that rig and recreates both looping tracks from the straight pose (`SkinDemo.tsx:72`). Because the falloff slider stays enabled during playback (`:103`), a drag can repeatedly reset the comparison, making both arms snap back even though only the skinned arm's weights changed.
