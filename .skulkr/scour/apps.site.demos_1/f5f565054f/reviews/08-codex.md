# apps.site.demos.part1_1 review

- Main revision: `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`
- Passes: 1
- Verification: source inspection
- Scope: path labs, guides, animation and audio demos, annotation capture, bidi sample UI, and canvas and clip demos.

## Findings

1. **Annotation capture shares its source and result across demo instances.** The instrument uses a module-level pane ref and a module-level latest capture (`apps/site/demos/AnnotationCaptureDemo.tsx:17`). Every capture panel reads that same result, and every instrument resolves its base markup from the same pane ref (`:57`, `:101`). If two instances mount, a capture in one can update the other's preview and use whichever pane last populated the shared ref. Removing one instance can also clear the ref while the other is still mounted.
