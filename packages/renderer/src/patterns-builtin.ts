/**
 * Built-in pattern factories — generic line/dot/scatter textures. Each
 * returns a `TextureHandle` you can wrap in a `Paint` of
 * `{ kind: 'texture', texture }`. Imported from a subpath so consumers that
 * ship their own catalog can avoid the bundle cost.
 *
 * All factories require an explicit `color`; no defaults are baked in.
 *
 * Prefer a tile paint (`{ kind: 'hatch', color }`) over calling these directly —
 * it serializes, a `TextureHandle` does not.
 *
 * @packageDocumentation
 */

export * from './patterns/patterns-builtin';
