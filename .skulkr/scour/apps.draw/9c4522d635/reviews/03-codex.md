# apps.draw review

- Main revision: `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`
- Passes: 1
- Verification: source inspection
- Scope: icons, browser test configuration and assertions, Vite configuration, callback and export indexing, and trait schema extraction.

## Findings

1. **Source-index collisions can link to another package's declaration.** The index keeps the first declaration for each bare name across the repository (`apps/draw/vite-plugin-source-index/exportInfo.ts:36`). Its consumer also looks up by bare name (`apps/draw/src/dev/sourceLookup.ts:10`). Distinct declarations already share names, including the geometry, gesture, and SVG animation `Point` types. The lookup cannot return the appropriate declaration and documentation for every one of those namesakes.
