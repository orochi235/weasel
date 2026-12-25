## Replacing an answer source can leave answers cached from the previous source
- where: packages/labkit/src/config/asker.ts:52 (useAskedSchema)
- scenario: Replace a trial's instrument answer source with one reporting a different measured size but the same initial revision, such as 0. With the same schema and trial ID, the asked schema keeps its identity and consumers keyed by it retain the old answer until the revision changes. The replacement source should trigger a fresh evaluation.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/asker.ts
- size: line
- cause: memo dependencies omit source identity
- confidence: sure

## Presence checks between auto resolvers can make the result depend on schema order
- where: packages/labkit/src/config/autoConfig.ts:129 (demand)
- scenario: Give auto fields a and b the resolvers `c => 'b' in c ? 10 : 1` and `c => 'a' in c ? 20 : 2`. Declaring a first gives a=10 and b=2. Declaring b first gives a=1 and b=20. Both resolvers depend on each other's answers, so changing schema order should never silently choose a different result.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/autoConfig.ts
- size: function
- cause: presence checks suppress in-flight dependencies
- confidence: sure

## Cloning a nested config group inside an auto resolver throws
- where: packages/labkit/src/config/autoConfig.ts:139 (demand)
- scenario: An object resolver uses `structuredClone(c.grid as { size: number })` to copy a grid group. The copy works when grid.size is pinned. Once grid.size goes auto, the same callback throws DataCloneError because it receives a proxy in place of the plain group. It should be able to copy the effective group in either state.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/autoConfig.ts
- size: design
- cause: public config values expose internal demand proxies
- confidence: sure

## The documented report effect fails to republish an unchanged result after unpinning
- where: packages/labkit/src/config/autoReports.ts:66 (useAutoReports)
- scenario: Use the README's effect with dependencies `[reportAuto, built.count]` to report a computed count of 12. Pin at the reported value, then unpin while the build still computes 12. The old report is invalid in the new auto stretch, but the callback is stable and the count has not changed, so the effect never publishes the current result. The row should show 12 again through the documented reporting pattern.
- evidence: read
- severity: medium
- fix: packages/labkit/README.md
- size: design
- cause: report callback and documented effect do not observe auto stretches
- confidence: sure

## A delayed report from a previous auto stretch can overwrite the current result
- where: packages/labkit/src/config/autoReports.ts:66 (useAutoReports)
- scenario: An instrument starts an asynchronous build while count is auto. Pin count, change another input, then unpin count and report the new build's result. If the first build settles afterward and calls its captured report callback, that result gets the current epoch and overwrites the fresh result in the panel and annotation snapshot. An earlier stretch's result should be discarded.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useTrialConfig.ts
- size: design
- cause: report epoch captured at delivery
- confidence: sure

## Pinning only hides reports and retains their payloads
- where: packages/labkit/src/config/autoReports.ts:65 (useAutoReports)
- scenario: Report a generated array for an auto list and pin the setting. Its report drops out of the public map, but the held map keeps the full array for as long as the trial stays mounted unless the instrument explicitly withdraws or replaces it. A report submitted while pinned is also stored even though it can never become visible. Pinning should release the old report, and pinned submissions should be ignored.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/autoReports.ts
- size: function
- cause: report state is filtered on read only
- confidence: sure

## Auto modifiers promise behavior on action buttons that cannot hold auto values
- where: packages/labkit/src/config/baseNode.ts:172 (BaseNode.auto, initial, quote)
- scenario: Declare `f.action(() => {}).initial(AUTO).quote()` on a button, using the same fluent modifiers offered on actual settings. It typechecks and carries the auto metadata, but the auto eligibility check rejects action leaves, so the button silently ignores the modifiers. The builder should reject these combinations.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/compound.ts
- size: design
- cause: valueless nodes inherit value-only modifiers
- confidence: sure

## Binding an action discards the receiver used by a prefs action method
- where: packages/labkit/src/config/boundAction.ts:18 (boundAction)
- scenario: A prefs action drawn through labkit declares `run() { save(this.name); }` as a method on its typed leaf. Prefs invokes the method through the leaf, so it can read its label. Labkit extracts the method and calls it as a plain function, so reading this.name throws. Binding the extra context should preserve the action's receiver.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/boundAction.ts
- size: line
- cause: extracted method called without its receiver
- confidence: sure

## Relabeling an enum can introduce choices outside the inferred config type
- where: packages/labkit/src/config/builder.ts:135 (EnumNode.labels)
- scenario: Start with `f.enum('fast', ['fast', 'accurate'])` and accidentally type `{ value: 'acurate', label: 'Accurate' }` in the label overrides. The call typechecks and the panel offers and writes acurate, while the instrument still sees the type 'fast' | 'accurate' and may index a lookup with the unexpected value. Relabeling should reject a value outside the declared choices.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/builder.ts
- size: design
- cause: option replacements are unconstrained by the enum value type
- confidence: sure

## Files read

packages/labkit/src/config/asker.ts
packages/labkit/src/config/auto.ts
packages/labkit/src/config/autoConfig.ts
packages/labkit/src/config/autoReports.ts
packages/labkit/src/config/baseNode.ts
packages/labkit/src/config/boundAction.ts
packages/labkit/src/config/builder.ts

<!-- done: 9 findings, files read: 7 -->
