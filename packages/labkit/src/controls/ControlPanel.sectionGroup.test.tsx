import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import { ControlPanel } from './ControlPanel';
import { gridOf } from './controlPack';
import { Subpanel } from '@weasel-js/ui/components/Properties';

describe('<ControlPanel> a group drawn as a section', () => {
  it('draws its help text under its heading', () => {
    const schema = f.schema({
      look: f
        .group({ glow: f.boolean(true).label('Glow') })
        .label('Look')
        .describe('Only affects the preview')
        .as('section'),
    });
    render(
      <ControlPanel schema={resolveConfigSchema(schema, [])} config={{}} setConfig={() => {}} />,
    );
    expect(screen.getByText('Only affects the preview')).toBeTruthy();
  });

  it("packs its rows as the panel's", () => {
    const schema = f.schema({
      size: f
        .group({ w: f.number(1).label('W'), h: f.number(2).label('H') })
        .label('Size')
        .as('section'),
    });
    render(
      <>
        <ControlPanel
          schema={resolveConfigSchema(schema, [])}
          config={{}}
          setConfig={() => {}}
          pack="one-up"
        />
        <Subpanel title="Bare" pack={gridOf('one-up')}>
          <p>row</p>
        </Subpanel>
      </>,
    );
    const body = (name: string) =>
      screen.getByRole('group', { name }).querySelector('[class*="subpanelBody"]')?.className;
    expect(body('Size')).toBe(body('Bare'));
  });
});
