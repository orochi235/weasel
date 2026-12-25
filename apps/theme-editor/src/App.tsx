import { useCanonicalHashRoute } from '@shared/hashRoute';
import { PaletteLab } from './PaletteLab';
import { ThemeEditor } from './ThemeEditor';
import { ThemePrefs } from './ThemePrefs';

const ROUTES = ['palette', 'theme', 'prefs'] as const;

export function App() {
  const route = useCanonicalHashRoute(ROUTES, 'palette');

  if (route === 'theme') return <ThemeEditor />;
  if (route === 'prefs') return <ThemePrefs />;
  return <PaletteLab />;
}
