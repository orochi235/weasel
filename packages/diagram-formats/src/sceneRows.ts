/** A shape's rows read back from the scene nodes and the records its body was built as. */
import { HEADER_PAD, headerPadOf, type BodyDivider, type BodyLayout, type FixedBody, type HeaderBand, type Row, type RowTextStyle } from '@weasel-js/diagram';
import { dataOf, optional, type Data, type ReadNode, type ReadScene } from './sceneNodes';

/** Text rows and divider rows, each at its place. */
export function withDividers(text: readonly { index: number; row: Row }[], dividers: readonly BodyDivider[]): Row[] {
  const all = [...text, ...dividers.map((d) => ({ index: d.index, row: (d.inset === undefined ? { kind: 'divider' } : { kind: 'divider', inset: d.inset }) as Row }))];
  return all.sort((a, b) => a.index - b.index).map((e) => e.row);
}

type SlotRow = Extract<Row, { kind: 'slot' }>;

/**
 * The slot rows of a body: each a child drawing an image or a framed slot, and where `body` records its rows' heights,
 * each row no text, header or divider fills. A slot child carries no row number, so it takes the first free place that
 * lies between the text rows above and below it, one of its height first. Its height is the recorded one, else its own;
 * its `width` is kept when it is narrower than the text rows.
 */
export function slotRows(
  scene: ReadScene, node: ReadNode, body: BodyLayout | undefined, texts: readonly ReadNode[], header: boolean,
): { index: number; row: Row }[] {
  const heights = body?.heights;
  const located = texts.filter((t) => dataOf(t).bodyAside !== true).map((t) => ({ index: dataOf(t).bodyRow as number, y: t.pose.y }));
  const taken = new Set([...located.map((t) => t.index), ...(body?.dividers ?? []).map((d) => d.index), ...(header ? [0] : [])]);
  const rows = new Map<number, SlotRow>();
  heights?.forEach((height, i) => { if (!taken.has(i)) rows.set(i, { kind: 'slot', height }); });
  const textWidth = texts.find((t) => dataOf(t).bodyAside !== true)?.pose.width;
  const prefix = `${node.id}/`;
  const children = scene.childrenOf(node.id as never).map((id) => scene.get(id as never)!)
    // A slot draws an image, or for one with an id, a frame mark; a node's own marks are named `<id>/mark:<i>`.
    .filter((c) => typeof dataOf(c).text !== 'string' && !c.id.startsWith(`${prefix}mark:`)
      && (dataOf(c).image !== undefined || dataOf(c).diagram?.mark !== undefined))
    .sort((p, q) => p.pose.y - q.pose.y);
  const last = Math.max(-1, ...taken, ...(heights ?? []).map((_, i) => i));
  let next = 0;
  for (const child of children) {
    const fits = (i: number) => !taken.has(i) && located.every((t) => (t.index < i ? t.y < child.pose.y : t.y > child.pose.y));
    const open: number[] = [];
    for (let i = next; i <= last + children.length; i++) {
      if (heights !== undefined && i >= heights.length) break;
      if (fits(i)) open.push(i);
    }
    const at = open.find((i) => heights === undefined || Math.abs(heights[i]! - child.pose.height) < 0.5) ?? open[0];
    if (at === undefined) continue;
    next = at + 1;
    taken.add(at);
    const image = dataOf(child).image as SlotRow['image'] | undefined;
    const rowId = child.id.startsWith(prefix) ? child.id.slice(prefix.length) : '';
    rows.set(at, {
      kind: 'slot', height: heights?.[at] ?? child.pose.height,
      ...(textWidth !== undefined && child.pose.width < textWidth - 0.5 ? { width: child.pose.width } : {}),
      ...(rowId !== '' && !/^\d+$/.test(rowId) ? { id: rowId } : {}),
      ...(image !== undefined ? { image: { src: image.src, ...(image.opacity !== undefined ? { opacity: image.opacity } : {}) } } : {}),
    });
  }
  return [...rows].map(([index, row]) => ({ index, row }));
}

/** What a text row carries beside its text. */
export interface RowExtras { style?: RowTextStyle; id?: string; room?: string }

/** A text row as built: a `field` while its text still starts with its label, else a `label`. */
export function textRow(data: Data, { room, ...own }: RowExtras): Extract<Row, { kind: 'label' | 'field' }> {
  const text = data.text as string;
  const prefix = typeof data.bodyField === 'string' ? `${data.bodyField}: ` : null;
  return prefix !== null && text.startsWith(prefix)
    ? { kind: 'field', label: data.bodyField as string, value: text.slice(prefix.length), ...own, ...optional('room', room) }
    : { kind: 'label', text, ...own };
}

/** A header row as built: its title, its `aside`, and the pad its band records around the taller of the two. */
export function headerRow(data: Data, band: HeaderBand, aside: string | undefined, own: RowExtras): Row {
  const pad = headerPadOf(band);
  return {
    kind: 'header', text: typeof data.text === 'string' ? data.text : '', ...(pad !== HEADER_PAD ? { pad } : {}), ...(aside !== undefined ? { aside } : {}),
    ...own,
  };
}

/** The rows of a body that is not laid out again which hold no text, as it was built with them, each slot drawing what its
 *  child draws now. */
export function fixedRows(scene: ReadScene, node: ReadNode, { rows }: FixedBody): { index: number; row: Row }[] {
  const images = scene.childrenOf(node.id as never).map((id) => scene.get(id as never)!).filter((c) => dataOf(c).image !== undefined)
    .sort((p, q) => p.pose.y - q.pose.y);
  return rows.map(({ index, row }) => {
    if (row.kind !== 'slot') return { index, row };
    const { image: was, ...slot } = row;
    const own = row.id === undefined ? undefined : scene.get(`${node.id}/${row.id}` as never);
    const child = own ?? (was === undefined ? undefined : images.find((c) => !named(node, c)));
    if (child !== undefined && images.includes(child)) images.splice(images.indexOf(child), 1);
    const image = dataOf(child).image as SlotRow['image'] | undefined;
    return { index, row: { ...slot, ...(image !== undefined ? { image: { src: image.src, ...optional('opacity', image.opacity) } } : {}) } };
  });
}

/** Whether `child` is named by its row's own id rather than its place. */
const named = (node: ReadNode, child: ReadNode): boolean => !/^\d+$/.test(child.id.slice(node.id.length + 1));
