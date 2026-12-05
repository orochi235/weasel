import { useCommand } from '@weasel-js/core';
import {
  RELEASE_MEMBERS_ACTION_ID, RESET_LABEL_ACTION_ID, RESET_ROUTE_ACTION_ID, TOGGLE_HOPS_ACTION_ID, SET_ROUTER_ACTION_IDS,
} from '@weasel-js/diagram';
import { pref } from '@weasel-js/prefs';
import {
  EDITOR_ACTIONS, SNAPPING_KEY, downloadBlob, pickFile, menuRun, useOpenCommand, useSaveCommand, type MenuContributions,
} from '@weasel-js/editor';
import type { ChartScene } from './chartDocument';
import { CHART_FILE_EXTENSION, chartFromJson, chartToJson, loadLatestChart, replaceChart } from './chartPersistence';
import { EXPORT_MENU } from './exportCommands';
import { icon } from './icons.gen';
import { IMPORT_ACTION } from './importExport';
import { PAGE_MENU } from './pages/useChartPages';
import { useChartPref } from './prefs';
import { THEME_MENU } from './theme/themeCommands';
import { reportFailure } from './reportFailure';

export const CHART_ACTIONS = {
  new: 'chart.new', open: 'chart.open', save: 'chart.save',
  grid: 'chart.view.grid', snapToGrid: 'chart.view.snapToGrid', snapToShapes: 'chart.view.snapToShapes',
  snapToGaps: 'chart.view.snapToGaps', autoLayout: 'chart.arrange.autoLayout',
} as const;

/** Chart mode's File (Import and Export included), Edit, View, Format, Arrange, and Page menus. Undo, Redo and Delete are the kit's own actions; the connector routers, Reset route, Reset label, Line jumps, and Release members are the diagram package's. */
export const CHART_MENUS: MenuContributions = {
  file: {
    open: menuRun({ new: CHART_ACTIONS.new, open: CHART_ACTIONS.open, import: IMPORT_ACTION }),
    save: menuRun({ save: CHART_ACTIONS.save }),
    export: EXPORT_MENU,
  },
  edit: {
    history: menuRun({ undo: 'undo', redo: 'redo' }),
    remove: menuRun({ delete: 'delete' }),
  },
  view: {
    grid: menuRun({ grid: CHART_ACTIONS.grid, snapToGrid: CHART_ACTIONS.snapToGrid }),
    snap: menuRun({ snapToShapes: CHART_ACTIONS.snapToShapes, snapToGaps: CHART_ACTIONS.snapToGaps }),
    prefs: menuRun({ preferences: EDITOR_ACTIONS.preferences }),
  },
  format: {
    theme: THEME_MENU,
    connector: pref.group('', {
      connector: pref.group('Connector', {
        router: menuRun(SET_ROUTER_ACTION_IDS),
        route: menuRun({ resetRoute: RESET_ROUTE_ACTION_ID }),
        label: menuRun({ resetLabel: RESET_LABEL_ACTION_ID }),
        hops: menuRun({ hops: TOGGLE_HOPS_ACTION_ID }),
      }, { as: 'menu' }),
    }),
  },
  arrange: {
    layout: menuRun({ autoLayout: CHART_ACTIONS.autoLayout }),
    containers: menuRun({ releaseMembers: RELEASE_MEMBERS_ACTION_ID }),
  },
  page: PAGE_MENU,
};

async function openChart(scene: ChartScene, onReplaced: () => void): Promise<void> {
  const file = await pickFile(`${CHART_FILE_EXTENSION},application/json`);
  if (file === null) return;
  await loadLatestChart(scene, async () => chartFromJson(await file.text()), (chart) => {
    replaceChart(scene, chart, 'Open chart');
    onReplaced();
  });
}

/** Registers Open and Save, and View's grid and snapping toggles, on the nearest `<ActionsProvider>`. New… is
 *  `NewChart`'s, which owns its dialog. `onReplaced` runs once Open has replaced the chart. */
export function useChartCommands(scene: ChartScene, onReplaced: () => void): void {
  useOpenCommand(CHART_ACTIONS.open, 'Open…', () => {
    openChart(scene, onReplaced).catch(reportFailure('Could not open the file'));
  });
  useSaveCommand(CHART_ACTIONS.save, 'Save', () => {
    downloadBlob(new Blob([chartToJson(scene)], { type: 'application/json' }), `chart${CHART_FILE_EXTENSION}`);
  });
  const [gridVisible, setGridVisible] = useChartPref('view.gridVisible');
  const [snapToGrid, setSnapToGrid] = useChartPref('view.snapToGrid');
  useCommand(CHART_ACTIONS.grid, 'Show grid', () => setGridVisible(!gridVisible), {
    icon: icon('ui:grid'),
    active: () => gridVisible,
    keys: { spec: { kind: 'key', key: "'", code: 'Quote', mods: { mod: true } }, opts: { id: `${CHART_ACTIONS.grid}.key` } },
  });
  useCommand(CHART_ACTIONS.snapToGrid, 'Snap to grid', () => setSnapToGrid(!snapToGrid), {
    icon: icon('ui:snap'),
    active: () => snapToGrid,
    keys: SNAPPING_KEY,
  });
  const [snapToShapes, setSnapToShapes] = useChartPref('view.alignmentSnap');
  const [snapToGaps, setSnapToGaps] = useChartPref('view.spacingSnap');
  useCommand(CHART_ACTIONS.snapToShapes, 'Snap to other shapes', () => setSnapToShapes(!snapToShapes), {
    icon: icon('snapShapes'),
    active: () => snapToShapes,
  });
  useCommand(CHART_ACTIONS.snapToGaps, 'Snap to equal gaps', () => setSnapToGaps(!snapToGaps), {
    icon: icon('snapGaps'),
    active: () => snapToGaps,
  });
}
