# apps.site.demos.part2_1 single-pass review

Reviewed the 28 files in the Skulkr area manifest at Weasel main commit `4be5d81b83a65064c415547a4b0bf3416d9990a8`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Demo lifecycle, editing sessions, export previews, font settings, and graph interactions | 1 |

## DEMO21-01 · P3 · Overlapping font demos can leave a global fallback policy behind

`apps/site/demos/FontFallbackDemo.tsx:67` saves the current process-wide fallback policy at mount and restores it unconditionally on unmount. If one instance changes the policy and a second instance mounts before the first unmounts, the second saves the first instance's temporary value. Unmount the first and then the second. The last cleanup reinstates the first instance's temporary policy after both demos are gone, affecting text elsewhere on the page. The original policy should survive overlapping demo lifetimes.

Evidence is from static inspection of the mount and cleanup effects and the global policy setter. This requires overlapping instances. No browser tests ran. Stopped after the requested single pass.
