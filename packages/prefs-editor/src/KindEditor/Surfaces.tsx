import { type ReactNode } from 'react';
import type { PrefLeaf } from '@weasel-js/prefs';
import { BENCH_PATHS, benchSchemas } from '@weasel-js/prefs/edit';
import { BarMenu, holdScope, type LeafRenderer, PrefsBar, PrefsForm, resolveIcon, ToolOptionsBar } from '@weasel-js/ui';
import { GhostSurface } from './GhostSurface';
import { PanelSurface } from './PanelSurface';
import type { BenchHold } from './useBench';
import s from './KindEditor.module.css';

/** What a surface draws the sample from. */
export interface BenchSurfaceContext {
  leaf: PrefLeaf;
  /** The sample's repaired stored value, which may be empty or encoded. */
  value: unknown;
  /** Write a new value for every surface to show. Writes are dropped while disabled or read-only. */
  setValue(value: unknown): void;
  holds: ReadonlySet<BenchHold>;
  renderers?: Record<string, LeafRenderer>;
}

/** A surface of the host's own, drawn on the bench beside the kit's: labkit's `ControlPanel`, an app's inspector. */
export interface BenchSurface {
  id: string;
  title: string;
  /** What the card says under its title: what draws it, and what it shows. */
  note?: string;
  draw(ctx: BenchSurfaceContext): ReactNode;
}

/** The error a row shows while the bench holds Error. */
export const SAMPLE_ERROR = 'A sample error, shown while Error is on.';

/** `set` holding `path` when `on`, else nothing. */
const pathsIf = (on: boolean, path: string): ReadonlySet<string> | undefined => (on ? new Set([path]) : undefined);

type WriteSample = (value: unknown, field?: string) => void;
type SurfaceProps = Omit<BenchSurfaceContext, 'setValue'> & { setValue: WriteSample };

const writeAt = (root: string, write: WriteSample) => (path: string, value: unknown): void => {
  if (path === root) write(value);
  else if (path.startsWith(`${root}.`)) write(value, path.slice(root.length + 1));
};

/** The kit's surfaces, each drawn as its own component draws a leaf. */
const KIT_SURFACES: readonly (Omit<BenchSurface, 'draw'> & { draw(ctx: SurfaceProps): ReactNode })[] = [
  {
    id: 'form', title: 'Preferences form', note: 'PrefsForm, list layout',
    draw: ({ leaf, value, setValue, holds, renderers }) => {
      const at = BENCH_PATHS.form;
      return (
        <PrefsForm layout="list" schema={benchSchemas(leaf).form} values={{ [at]: value }} onChange={writeAt(at, setValue)}
          renderers={renderers} showHidden mixed={pathsIf(holds.has('mixed'), at)} changed={pathsIf(holds.has('changed'), at)}
          errors={holds.has('error') ? new Map([[at, SAMPLE_ERROR]]) : undefined} />
      );
    },
  },
  {
    id: 'panel', title: 'Node properties', note: 'SelectionPanel over two scratch nodes',
    draw: ({ leaf, value, setValue, holds, renderers }) => (
      <PanelSurface leaf={leaf} value={value} mixed={holds.has('mixed')} renderers={renderers} onValue={setValue} />
    ),
  },
  {
    id: 'bar', title: 'Bar', note: 'PrefsBar, framed',
    draw: ({ leaf, value, setValue, holds, renderers }) => (
      <PrefsBar framed schema={benchSchemas(leaf).bar} values={{ [BENCH_PATHS.bar]: value }} onChange={writeAt(BENCH_PATHS.bar, setValue)}
        renderers={renderers} mixed={pathsIf(holds.has('mixed'), BENCH_PATHS.bar)} />
    ),
  },
  {
    id: 'toolOptions', title: 'Tool options', note: 'ToolOptionsBar',
    draw: ({ leaf, value, setValue, holds, renderers }) => (
      <ToolOptionsBar label="Tool" schema={benchSchemas(leaf).form} values={{ [BENCH_PATHS.form]: value }} onChange={writeAt(BENCH_PATHS.form, setValue)}
        renderers={renderers} mixed={pathsIf(holds.has('mixed'), BENCH_PATHS.form)} />
    ),
  },
  {
    id: 'popover', title: 'Popover', note: 'A panel opened from a bar button',
    draw: ({ leaf, value, setValue, holds, renderers }) => (
      <PrefsBar schema={benchSchemas(leaf).popover} values={{ [BENCH_PATHS.popover]: value }} onChange={writeAt(BENCH_PATHS.popover, setValue)}
        renderers={renderers} mixed={pathsIf(holds.has('mixed'), BENCH_PATHS.popover)} />
    ),
  },
  {
    id: 'menu', title: 'Menu', note: 'BarMenu; a menu has no mixed state',
    draw: ({ leaf, value, setValue, holds }) => {
      const schema = benchSchemas(leaf).menu;
      // A mixed path reads as holding nothing in a menu.
      const read = (path: string) => (path === BENCH_PATHS.menu && !holds.has('mixed') ? value : undefined);
      return <BarMenu label={schema.name} icon={resolveIcon(leaf.icon)} schema={schema} values={read} mixedAt={(path) => path === BENCH_PATHS.menu && holds.has('mixed')} onChange={writeAt(BENCH_PATHS.menu, setValue)} />;
    },
  },
  {
    id: 'ghost', title: 'Drag ghost', note: 'What a schema editor drags; drag it to see it follow the pointer',
    draw: ({ leaf, value, holds, renderers }) => (
      <GhostSurface leaf={leaf} value={value} disabled={holds.has('disabled')} renderers={renderers} />
    ),
  },
];

/** Every surface the sample is drawn on, each in a card held as the bench's states say. */
export function Surfaces({ leaf, value, setValue, holds, renderers, extra = [] }: SurfaceProps & { extra?: readonly BenchSurface[] }) {
  const ctx: SurfaceProps = { leaf, value, setValue, holds, renderers };
  return (
    <div className={s.surfaces}>
      {[KIT_SURFACES, extra].map((group, index) => group.map((surface) => (
        <section key={`${index}:${surface.id}`} className={s.card} aria-label={surface.title}>
          <header className={s.cardHeader}>
            <h4 className={s.cardTitle}>{surface.title}</h4>
            {surface.note && <span className={s.cardNote}>{surface.note}</span>}
          </header>
          <div className={s.cardBody}>
            {holdScope({ disabled: holds.has('disabled'), readOnly: holds.has('readOnly') }, surface.draw(ctx))}
          </div>
        </section>
      )))}
    </div>
  );
}
