# brush single-pass review

Reviewed both files in this Skulkr area at Weasel main commit `de0cefd2b21863013c47074631217af414c4082a`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Shared brush-size keys and option schema validation | 1 |

## BRUSH-01 · P3 · A nonnumeric option can be assigned the shared pixel-size key

At `packages/brush/src/brushSize.ts:19`, the unit check exits early for a nonnumeric leaf. When a supplied schema identifies the configured size option as a string or boolean, the helper still returns a mapping to the shared pixel-size key. A misconfigured tool can therefore use the same storage key as numeric brush sizes instead of getting an error when sharing is configured.

Static review only. Stopped after one pass.
