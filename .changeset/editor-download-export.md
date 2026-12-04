---
'@weasel-js/editor': minor
---

`downloadExport(write, options)` runs an export the user asked for, downloads the file, and tells its warnings or its failure in a toast.

`write` gets a `warn` callback to pass as an export's `onDiagnostic` and returns `{ blob, name }`, synchronously or as a promise. `options.warningsId` names the warnings toast so the next export replaces it, and `options.failure` titles the toast shown when `write` throws.

<!-- entry: api -->
