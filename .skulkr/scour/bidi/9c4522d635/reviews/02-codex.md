# bidi single-pass review

Reviewed the bidi area at Weasel main commit `de0cefd2b21863013c47074631217af414c4082a`. The manifest contains eleven files.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Analysis and line-ordering interfaces, conformance fixture validation, and table lookups | 1 |

## BIDI-01 · P3 · The conformance fixture parser can silently read a corrupted field as a different test case

The hexadecimal conversions at `packages/bidi/src/__fixtures__/parseConformance.ts:103` and line 181 accept a valid numeric prefix followed by invalid text. The subsequent integer checks see only the converted prefix. A damaged fixture field can thus exercise a different code point or direction mask without producing the parser's line-numbered error.

Static review only. No defect in production text rendering is asserted by this finding. Stopped after one pass.
