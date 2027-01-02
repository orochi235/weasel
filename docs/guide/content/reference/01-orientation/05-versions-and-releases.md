# 1.5 Versions and releases

weasel carries several version numbers: the one every package is published at, the ranges a contribution
says it was written against, and the versions stamped into saved scenes and stored preferences. This page
says what each is and what reads it.

How to publish (authentication, seeding a new package, publishing by hand) is the maintainer runbook,
`docs/releasing.md` in the repository, and is not repeated here. How the packages divide is
[§1.2](02-packages.md).

## The package version

Every `@weasel-js` package is at one version. The changesets `fixed` group in `.changeset/config.json` names
them all, so a release moves every package to the same number whether or not it changed.

An app reads the running version from core:

```ts
import { VERSION } from '@weasel-js/core';
```

`VERSION` is the semver of core as of its build, substituted at build time. It is `'0.0.0-unknown'` when
core's source is bundled by a build that was not given the define, and nothing about version reporting
throws. Core carries no build date: an app pairs `VERSION` with its own.

## Changesets

A change ships with a changeset: a Markdown file in `.changeset/` naming the
packages and a level, with prose that becomes the entry on the Releases page and in each `CHANGELOG.md`.
A plain fix, one that corrects a defect and does nothing else, has no changeset: a `Fix-note:` line in its
commit's message says what now happens. It is listed on the Releases page only, and each `CHANGELOG.md`
gives its number of fixes and a link.

- **One change per changeset.** Three changes made in one pass are three changesets.
- **The level is the one semver gives the change**: `patch` for a correction, `minor` for new API, `major` for a
  breaking change. It is never lowered to keep a release small.
- **The title says what a consumer sees change**, in their words. The body is for code a reader writes
  differently: a new option and its default, a migration, a before and after.

The body ends with an entry marker naming what kind of change it is:

```md
<!-- entry: rank=10 new api -->
```

| Tag | The change… |
|---|---|
| `breaking` | makes consumer code or saved data have to change |
| `deprecates` | marks something deprecated; it still works |
| `api` | adds public surface: an export, a prop, an option, an action id |
| `new` | adds a capability a user can see, with or without new API |
| `behavior` | makes existing code act differently with no code change, on purpose and not as a fix |
| `data` | changes serialized output or how saved documents load |
| `visual` | changes rendered pixels |
| `perf` | makes something measurably faster or leaner |
| `fix` | corrects a defect |
| `internal` | does nothing a consumer can observe, and takes no other tag |

An entry takes every tag that holds. `rank=N` suggests how far up its release the entry sorts: unset is 0,
higher sorts first, negative sinks. `pick` in a marker makes the entry one of its release's highlights;
`npm run release:pick` writes it when the release is cut.

`npm run check:changesets` holds every pending changeset to these rules. It refuses one tagged only `fix`, and a level below what the
tags imply: `breaking` is `major`, and `api` or `new` is `minor`.

## The release level

**What a release ships as is chosen when versioning, not by the changesets.**

```sh
npm run version-packages -- --bump <patch|minor|major>
```

sets every package's next version at that level, and is `patch` without the flag. It consumes the pending
changesets and rewrites the changelogs, where each entry stays under its own changeset's level. Only the
version number follows `--bump`.

A release's level can therefore be lower than its highest changeset's. The entry's words and tags are what
a reader acts on: the Releases page lists an entry tagged `breaking` under Breaking whatever the version
number is.

## Version requirements

A contribution can name the kit versions it was written against:

```ts
const contribution: SurfaceContribution = {
  id: 'my-feature',
  requires: { core: '^2.1' },
  // …
};
```

`requires` is a `KitRequirements`: a semver range per package, keyed without the `@weasel-js/` scope. Only
core reports its version today, so `core` is the only key. The surface checks each entry when it installs.

| `<SceneCanvas versionCheck>` | On a mismatch |
|---|---|
| `'warn'` (the default) | Warns in a development build. |
| `'strict'` | Throws. |
| `'off'` | Skips the check. |

The range grammar is npm's everyday subset: `^`, `~`, the comparison operators, bare and partial versions
(`1.7`, `1.x`, `*`), a space for "and", and `||` for "or". Hyphen ranges are not read. A prerelease sorts
below its release, and an exclusive upper bound also excludes that version's prereleases, so `^1.4` does not
admit `2.0.0-rc.1`.

| Export | What it does |
|---|---|
| `KIT_VERSIONS` | The running kit's versions: `{ core: VERSION }`. |
| `satisfiesRange(version, range)` | Whether the version falls in the range. `null` when either cannot be read, so a caller can tell a mismatch from a requirement it could not check. |
| `checkRequirements(requires, running?)` | Every requirement the running kit does not meet, as `RequirementMismatch[]`. Each says its `package`, `range`, the `running` version, and a `reason`: `'unsatisfied'`, `'invalid-range'`, or `'unknown-package'`. A package whose build does not know its own version is skipped. |

The last two are the check a canvas runs, exported for a host that installs entries itself. Contributions are
[§5.13](../05-input/13-contributions.md).

## Saved-data versions

Two kinds of saved data carry a version of their own, apart from the package version. Each moves only when
its format does.

### Scenes

`scene.toJSON()` writes a `SerializedScene` with a `version` field. A scene reads the current version and
every older one, and writes only the current one.

| Version | What it stores | Loads as |
|---|---|---|
| 3 (current) | Kinds `mark` and `group`; a child's pose in its container's frame. | Itself. |
| 2 | The same kinds; every pose in world. | Poses are made local through the scene's `composition` (`RIGID_POSE_COMPOSITION` by default). |
| 1 | Kinds `leaf` and `container`; every pose in world. | Poses as for version 2. A `leaf` is a mark. A `container` is a group unless the `classifyV1` option says otherwise. |

A package or an app that renames a field of its own node data, or a registry key, does not need a new scene
version. It registers a `NodeUpgrade` in the scene registry's `upgrades`: a function from a saved node to a
saved node, run on every node of a save before it loads, that returns a node already in the current shape
unchanged.

Two more numbers travel with a saved scene:

| Constant | Now | What it versions |
|---|---|---|
| `SCENE_DOCUMENT_VERSION` | 1 | The scene document envelope (`format: 'weasel/scene-document'`): one JSON value holding the encoded scene and, optionally, its undo history. |
| `SCENE_HISTORY_FORM` | 4 | The form a scene's undo entries are recorded in. A serialized history carries it, and one carrying another form is not restored: the document loads without its undo history. |

Saving and loading in full is [§3.19](../03-the-scene/19-saving-and-loading.md).

### Preferences

A prefs store's version is the length of its `migrations` option: `migrations[i]` takes stored records from
version `i` to `i + 1`. Each record is stamped with the schema version it was written at, and is migrated
from its own stamp, whatever the store's version record says.

When the stored data is newer than the build knows, or its version record is unreadable, or a migration
throws, the store stops writing and writes nothing: it is open read-only.

Stores are [§12.2](../12-settings/02-stores.md).

## Checking a publish

A publish's own log is not evidence that it landed: `changeset publish` has listed a package as published
that never reached npm.

| Command | Answers |
|---|---|
| `npm run check:published` | Whether every package's current version is on the registry. `-- --wait` polls for up to an hour, because npm can hold a fresh upload out of sight for most of one. |
| `npm run test:smoke:registry` | Whether the whole set installs into an empty tree. One missing sibling breaks `npm i @weasel-js/core` while every other version is present. |

Both run in the release workflow after the publish, and either can be run by hand to answer "did the last
release land?".

## Read from

`docs/releasing.md`, `.changeset/config.json`, `packages/core/src/version.ts`,
`packages/core/src/canvas/extension/kitRequirements.ts`, `packages/core/src/canvas/extension/surfaceContribution.ts` (`requires`),
`packages/core/src/canvas/SceneCanvas/useContributionRoles.ts` (`versionCheck`),
`packages/core/src/core/scene/saving/serializedTypes.ts`, `serialization.ts`, `historyForm.ts`, and `sceneRegistry.ts`
(`NodeUpgrade`), `packages/core/src/core/persistence/sceneDocument.ts`,
`packages/prefs/prefs/src/open.ts`, `migrate.ts`, and `stamp.ts`, `scripts/check-published-versions.mjs`, and the
repository's `CLAUDE.md` ("Releases") (2026-12-12).
