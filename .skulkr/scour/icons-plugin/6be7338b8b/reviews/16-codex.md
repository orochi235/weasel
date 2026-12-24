# icons-plugin — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered source and chunk parsing, reference collection and rewriting, table discovery, development catalog updates, and virtual variant generation. Compared candidates with the existing plugin defect list.

## Rewriting a bare icon name can fail for a valid custom namespace

Low severity. Confirmed by source inspection in `packages/icons-plugin/src/rewrite.ts` at `rewriteIconCalls` and in `packages/icons/src/names.ts` at `refFor`. The rewrite checks the source argument before qualification, while the final reference also includes the publisher's namespace. The namespace rules accept characters that require escaping in JavaScript literals. The generated output does not consistently serialize the complete reference as a JavaScript string, so a valid custom table can fail to build or resolve the wrong reference. Serialize the complete qualified value with a JavaScript string-literal encoder.
