/**
 * @weasel-js/prefs-editor — an editor for preferences schemas: `PrefSchemaEditor` builds one schema's sections,
 * fields, conditions, and kinds by hand and previews the form it draws; `AssetEditor` edits an asset set of schemas,
 * layouts, actions, and bundles together and exports them; `PrefConditionEditor` edits one `showIf` or `enableIf`;
 * `KindEditor` draws one leaf kind on every surface a schema draws a leaf on.
 * The model they edit through, with no React, is `@weasel-js/prefs/edit`. Its styles are `@weasel-js/prefs-editor/style.css`.
 *
 * @packageDocumentation
 */
export { AssetEditor, type AssetEditorProps } from './PrefSchemaEditor/assets/AssetEditor';
export { PrefSchemaEditor, type PrefSchemaEditorProps } from './PrefSchemaEditor/PrefSchemaEditor';
export type { EditorAction } from './PrefSchemaEditor/palette/editorActions';
export { PREF_SCHEMA_EDITOR_PREFS, type PrefSchemaEditorPrefs } from './PrefSchemaEditor/editorPrefs';
export type { SubmitChanges } from './PrefSchemaEditor/ExportPanel';
export type { SentAsset, SubmitAssets } from './PrefSchemaEditor/assets/useAssetChanges';
export { PrefConditionEditor, type PrefConditionEditorProps } from './PrefConditionEditor/PrefConditionEditor';
export { KindEditor, type KindEditorProps } from './KindEditor/KindEditor';
export { SAMPLE_ERROR, type BenchSurface, type BenchSurfaceContext } from './KindEditor/Surfaces';
export type { BenchHold } from './KindEditor/useBench';
