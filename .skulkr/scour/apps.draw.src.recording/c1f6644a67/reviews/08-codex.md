# apps.draw.src.part2_2 single-pass review

Reviewed `apps/draw/src/persistence.ts` and `apps/draw/src/prefs.ts` at Weasel main commit `4be5d81b83a65064c415547a4b0bf3416d9990a8`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Legacy paint and preference migrations, storage failures, and import persistence | 1 |

## DRAW22-01 · P3 · A preference blob that fails to parse can still be deleted

At `apps/draw/src/prefs.ts:305`, a JSON parse failure falls through to migration with no parsed preference values. If the target store reports a successful flush, line 322 deletes the legacy record even though nothing was recovered from it. For example, a truncated legacy record on an otherwise writable store can disappear at startup, taking away the only copy available for recovery. A parse failure should preserve the record, as the import already does for an unsupported version.

Evidence is from the parse, migration, and deferred deletion paths. No tests ran. Stopped after the requested single pass.
