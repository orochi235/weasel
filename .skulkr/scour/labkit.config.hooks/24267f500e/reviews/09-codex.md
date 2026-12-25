## A Corn heading absorbs an unrelated Corner control
- where: packages/labkit/src/config/stutter.ts:32 (grownFrom)
- scenario: Put a compact boolean named Corner first in a Corn section, such as a plot's controls for placing a crop marker. The suffix test accepts Corn + er and headingLeaf promotes the control into the title, removing its distinct visible row label. Corner should remain a separate row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: lexical prefix and suffix alone treated as proof of inflection
- confidence: sure

## Exported group defaults store keys for buttons and aliases
- where: packages/labkit/src/config/toPrefs.ts:65 (defaultsOf)
- scenario: Export a group containing a number and an action button through prefsFromConfig. The generated object default owns the button key with value undefined, although the builder's defaults omit that key because actions hold no value. The same happens for an alias, label or separator. Reading the export back through f.prefs also inserts these valueless keys into its defaults.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/fromPrefs.ts
- size: line
- cause: exported and imported defaults skip encodings but count valueless leaves
- confidence: sure

## Expanded aliases can report an external target as enabled when its schema disables it
- where: packages/labkit/src/config/visible.ts:78 (statusAt)
- scenario: A schema drawn over preferences contains shortcut: f.alias('snap'), while the external snap leaf is disabled by a group switch. The alias row's own path answers disabled because prefStatusAt follows the alias. Asking the lab source about the expanded target path snap answers enabled because prefStatusAt walks only the panel's own group for that path. The external leaf's own status should survive expansion.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: external schema is used only to narrow an alias node reached in the local tree
- confidence: sure

## A compound field can disappear inside its own open dialog
- where: packages/labkit/src/config/visible.ts:194 (withRowShown)
- scenario: Call conditionedLeaf for the object field options.advanced, whose own showIf reads options.advanced.enabled. While the dialog changes enabled to false, withRowShown removes the condition from options and stops there, leaving advanced's condition in force. Applying conditions drops advanced and falls back to the original unconditioned leaf, so its conditionally hidden fields can all reappear. The dialog should keep its edited field present and continue applying the conditions inside it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: path walk ends at the first compound leaf
- confidence: sure

## Schema walks miss visibility conditions supplied by rules
- where: packages/labkit/src/config/visible.ts:227 (isConfigNodeShown)
- scenario: A rule adds showIf on a value or number leaf keyed size, reading an enabled switch. With the switch off, isRowVisible reads the resolved condition and hides Size, but a shape walk calling isConfigNodeShown with that same resolved schema reports it shown because the builder leaf has no showIf annotation. The two readers should agree on the node's resolved condition.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: condition is read from the unresolved annotation bag
- confidence: sure

## Numeric dictionary paths lose their value type
- where: packages/labkit/src/config/types.ts:354 (ConfigKeyNamed)
- scenario: A typed trial config contains a numbered table as Record<number, string>, declared with f.value. ConfigPath admits table.3, but setConfig('table.3', false) also typechecks because ValueAtPath falls back to unknown. The numeric index key's template type is broader than the literal segment, so the current comparison never matches it. The setter should require a string at that path.
- evidence: read
- severity: low
- fix:
- size: design
- cause: template key assignability checked in the wrong direction for index signatures
- confidence: sure

## Action state queried at an alias path ignores the target action
- where: packages/labkit/src/config/visible.ts:140 (isRowActive)
- scenario: Create an action snap whose activeIf reads grid and add shortcut: f.alias('snap'). With grid on, the stock alias control uses snap's path and is pressed, while the lab source's stateAt('shortcut') reports inactive because isRowActive never follows the local alias. With an external schema, it looks up shortcut in that schema rather than following of to snap, so a differently named external alias also reports inactive.
- evidence: read
- severity: low
- fix:
- size: function
- cause: active state looks up literal paths without resolving alias targets
- confidence: sure

## Files read

packages/labkit/src/config/storedDefault.ts
packages/labkit/src/config/stutter.ts
packages/labkit/src/config/toPrefs.ts
packages/labkit/src/config/types.ts
packages/labkit/src/config/useConfigSchema.ts
packages/labkit/src/config/useResolvedConfig.ts
packages/labkit/src/config/visible.ts

<!-- done: 7 findings, files read: 7 -->
