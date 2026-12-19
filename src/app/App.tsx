import { activeChild, chooseCompanion, family, ready } from './state';
import { Onboarding } from '@/screens/onboarding/Onboarding';
import { PickCompanion } from '@/screens/onboarding/PickCompanion';
import { Shell } from './Shell';
import { route, segments } from './router';
import { fullScreens } from './sections';

export function App() {
  if (!ready.value) return null;
  const fam = family.value;
  const child = activeChild.value;
  if (!fam || !fam.onboardingDone) return <Onboarding />;
  // A child added later in parent mode picks a companion the first time they open the app.
  if (child && !child.companionId && !route.value.startsWith('/parent')) return <PickCompanion child={child} onPicked={(id) => chooseCompanion(child.id, id)} />;
  const parts = segments(route.value);
  const Full = child?.companionId ? fullScreens.get(parts[0] ?? '') : undefined;
  if (Full) return <Full key={route.value} path={parts.slice(1)} />;
  return <Shell />;
}
