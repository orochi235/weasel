import { isShippedTheme } from '@weasel-js/diagram';
import { Button, CLOSE_BUTTON_PROPS } from '@weasel-js/ui/components/Button';
import { PropertyField, PropertyGroup, PropertyList, PropertyNote, PropertyPanel } from '@weasel-js/ui/components/Properties';
import type { ReactElement } from 'react';
import type { ChartScene } from '../chartDocument';
import { ThemeBox, ThemeColor } from './themeFields';
import { ThemeRoles } from './ThemeRoles';
import { useThemeEdit } from './useThemeEdit';

/** The Format sidebar's Theme panel: every color and the face of the chart's theme. A shipped theme
 *  is copied into the chart at the first edit. */
export function ThemePanel({ scene, onClose }: { scene: ChartScene; onClose: () => void }): ReactElement {
  const edit = useThemeEdit(scene);
  const { theme } = edit;
  return (
    <PropertyPanel title="Theme" actions={<Button {...CLOSE_BUTTON_PROPS} aria-label="Close theme" onClick={onClose} />}>
      <PropertyList pack="one-up">
        <PropertyNote>
          {isShippedTheme(theme) ? `${theme.name}. The first edit makes a copy kept in this chart.` : theme.name}
        </PropertyNote>
        <ThemeRoles edit={edit} />
        <PropertyGroup title="Connectors" pack="one-up">
          <ThemeColor edit={edit} path={['edge', 'stroke']} label="Connector" />
          {/* A connector naming no role labels in `edge.label` where the theme sets one, else in `label.fill`. */}
          <ThemeColor edit={edit} path={theme.edge.label !== undefined ? ['edge', 'label'] : ['label', 'fill']} label="Label" />
        </PropertyGroup>
        <PropertyGroup title="Containers" pack="one-up">
          <ThemeBox edit={edit} at={['container']} name="Container" />
        </PropertyGroup>
        <PropertyGroup title="Lanes" pack="one-up">
          <ThemeBox edit={edit} at={['lane', 'header']} name="Header" />
          {theme.lane.bodies.map((_, i) => <ThemeBox key={i} edit={edit} at={['lane', 'bodies', i]} name={`Lane ${i + 1}`} showFill={false} />)}
        </PropertyGroup>
        <PropertyGroup title="Page and text" pack="one-up">
          <ThemeColor edit={edit} path={['page']} label="Page" />
          <PropertyField kind="font-family" label="Font" value={theme.font.family} onChange={(f) => edit.commit(['font', 'family'], f)} />
          <PropertyField
            kind="number" label="Size" value={theme.font.size} min={4} max={96} step={1}
            onInput={(n) => edit.input(['font', 'size'], n)} onChange={(n) => edit.commit(['font', 'size'], n)}
            onCancel={edit.cancel}
          />
        </PropertyGroup>
        <PropertyGroup title="Series" pack="one-up">
          {theme.series.map((_, i) => <ThemeColor key={i} edit={edit} path={['series', i]} label={`Series ${i + 1}`} />)}
        </PropertyGroup>
      </PropertyList>
    </PropertyPanel>
  );
}
