---
packages: [prefs-editor, prefs]
---

# 12.5 Editing a schema

A **schema editor** edits a prefs schema as data: its tree of groups, sections, and leaves, each node's attributes,
and its conditions, beside a live preview of what the schema draws. Two packages split it. `@weasel-js/prefs/edit` is
the model: pure functions that take a schema and return the edited one, print it as TypeScript, diff it against a
baseline, and keep drafts, with no React and no DOM. `@weasel-js/prefs-editor` draws the editor over that model.

| Import | Carries | React |
|---|---|---|
| `@weasel-js/prefs/edit` | Everything under [The edit model](#the-edit-model). | None. `@weasel-js/prefs` takes `react` as an optional peer for its `react` subpath only. |
| `@weasel-js/prefs-editor` | `PrefSchemaEditor`, `AssetEditor`, `PrefConditionEditor`, their props types, `EditorAction`, `PREF_SCHEMA_EDITOR_PREFS`, `PrefSchemaEditorPrefs`, `SubmitChanges`, `SentAsset`, and `SubmitAssets`. | React and a DOM throughout. Peers: `react` and `react-dom` (`>=18`) and `@weasel-js/core`, whose root it imports. |
| `@weasel-js/prefs-editor/style.css` | The editor's styles. An app imports it, and `@weasel-js/ui/style.css` too, since the editor draws with the UI kit's components. | |

`prefs-editor` depends on `@weasel-js/prefs`, `@weasel-js/ui`, `@weasel-js/ui-canvas`, `@weasel-js/ui-input`,
`@weasel-js/icons`, `@weasel-js/gestures`, `@weasel-js/routing`, and `react-aria-components`; its tier is `other`.
[§1.2](../01-orientation/02-packages.md)'s map gives it as React and a browser, needing `core`.

Neighbors: what a schema, a leaf, a group, a section, and a condition are is [§12.1](01-schemas.md); stores are
[§12.2](02-stores.md); every surface a schema draws on, the preview's `PrefsForm` among them, is
[§12.4](04-one-schema-every-surface.md). The registered actions an `action` leaf fires are
[§5.3](../05-input/03-actions.md); the icons the icon picker lists are [§11.4](../11-app-chrome/04-icons.md); the UI
kit is [§11.1](../11-app-chrome/01-the-ui-kit.md).

## The edit model

Every edit returns a new root and leaves its input alone; a function typed `<R extends SchemaRoot>` returns the root's
own type. `SchemaRoot` is `PrefGroup | PrefSection` (a preferences schema, or a node's property schema);
`SchemaNode` is `PrefLeaf | PrefGroup | PrefSection`; `ChildMap` is a node's children by key.

Two kinds of path, never interchangeable:

- A **tree path** is a node's address: its keys from the root down, joined by `/`, each step escaped as a JSON
  Pointer step (`~1` for a `/`, `~0` for a `~`). `null` is the root.
- A **value path** is where a leaf's value is read and written: every key down to it but a section's, joined by `.`.
  A field of a list's or a map's entry is read in every entry, so the entry's step is `*` (`'phases.*.mode'`).

### Tree paths and walking

| Function | Returns |
|---|---|
| `nodeAt(root, path)` | The node at a tree path, or `undefined`. |
| `childrenOf(node)` | A group's or an `object` leaf's children, a section's members, or the fields of a list's or a map's object entry; `undefined` for a node holding none. |
| `ownChildrenOf(node)` | `childrenOf` less an entry's fields, which the entry keeps. |
| `entryHolderAt(root, path)` | The nearest list or map whose entry the node at `path` sits in, or `undefined`. |
| `parentPath(path)`, `keyOf(path)`, `joinPath(parent, key)` | The holder's tree path (`null` for a child of the root), the last key, and a child's path. |
| `keysOf(path)`, `pathOf(keys)` | A tree path as unescaped keys and back; none, and `null`, for the root. |
| `isUnder(path, ancestor)` | Whether `path` lies beneath `ancestor`. |
| `branchUnder(parent)` | `'group'` or `'section'`: a group holds groups, an `object` leaf or a section holds sections. |
| `fitsUnder(parent, node)` | Whether `node` may sit directly under `parent`: any leaf, or the branch `parent` nests. |
| `withinDepth(parent, nodes, maxDepth)` | Whether `nodes` set under `parent` keep the schema within `maxDepth` levels of groups. |

`SchemaTarget` is `{ parentPath: string | null; index: number }`: where moved or added nodes land, `index` counted
before the move.

### Tree edits

| Function | Does |
|---|---|
| `addNode(root, parent, key, node, index?)` | Puts `node` under `parent` at `key`, at `index` or last. Throws where `node` cannot nest there, or it or a member of it takes a key the scope holds. |
| `removeNode(root, path)` | Removes one node. |
| `removeNodes(root, paths)` | Removes several; a node beneath another goes with it, and so does every alias of a removed pref, and any alias of those. |
| `renameKey(root, path, next)` | Re-keys a node and rebases every value path that named it. |
| `replaceNode(root, path, fn)` | Replaces the node at `path` (`null` is the root) with `fn` of it. |
| `setAttribute(root, path, key, value)` | Sets one attribute; `undefined` removes it. Functions on the node survive. An enum made clearable gives up its default. |
| `moveNodes(root, paths, target)` | Moves nodes in the order given, each once; one beneath another moved path travels with it. Returns `{ root, from, paths }`, `root` itself where nothing moved. |
| `outermostInOrder(root, paths)` | The outermost of `paths`, in schema order. |
| `rebasePaths(paths, moves)` | `paths` with each one at or beneath a move's `from` re-rooted at its `to`, all moves applied at once; a `Set`. |
| `moveProblem(root, paths, target)` | Why a move is refused, or `null`. |

`moveNodes` renames a moved key that collides at the target with `uniqueKey`, and throws where `moveProblem` refuses:
a setting with an alias, or one under it, cannot go into an `object` leaf, whose fields no alias shows; and moved keys
cannot sit where an object would list them in another order (an array-index key after another key).

### Keys

| Function | Returns |
|---|---|
| `keyFromName(name)` | `name` as a camelCase key: `'Line width'` gives `'lineWidth'`, an accented Latin letter its base, another script its own letters. Empty when the name has no letter or digit; `_` first where it would start with a digit. |
| `uniqueKey(kids, base)` | `base`, or `base` with the first number from 2 that no key of `kids` holds. |
| `uniqueLeafKey(kids, key, holds = true)` | The same for a leaf, also clear of any leaf whose value would sit inside or around it. |
| `takesDottedKey(parent, node)` | Whether the node's key may be a dotted path: a leaf where sections nest is keyed by where its value lives. |
| `keysTakenAt(root, parent, leaf)` | The keys a node joining `parent` may not take, as the nodes holding them. Under a section root this spans every section, and a leaf and a section may not share a key; at a preferences root nothing takes the version record's key. |
| `keyProblem(kids, key, dotted = false, self?, holds = true)` | Why `key` cannot join `kids`, in words for the person typing; `null` when it can. `kids` is what `keysTakenAt` gives. |
| `keyClashes(root)` | Nodes whose keys `keysTakenAt` would refuse each other, by tree path, each with its problem. No edit here makes one; a schema made elsewhere can hold them. |

### Copies and aliases

| Name | Meaning |
|---|---|
| `copyNodes(root, paths, target)` | Copies each node to `target`, the originals left. A copy keeps its key or takes a numbered one. Under a section root the copy of a leaf holding a value is an alias of it, since two leaves cannot share a value path. Returns `{ root, paths }`. |
| `aliasNodes(root, paths, target, links = VALUE_LINKS)` | Sets a link to each node at `target`, as `links` makes them. Returns `{ root, paths }`. |
| `canAlias(root, path)`, `aliasOf(root, path)` | Whether a node can be shown a second time (a leaf holding a value, or an alias of one, and no field of an `object` leaf), and an unnamed alias of it. |
| `LinkRule` | `{ can, of, label, title }`: what a link drag sets down. `VALUE_LINKS` is a pref's. |
| `valuePathOf(root, path)` | A tree path's value path. |
| `valuePathsAt(root, path, node)` | The value paths a node holds: its own, or for a section and the root each child's. |
| `ValueMove` | `[from, to, exact?]`: a value path before and after a move; `exact` for a valueless row's. |

### Pages, loose nodes, and unplaced nodes

A group root files what it holds onto pages, and anything on no page is **loose**: the editor lists it as unplaced
and leaves it out of the tree and the preview. A section root holds no pages, and nor does a group drawn as a bar or a
menu.

| Function | Returns |
|---|---|
| `holdsPages(root, pageless = false)` | Whether the root files onto pages. `pageless` says it files nothing anyway, as a layout's root. |
| `isLoose(node)` | A leaf, or a group that is not a page. |
| `looseKeys(root, pageless?)`, `placedOnly(root)` | The keys held on no page; a group root less them. |
| `topLevelAllows(root, paths, parentId, pageless?)` | Whether the nodes may drop at the tree's top level; `undefined` where the top level does not decide. |
| `schemaTarget(root, parentId, index, pageless?)` | Where a drop on the tree lands in the schema. |
| `mayUnplace(root, paths, pageless?)`, `looseTarget(root)` | Whether nodes may be taken off their pages, and where they go: the root's end. |
| `stillUnplaced(unplaced, schema)` | What of a host's unplaced group the schema does not hold yet, matched by leaf key; `null` with nothing left. |
| `unplacedAt(root, keys)` | The node at a path of keys. |

### Kinds and attributes

| Name | Meaning |
|---|---|
| `BUILTIN_KINDS` | Every kind `@weasel-js/prefs` defines, in its order. |
| `CustomKinds`, `KindAttrs`, `KindAttr` | A custom kind's attributes by kind; one kind's by name; one attribute as the leaf that edits it, `required` keeping it when emptied. An attribute named `default` gives the kind a Default row. |
| `CONDITION_KIND` | `'schema-condition'`: the attribute kind a `showIf` or `enableIf` is edited as. |
| `attributeSchema(node, custom = {}, actions?)` | `AttributeSchema`: `shared`, `own` (the default and kind-only attributes), `auto`, `entry` (a list's or a map's), and `readOnly` (code, and what the kind's schema does not describe). |
| `normalizeAttr(key, value, attr?)` | The value to store: an emptied optional attribute is removed, unless its control's default is not empty. |
| `blankLeaf(kind, custom = {})`, `blankGroup()`, `blankSection()` | New nodes holding the plainest defaults. |
| `PrefTypes`, `NO_TYPES` | Types an editor may place: leaves made with `namedPrefType`. |
| `kindChoices(kinds, types, current?)`, `entryChoices(types, current?)` | `KindChoice[]` (`{ value, label }`) for a leaf, every kind but `union` and every type; and for a list's or a map's entry. |
| `choiceOf(leaf)`, `typeNamed(choice)` | A leaf's picker value, its type's where it has one; the type a value names, or `undefined`. |
| `leafOf(choice, types?, custom?)` | A new leaf of a kind, or a type as declared. |
| `convertLeaf(leaf, choice, custom?, types?)` | `{ leaf, dropped }`: base fields carry over, a default of the same type carries onto a kind, and the rest is named in `dropped`. |
| `changeKind(root, path, choice, custom?, types?)` | `{ root, dropped }` by `convertLeaf`; `root` itself where no leaf is there. |
| `aggregateAttributes(nodes, custom?, drawsMixed?, actions?)` | `AttributeAggregate` for several nodes: `schema`, agreed `values`, `mixed`, `auto`, `apart` (shared but not editable together), and `kind` (`null` for leaves of differing kinds, `undefined` where any is not a leaf). |
| `catalogAttributes(all)` | An aggregate as the action catalog shows it. |
| `withEnumMembers(leaf, attr, next)` | An enum with `next` as its `options` or its `groups`: what followed one renamed follows it still, and what followed one removed follows nothing. |
| `enumParentsFor(members, value)` | The options and groups that `value` may follow: every other, less those that follow it already. |
| `isObjectField(schema, attr)`, `setObjectField(root, paths, attr, value, schema?)` | Whether `attr` names a field inside an object attribute (`frame.edge`), and setting it on every node at `paths` in one edit. |
| `AutoRow`, `setAutoRow(root, paths, row, value)` | `'can' | 'on' | 'value'`: the Auto panel's rows, kept in a leaf's one `auto` field, and setting one on several nodes. |
| `benchKinds(custom?, types?)` | The kinds a kind editor offers, in three runs: `builtin` (every built-in kind but `union` and `alias`), `custom` (the host's), and `types`, each `KindChoice[]`. |
| `sampleLeafOf(choice, types?, custom?)` | A new leaf of a kind or a type to draw on a bench, a kind's named `Sample <kind>`; a type keeps its declared name. |
| `benchSchemas(leaf)`, `BenchSchemas`, `BENCH_PATHS`, `SAMPLE_KEY` | The schema each surface draws `leaf` from (`form`, `bar`, `popover`, `menu`, `panel`), and the value path it sits at on each: `sample`, but `open.sample` in the popover and `data.sample` in the panel. |
| `differingValue(leaf, value)` | A value `leaf` can hold that is not `value`, for a second target that disagrees: the next step of a number, the other boolean, another option. `undefined` for a kind with no plain one. |

### Printing and diffing

| Name | Meaning |
|---|---|
| `printSchema(root, types = NO_TYPES)` | The schema as TypeScript source. A leaf made from a type prints as the type's name spread under what the leaf sets. |
| `printValue(v, depth = 0)` | One value as source. |
| `KEEP` | `'KEEP_FROM_SOURCE'`: what an attribute holding code prints as, an undeclared name, so a pasted literal fails typecheck until the code is put back. |
| `containsCode(v)` | Whether `v` holds a function, a symbol, or a non-plain object. |
| `STUB` | What a new `action` leaf runs until given a body; it prints as itself. |
| `diffSchemas(before, after, originOf?)` | `SchemaChange[]`. |
| `formatChanges(changes)` | The changes as text, one line each. |
| `changedPaths(changes)`, `changedAttributes(changes, path)` | Every tree path touched, and the attributes changed on one node (`$key` for a key a move changed). |
| `baselinePaths(changes)` | A function from a node's tree path now to where it sat in the baseline. |
| `OriginOf` | `(node, path?, root?) => string | undefined`: where a node sat in the baseline, when something followed it there. |
| `schemaCodec(types)` | A `DocumentCodec` for one schema. |

`SchemaChange` is one of `{ op: 'add', path, kind }`, `{ op: 'remove', path, kind }`, `{ op: 'move', from, to }`,
`{ op: 'reorder', path }` (`''` is the root), and `{ op: 'attr', path, key, from, to }`, with tree paths. Nodes match
by path; a node that left one path and one of the same kind and name that arrived at another are one move, whose
descendants travel unreported. A node `originOf` places is paired first, so one made where another moved away is not
taken for it.

### Documents and drafts

A **draft** is the edited value kept in storage under a key, with the nearest undo and redo steps, so a reload opens on
the edits. Code a schema holds is not stored; it is taken back from the baseline.

| Name | Meaning |
|---|---|
| `DocumentCodec<V>` | How one kind of value is stored and reconciled with its baseline: `openDraft`, `saveDraft`, `dropDraft`, and for a submission `packSent`, `afterTaken`, `saveSent`, `openSent`, and `dropSent`. |
| `OpenedDocument<V>` | `{ savedAt, value, stacks, met }`. `met` is `'same'` (saved against this baseline), `'carried'` (the baseline changed and the reader's edits were carried onto it), or `'unknown'`. |
| `DraftStorage` | `Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>`. A `setItem` that throws for lack of room is asked again with fewer steps. |
| `SWAP`, `swapOp(before, after, emit, coalesceKey?)` | `'schema.swap'`, the editor's one op: one whole value swapped for another. Values are immutable, so the snapshots cost nothing. |
| `draftChangedAssets(key, original, codec, storage?)` | The ids of the assets the draft under `key` changes, as an `AssetEditor` with the same inputs reports on mount. For a host marking other editors' assets before they open. |
| `trackOrigins(base)` | `NodeOrigins`, following each node from its baseline one edit at a time: `of(id)` is an asset's `OriginOf`, and `follow(before, after)` carries them across an edit. |
| `createFolds(draftKey)` | `Folds` (`open(assetId)`, `save(assetId, folded)`): the folded rows of each tree, kept in `localStorage` beside a draft, or in memory with no key. |
| `foldablePaths(root)`, `openAfterStep(open, before, was, after?)` | The rows a tree can fold, and the open rows after an undo or redo. |

A draft keeps at most 20 steps each way, halving down to none when storage is short, and one storage refuses keeps
nothing.

### Conditions

A condition is drawn as **rows** under a **quantifier**. A row is a test, or the `not` of one; a group of rows can
nest. The model here is what `PrefConditionEditor` edits through.

| Name | Meaning |
|---|---|
| `Quantifier`, `QUANTIFIER_LABEL`, `EMPTY_HOLDS` | `'all' | 'any' | 'none' | 'notAll'`, its picker label, and what a group of no rows comes to. |
| `ConditionGroup`, `TestRow` | `{ quantifier, parts }`, and `{ test, negated }`. |
| `rootGroup(value)`, `rootCondition(group)` | A whole condition as a group, and back: no rows is `undefined`, one test row under `all` is that row. |
| `groupOf(c)`, `groupCondition(g)`, `testRowOf(c)`, `rowCondition(row)` | The same for one group or row; `testRowOf` is `undefined` for a combinator. |
| `nestedQuantifier(outer)` | The quantifier a group added inside `outer` starts at: `any` inside `all` or `notAll`, else `all`. |
| `Comparison`, `COMPARISON_LABEL`, `Operator`, `operatorOf(c)` | What a row compares (`on`, `off`, `set`, `unset`, `is`, `isNot`, `in`, `notIn`, `above`, `atLeast`, `below`, `atMost`), its label, and the test field holding its value. |
| `comparisonsFor(leaf)`, `clausesOf(row, leaf)`, `clauseChoices(leaf, clauses, at)` | What a leaf's kind offers; what a row makes of it, a range being two, `undefined` for a row the controls cannot draw; and what one clause may become. |
| `withComparison`, `withValue`, `openBound`, `withBound`, `withoutClause` | Row edits: change a clause, set its value, add the second bound of a range, drop a clause. |
| `rowAt(at, was?)` | A row on a `ConditionLeaf`, keeping `was`'s comparison where the leaf takes it. |
| `printOperators(test)` | A test's comparisons in words: `is at least 1 and is below 10`. |
| `conditionLeaves(schema, entryOf?, over?, group?)` | Every leaf a condition may read, as `ConditionLeaf` (`{ path, leaf, from?, over? }`): an entry's fields first, read from the entry; then the group's; the `over` schema's last. |
| `leafKey(leaf)`, `conditionLeafOf(leaves, test)` | What tells two readable leaves apart, and the one a test reads. |
| `conditionProblems(root, over?)` | `ConditionMark[]` by the tree path of the node holding each unsound condition. |
| `conditionGroupAt(root, path)` | The value path of the group a node's condition reads `from: 'group'` in. |
| `prefConditionFlow(condition, schema, opts?)` | `ConditionFlow` (`nodes`, `edges`, `clusters`) from `CONDITION_FLOW_START` to `CONDITION_FLOW_END`, in the shape `diagramScene` takes: an `all` in a line, an `any` side by side, a `not` a cluster. `ConditionFlowOptions` are `over`, `entryOf`, `group`, and `holds` (default `holds`). |

### Asset sets

An **asset set** is everything one `AssetEditor` holds: `{ assets }`, fixed by the host. Every asset is an `AssetBase`
(`id`, `label`, `root`, `readOnly?`) of one kind.

| Asset | `kind` | Adds |
|---|---|---|
| `SchemaAsset` | `'schema'` | A dialog's schema. `nodeKind?` files it under Node properties. |
| `LayoutAsset` | `'layout'` | Pointers (aliases) into a dialog; `over` is that dialog's id. |
| `BundlesAsset` | `'bundles'` | The feature presets' bundles; `presets` they were made from. Exports `weasel-bundles/1` JSON. |
| `ActionsAsset` | `'actions'` | The catalog the Actions list sorts the host's actions in. Not in the asset list; the first one is the editor's. |

| Function | Returns |
|---|---|
| `assetOf(set, id)`, `shownAssets(set)`, `isTreeAsset(asset)`, `catalogOf(set)` | One asset; the ones the list offers; whether an asset has a tree (all but actions); the catalog. |
| `headingOf(asset)` | `AssetHeading`: `'Dialogs'`, `'Node properties'`, `'Panels'`, `'Toolbars'`, `'Menus'`, or `'Bundles'`. |
| `overOf(set, asset)` | The root a layout's pointers name settings in; `undefined` for a dialog. |
| `editAsset(set, id, next, moves)` | The set with asset `id` holding `next`, every layout over an edited dialog following. Returns `set` itself for a read-only asset, a layout gaining a setting of its own, or a bundles tree `bundleTakes` refuses. |
| `renameInAsset`, `moveInAsset`, `removeInAsset` | The edits that move value paths, passing their moves to `editAsset`. `moveInAsset` returns `{ assetSet, from, paths }`. |
| `NO_MOVES` | What every other edit passes `editAsset`. |
| `assetSetChanges(base, set, origins?)`, `changedAsset(before, after)` | `AssetChanges[]` (`{ id, changes }`), changed assets only; the asset to show after a step. |
| `exportOf(asset, base, originOf?, types?)` | `AssetExport`: `{ text, language: 'tsx' | 'json' }`. |
| `assetSetCodec(types)` | A `DocumentCodec<AssetSet>`: one draft for every asset, one history. |
| `withRoots(current, stepped)`, `sameRoots(a, b)` | `current` with `stepped`'s roots (an undo takes back roots, not labels or locks); whether two sets hold the same roots by id. |
| `scopedPath(assetId, path)`, `pathsIn(assetId, scoped)` | A path scoped to an asset, as an undo step keeps a selected row, and back. |
| `asAssetSet(schema, catalog?)`, `schemaOf(set)`, `catalogIn(set)`, `sameSchema(a, b)`, `LONE_SCHEMA_ID` | A lone schema as a set (id `'schema'`), and back. |
| `oneAssetCodec(types)` | `schemaCodec`'s storage with no catalog, `assetSetCodec`'s with one. A submission holds the schema alone. |
| `ListedAsset` | `{ id, label, under, readOnly?, changed? }`: an asset another editor holds, listed beside this one's. |

`editAsset` works nothing out from the two roots: a rename or a move must come with its `moves`, or every pointer to
that setting is dropped as naming one that went.

### Bundles

| Name | Meaning |
|---|---|
| `bundleTree(presets)`, `bundlesAsset(id, label, presets)` | The tree a Bundles asset edits: a section per package, a group per bundle holding a leaf per action, tool, and atom, and a link per bundle included. |
| `bundleParts(presets)` | Every action, tool, and atom, once, as leaves to drag in. |
| `readBundles(root)`, `memberOf(root, leaf)`, `membership(root)`, `memberKey(m)` | `Bundle` (`{ id, package, label, members }`) with its path; a leaf's `BundleMember` (`{ kind, id }`); each member's bundles. |
| `bundleIdOf(key, group)`, `isBundleAt(root, path)`, `isAtomLeaf(node)` | A bundle group's id; whether a path is a bundle; whether a node is an atom (`PrefAtom`). |
| `BUNDLE_KINDS`, `BUNDLE_LINKS` | The leaf kinds a bundle tree adds, and its `LinkRule`: a bundle shown inside another, which then includes it. |
| `bundleTakes(parentPath, nodes)`, `freeBundleKey(root, key, path?)` | Whether a bundles tree takes nodes there; a key whose id no other bundle holds, ids being global. |
| `bundleLoads(root, id)`, `bundleProblems(root)` | What a canvas loading a bundle gets (`{ holders, names }`); `BundleProblem` (`cycle`, `twice`, `sameId`) by path, shown and enforced nowhere. |
| `bundleChanges(baseRoot, root, originOf?)`, `bundlesDocument(presets, baseRoot, root, originOf?)`, `presetsHash(presets)` | `BundleChange[]` (`create`, `remove`, `rename`, `repackage`, `move`, `include`, `exclude`, `order`), and the `BundlesDocument` (`format: 'weasel-bundles/1'`, `base` hash, `bundles`, `changes`). |

### Actions and aliases

| Name | Meaning |
|---|---|
| `SchemaAction` | `{ key, label, group?, tags? }`; `key` is the action's id or `id:variant`. |
| `actionLeaf(action)`, `actionLeafKey(key)` | The plain-data `action` pref that fires a key, and its schema key. |
| `actionCatalog(actions)`, `NO_CATALOG` | A catalog group filed by key path (`edit.undo` under `edit`); an empty one. |
| `fileActions(catalog, actions)` | `catalog` with a pref for each action none fires yet; `catalog` itself where all are fired. |
| `firedBy(node)`, `keyTails(catalog)` | The key a pref fires; what each catalog row shows of its keys. |
| `dissolve(catalog, paths, keys)` | Takes nodes out: a group hands its contents up, and a pref goes only if it fires no registered key. |
| `deadActionPaths(root, keys, join)` | Action prefs firing a key not registered. |
| `RegisteredAction` | `{ key, label, group?, tags?, shortcut? }`: what the host says of a registered action. |
| `aliasTargetIn(over, alias)`, `drawnLeaf(over, alias)` | The setting an alias names and its value path; the leaf it draws as. |
| `aliasAttributes(attributes)` | The attributes an alias's form offers: only `of`. |
| `deadAliases(layout, over)` | Aliases naming no setting. |
| `isAliasable(over, path)`, `aliasesTo(over, path)`, `aliasedPaths(layout, over)` | Whether a dialog's node can be pointed at; what a layout takes for it (a group becomes a heading over an alias to each setting); every setting a layout points at. |

## The editor { .react }

### PrefSchemaEditor

`PrefSchemaEditor<S extends PrefGroup | PrefSection = PrefGroup>` edits one schema. It is `AssetEditor` over
`asAssetSet(schema, catalog)` with `oneAssetCodec`. Edits stay in `schema` and are reported through `onChange`;
nothing is written back to source. A `schema` it did not write starts its history over; swapping in an unrelated one
without a new `key` keeps the selection, the open rows, and the baseline.

| Prop | Type | Default | Meaning |
|---|---|---|---|
| `schema`, `onChange` | `S`, `(next) => void` | required | The schema and each edit of it. |
| `original` | `S` | the first `schema` seen | Baseline for the change list and changed-row marks. |
| `kinds` | `CustomKinds` | none | Attributes of custom kinds. An unlisted custom kind edits its base fields only. |
| `types` | `PrefTypes` | `NO_TYPES` | Types to place by name. A leaf made from one is a single row, edits only what its use sets, and prints as the type's name. A `union` comes only from a type. |
| `renderers` | `Record<string, LeafRenderer>` | none | For custom kinds, in the preview and in their attributes ([§12.4](04-one-schema-every-surface.md#what-every-surface-shares)). |
| `unplaced` | `PrefGroup` | none | Whole nodes with no place yet, listed under the tree to drag into it, or onto the preview of a form or a toolbar; one leaves once the schema holds a leaf of its key. |
| `actions` | `readonly EditorAction[]` | the `ActionsRegistry`'s button actions | Actions an `action` pref may fire. With neither, none are listed and no key is marked dead. |
| `actionCatalog`, `onActionCatalogChange` | `PrefGroup`, `(next) => void` | the editor's own, empty | The catalog the Actions list is sorted in, kept in the draft and undone with it. |
| `draftKey`, `draftStorage` | `string`, `DraftStorage` | none, `localStorage` | Keep a draft. Give each schema its own key; storage must hold what it has when the editor mounts. |
| `onSubmit` | `SubmitChanges` | none | Draws Submit in the Changes tab: `(changes, literal) => void | Promise<void>`. A promise sets the button to Sent or Failed. |
| `taken` | `boolean` | `false` | What was submitted is in `original` now: the draft drops it and keeps later edits. |
| `rowMark` | `(original: string) => ReactNode` | none | The host's mark on a row, asked by the node's path in `original` with keys joined by dots, so it follows a moved node. |
| `maxDepth` | `number` | `2` | Levels of groups a drag, drop, or Add may make. A deeper schema is shown as it is. |
| `prefs` | `PrefSchemaEditorPrefs` | held while mounted | A store over `PREF_SCHEMA_EDITOR_PREFS`. |
| `bar` | `ReactNode` | none | The host's controls, first in the top bar. |
| `className` | `string` | none | |

`EditorAction` is a `SchemaAction` with `icon?` and `shortcut?`.

**Panes.** Left to right:

| Pane | Shows |
|---|---|
| Bar (`EditorBar`) | The host's `bar`, the palette and Add, Link, and Remove, Undo and Redo, Discard draft, and the time the draft was saved. |
| Structure (`StructurePane`) | The schema as a tree, with a filter, Expand all, Collapse all, and an Unplaced area. Rows are dragged to move, copy, or alias. |
| Attributes (`AttributesPane`) | The selected nodes' attributes, as a form over `aggregateAttributes`; a condition attribute in `PrefConditionEditor`, an icon in the icon picker. |
| Preview (`PreviewPane`) | The schema as its reader draws it: `PrefsForm` for a group, `SelectionPanel` over one scratch node for a section, a toolbar for a group drawn as a bar. Pressing a control selects its row, except in a menu. A form or a toolbar takes drops, and its rows can be dragged; a properties panel or a menu takes neither, so arrange those in Structure. |
| Shelf (`Shelf`) | A row under the attributes and preview: Settings (`SettingsTree`, a layout's dialog), Parts (a bundles tree), Actions (`ActionList`), then the export (`ExportPanel`). |
| Sidebar (`AssetList`) | `AssetEditor` with `list` only. |

The palette (`Palette`) drags a new Page, Tab, Panel, Section, Group, or Bar into the tree or the preview of a form
or a toolbar (a section root's palette has no Page), and a Label or Separator leaf. `ExportPanel` has two tabs: Literal (JSON for a bundles
asset) and Changes. Every seam has a drag handle, and the widths are kept in the editor's prefs.

Rows are marked `no action`, `no setting` (a dead alias), `key taken`, `bad condition`, `cycle`, `twice`, or `same id`,
then the host's `rowMark`.

**Keys.** Mod+Z, Shift+Mod+Z, and Mod+Y step anywhere inside the editor. Delete and Backspace remove the selection,
except in a text field.

**Drafts.** On mount a draft is opened with the codec. `met: 'carried'` and `'unknown'` show a notice; Discard draft
commits the baseline as one more edit.

### AssetEditor

`AssetEditor` is the same editor over an `AssetSet`: it shows one asset's root, and history and draft are the set's.
An undo shows the asset it changed. A setting re-keyed, moved, or removed in a dialog takes every layout's pointers
with it in the same step. A read-only asset takes no edit. It takes `PrefSchemaEditor`'s props less `schema`,
`onChange`, `original`, `onSubmit`, `actionCatalog`, and `onActionCatalogChange`, and these:

| Prop | Type | Default | Meaning |
|---|---|---|---|
| `assetSet`, `onChange` | `AssetSet`, `(next) => void` | required | |
| `original` | `AssetSet` | the first seen | Baseline. |
| `codec` | `DocumentCodec<AssetSet>` | required | Usually `assetSetCodec(types)`. |
| `same` | `(a, b) => boolean` | `sameRoots` | Whether two sets are one, so a host may rebuild its set every render. |
| `list` | `boolean` | `false` | A sidebar listing the assets to pick one. Picking is not an edit. |
| `elsewhere`, `order`, `onElsewhere` | `ListedAsset[]`, `string[]`, `(id) => void` | none, by name | Other editors' assets in the list, one shared order, and a pick of one, which the host shows. |
| `onChangedAssets` | `(ids) => void` | none | The changed asset ids, on mount and on every change. |
| `startOn` | `string` | the first | The asset shown on mount. |
| `preview` | `(asset, over) => ReactNode` | none | The host's own preview of an asset; nothing returned keeps the editor's. |
| `onSubmit` | `SubmitAssets` | none | `(assets: readonly SentAsset[]) => void | Promise<void>`; `SentAsset` is `{ id, kind, changes, literal }`. |
| `sends` | `(asset) => boolean` | every asset | Which assets the Changes tab lists and Submit hands over. |

The set's `actions` asset is the catalog the Actions list shows. Its rows are dragged to sort and group them, and
dragged out onto the tree, or the preview of a form or a toolbar, to land as a copy of the pref.

### KindEditor

`KindEditor` is a bench for one leaf kind. A list of kinds sits on the left: the built-in ones, the host's own from
`kinds`, and its `types`. Picking one draws a sample leaf of it on every surface a schema draws a leaf on at once, each
in a card: a preferences form (`PrefsForm` in `list` layout), a node's properties (`SelectionPanel` over two scratch
nodes), a framed bar (`PrefsBar`), tool options (`ToolOptionsBar`), a popover opened from a bar's button, a menu
(`BarMenu`), and the ghost a schema editor drags, which can itself be dragged to watch it follow the pointer. Every
surface holds one value, so an edit on any of them shows on the rest; Reset value puts them all back on the sample's
default. The sample's attributes are edited beside the list with the schema editor's own Attributes pane, so changing a
bound, an option, or the kind shows on every surface as it is made.

The states across the top hold every surface at once: Disabled and Read-only through `holdScope`, Mixed (the form, the
bars, and the panel mark the value mixed, the panel by holding another value on its second node; a menu has no mixed
state and shows nothing), Error (the form's row shows `SAMPLE_ERROR`), and Changed (the form marks the row). Picking a
kind, an attribute edit, a value, and a state are each one undo step, taken back by Undo and Redo or Mod+Z and
Shift+Mod+Z; a run of edits to one control is one step. A drag in the panel is one step
when it ends, and none if canceled. A text field holding typing the bench has not taken undoes that itself.

`AssetEditor`, and so `PrefSchemaEditor`, opens the bench from Kinds in its bar, with the editor's custom kinds,
types, and renderers, and returns from Back to the schema. The bench starts afresh each time it opens.

| Prop | Type | Default | Meaning |
|---|---|---|---|
| `kinds`, `types`, `renderers` | | none | As `PrefSchemaEditor`'s. A renderer keyed by a kind draws it on every surface. |
| `startOn` | `string` | `'number'` | The kind, or a type's picker value, shown on mount. |
| `surfaces` | `readonly BenchSurface[]` | none | The host's own surfaces, drawn after the kit's: `{ id, title, note?, draw(ctx) }`, where `BenchSurfaceContext` is `{ leaf, value, setValue, holds, renderers }`. |
| `prefs` | `PrefSchemaEditorPrefs` | none | Where the two panes' widths are kept: `layout.kindListWidth` and `layout.kindAttributesWidth`. |
| `bar`, `className` | | none | The host's controls, first in the bar, and a class. |

### PrefConditionEditor

`PrefConditionEditor` edits one `PrefCondition`, as a `showIf` or `enableIf` holds it. Each test is a row: the pref it
reads, a comparison its kind offers, and a value. A boolean is on or off; an enum is, is not, is one of, or is none
of; a number is compared with one number or two as a range; any other kind is set or not, which for a list or a map
means it has an entry. Rows combine under all, any, none, or not all, and a group added among them nests its own.
Whatever `checkPrefCondition` finds is said on its row. A value that is not a condition draws as code with Remove.

| Prop | Type | Default | Meaning |
|---|---|---|---|
| `value` | `PrefCondition | undefined` | required | `undefined` is none. |
| `onChange` | `(next) => void` | required | After each edit; `undefined` once the last row goes. |
| `schema` | `PrefGroup | PrefSection` | required | The leaves rows read, and what the condition is checked against. |
| `over` | `PrefGroup | PrefSection` | none | A schema this one is drawn over; its prefs are offered after `schema`'s at paths `schema` does not hold. |
| `exclude` | `readonly string[]` | none | Value paths offered to no row, and every pref beneath one; a row already reading one keeps it. |
| `entryOf` | `PrefList | PrefMap` | none | The list or map whose entry the node is in: its fields come first and write `from: 'item'`. |
| `group` | `string` | none | The value path of the node's group, where a `from: 'group'` test is checked. |
| `aria-label`, `className` | `string` | none | `aria-label` names what it decides: `Shown if`. |

**Clipboard.** Copy and Paste carry the whole condition as JSON through the system clipboard, so one pastes into
another editor and a hand-written one pastes in. A paste read after the condition changed, or after a later press, is
dropped. A page without a clipboard, such as one not served securely, draws neither button.

### The editor's own settings

`PREF_SCHEMA_EDITOR_PREFS` is the schema a host opens a store over to keep the editor's settings;
`PrefSchemaEditorPrefs` is `PrefsStore<typeof PREF_SCHEMA_EDITOR_PREFS>`. `preview.selectDropped` (default `true`)
makes a node dropped into the preview of a form or a toolbar the selection. `layout` holds hidden pane sizes in pixels: `structureWidth`
300, `attributesWidth` 320, `sidebarWidth` 240, `previewWidth` 800, `previewRailWidth` 176, `unplacedHeight` 180,
`shelfHeight` 180, `shelfSettingsWidth` 240, `shelfActionsWidth` 240, and the kind editor's `kindListWidth` 200 and
`kindAttributesWidth` 320.

## Read from

`packages/prefs/prefs-editor/package.json`, `README.md`, `src/index.ts`; `src/PrefSchemaEditor/PrefSchemaEditor.tsx`,
`AssetEditor.tsx`, `editorActions.ts`, `editorPrefs.tsx`, `EditorNotice.tsx`, `useRowMarks.tsx`, and the doc comments
and labels of `ExportPanel.tsx`, `useAssetChanges.ts`, `EditorBar.tsx`, `StructurePane.tsx`, `SettingsTree.tsx`,
`Palette.tsx`, `Shelf.tsx`, `PreviewPane.tsx`, `UnplacedTree.tsx`, `ActionList.tsx`, `AssetList.tsx`, and
`IconPicker.tsx`; `src/PrefConditionEditor/PrefConditionEditor.tsx` and `ConditionClipboard.tsx`; `src/KindEditor/`.
`packages/prefs/prefs/package.json`, `src/edit.entry.ts`, and the exported signatures, types, and doc comments of every
file under `src/edit/`; `draft.ts` in part (2026-12-13).

Not yet covered here, and still to be read from the source: how a draft packs code-bearing attributes and carries a
draft onto a changed baseline (`draft.ts`, `carry.ts`, `sent.ts`), how layout edits follow a dialog (`layoutEdit.ts`),
the attribute table each built-in kind edits (`KIND_ATTRS` in `kindAttrTable.ts`), and how the preview's drag and
drop decides a target (`usePreviewDrag.ts`, `usePreviewDropZone.ts`, `treeDropRules.ts`).
