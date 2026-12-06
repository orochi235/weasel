/** Push every item of `items` onto `out`. A spread call (`out.push(...items)`) passes each item
 *  as an argument and overflows the stack past a few hundred thousand of them. */
export function appendAll<T>(out: T[], items: readonly T[]): void {
  for (const item of items) out.push(item);
}
