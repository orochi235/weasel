import type { CarriedItem, IngestItem } from '@weasel-js/gestures';
import type { ActionOf } from './defineAction';

type Take = ActionOf<string, { items: readonly IngestItem[]; size: number }>;

const take: Pick<Take, 'invoker' | 'preview'> = {
  invoker: { timing: 'immediate', run: (_deps, params) => { const read: readonly IngestItem[] | undefined = params?.items; void read; } },
  preview: (_deps, params) => {
    const size: number | undefined = params?.size;
    // @ts-expect-error a hovering drag's items have no contents to read
    const read: readonly IngestItem[] | undefined = params?.items;
    void size; void read;
  },
};
const textOf = (item: CarriedItem) => {
  if (item.kind === 'file') return item.file.name;
  // @ts-expect-error an item that is no file may still be pending
  return item.text;
};
void take; void textOf;
