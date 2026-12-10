# apps.site.Packages review

- Main revision: `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`
- Passes: 1
- Verification: source inspection
- Scope: package index, tab and guide navigation, demos, reference rendering, and asynchronous loading states.

## Findings

1. **A reference response with the wrong JSON shape bypasses the loading error state.** The fetch treats any parsed JSON as a reference and keeps the resolved promise in the per-package cache (`apps/site/Packages/reference/Reference.tsx:17`). The viewer immediately reads reference fields to resolve the module (`apps/site/Packages/reference/ReferenceView.tsx:12`). An incompatible generated file can therefore cause a render failure instead of the reference's load-error message, and reopening the tab in the same page reuses the incompatible response.
