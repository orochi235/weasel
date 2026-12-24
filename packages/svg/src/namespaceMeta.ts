/** The pass-through bag for XML in a declared namespace, kept on a node or the document. */

/**
 * Opaque pass-through bag for namespaced XML content. The package does not
 * interpret it; attributes and child elements in a *declared* XML namespace
 * round-trip losslessly through parse → serialize.
 *
 * Keyed by namespace prefix. The URI is the canonical identifier and is
 * supplied via `ParseOptions.namespaces` / `SerializeOptions.namespaces`.
 */
export interface NamespaceMeta {
  [prefix: string]: {
    /** Local-name → string-value map for attributes in this namespace. */
    attrs?: Record<string, string>;
    /** Child elements in this namespace, keyed by local name. An array
     *  because siblings can share a tag. */
    elements?: Record<string, NamespacedElement[]>;
    /** Elements in document order, where it differs from theirs grouped by name, or where the elements
     *  span more than one prefix. Each is a reference into `elements`, by local name, or into another
     *  prefix's bucket, by `prefix:local`; such a list sits on the bucket of the first element it holds.
     *  Export follows it when present, writing each element it lists once, and an element in an undeclared
     *  prefix not at all. It holds no text: a bucket's elements stand at the top of a node or document,
     *  where text belongs to the SVG, not the namespace. */
    content?: NamespacedRef[];
  };
}

/** The `index`th element under `child` in an element's `children`, or in a bucket's `elements`. */
export interface NamespacedRef {
  child: string;
  index: number;
}

/** One piece of an element's content in document order: a run of text, or a child element. */
export type NamespacedContent = { text: string } | NamespacedRef;

/** Opaque structured representation of a namespaced element. */
export interface NamespacedElement {
  /** Attribute name → string-value: the local name, or `prefix:local` for one in a declared namespace or `xml`. */
  attrs: Record<string, string>;
  /** Text content, when the element contains only text (no child elements). */
  text?: string;
  /** Nested namespaced children, keyed by local name, or `prefix:local` for one in another namespace than this element's (recursive). */
  children?: Record<string, NamespacedElement[]>;
  /** Its text and `children` in document order, where `text` and `children` grouped by name would lose it: text
   *  between child elements, or children of one name apart. Export follows it when present. */
  content?: NamespacedContent[];
}
