import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/fonts.css';
import { applyTheme, type AxisChoice, type Theme } from '@weasel-js/theme';
import { render, within } from '@testing-library/react';
import type { CSSProperties } from 'react';
import { Button } from '@weasel-js/ui/components/Button';
import { Input } from '@weasel-js/ui/components/Input';
import { DefaultMotif, titlebar } from '@weasel-js/ui/components/MotifFrame';
import { PropertyGroup, PropertyPanel } from '@weasel-js/ui/components/Properties';
import p from '../../components/Properties/Properties.module.css';

/** Test support: one of everything a desktop theme restyles, under `theme` at `selection`. */
export function mountThemed(theme: Theme, selection: AxisChoice) {
  const host = document.createElement('div');
  document.body.append(host);
  const release = applyTheme(host, theme, selection);
  const view = render(
    <DefaultMotif group={titlebar()}>
      <PropertyPanel title="Panel">
        <Button>Plain</Button>
        <Button stance="confirm">Main</Button>
        <Button pressed>Held</Button>
        <Input aria-label="Name" />
        <div style={{ color: 'var(--wzl-fg)' }}>
          <span data-testid="fg">text</span>
          <span data-testid="muted" style={{ color: 'var(--wzl-fg-muted)' }}>
            muted
          </span>
          <span data-testid="subtle" style={{ color: 'var(--wzl-fg-subtle)' }}>
            subtle
          </span>
        </div>
        <PropertyGroup title="Group">rows</PropertyGroup>
        <div style={{ '--wzl-bevel-raised': 'none' } as CSSProperties}>
          <Button>Quiet</Button>
        </div>
      </PropertyPanel>
    </DefaultMotif>,
    { container: host },
  );

  const own = within(host);
  const button = (name: string) => own.getByRole('button', { name });
  const group = own.getByRole('group', { name: 'Group' });
  const title = host.querySelector<HTMLElement>(`#${CSS.escape(group.getAttribute('aria-labelledby')!)}`)!;
  return {
    host,
    button,
    /** The panel's computed face: a sheet paints on its `::before`, not on its own box. */
    panelFace: () => getComputedStyle(host.querySelector(`.${p.panel}`)!, '::before'),
    frame: own.getByRole('textbox', { name: 'Name' }).parentElement!,
    group,
    title,
    strip: title.parentElement!.parentElement!,
    text: (step: 'fg' | 'muted' | 'subtle') => own.getByTestId(step),
    unmount() {
      view.unmount();
      release();
      host.remove();
    },
  };
}

/** A mounted {@link mountThemed} fixture. */
export type Themed = ReturnType<typeof mountThemed>;
