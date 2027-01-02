import type { PoseOverride } from '@weasel-js/core';

type Entry = PoseOverride<number, string>;

const closure: Entry = { data: (stored) => stored.toUpperCase() };
const standalone: Entry = { data(stored) { return stored.toUpperCase(); } };
const receiver = {
  data(this: { label: string }, stored: string): string {
    return this.label || stored;
  },
};
// @ts-expect-error the fold calls data without a receiver
const requiresReceiver: Entry = receiver;

void [closure, standalone, requiresReceiver];
