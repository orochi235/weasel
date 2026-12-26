declare module 'virtual:forge-a11y-index' {
  /** Each story file the accessibility sweep renders, by its path under `packages/`, with the title and meta id
   *  forge's indexer gives it (`scripts/vitest-forge-a11y-index.ts`). */
  const index: Readonly<Record<string, { readonly title: string; readonly metaId?: string }>>;
  export default index;
}
