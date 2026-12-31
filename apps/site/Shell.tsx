import { IconRegistryProvider } from '@weasel-js/icons/react';
import { ActionsProvider, SelectionContextProvider } from '@weasel-js/routing/react';
import icons from 'virtual:weasel-icons';
import { registerDefaultFont } from '@shared/defaultFont';
import { WeaselDemos } from './WeaselDemos';

registerDefaultFont('weasel demo');

const ICON_VARIANTS = { all: () => import('virtual:weasel-icons/all') };

export default function Shell() {
  return (
    <IconRegistryProvider icons={icons} variants={ICON_VARIANTS}>
      <ActionsProvider>
        <SelectionContextProvider>
          <WeaselDemos />
        </SelectionContextProvider>
      </ActionsProvider>
    </IconRegistryProvider>
  );
}
