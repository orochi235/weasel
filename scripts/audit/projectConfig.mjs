/** weasel's scour config, from the folder it is in: `.scour/`, or `.skulkr/`, that program's former name. */
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const file = ['.scour', '.skulkr'].map((dir) => join(import.meta.dirname, '../..', dir, 'config.mjs')).find((path) => existsSync(path));

export const { default: config, blameStep } = await import(/* @vite-ignore */ file);
