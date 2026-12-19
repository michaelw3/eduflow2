import { activeChild, chooseCompanion, family, ready } from './state';
import { Onboarding } from '@/screens/onboarding/Onboarding';
import { PickCompanion } from '@/screens/onboarding/PickCompanion';
import { Shell } from './Shell';
import { route } from './router';

export function App() {
  if (!ready.value) return null;
  const fam = family.value;
  const child = activeChild.value;
  if (!fam || !fam.onboardingDone) return <Onboarding />;
  // A child added later in parent mode picks a companion the first time they open the app.
  if (child && !child.companionId && !route.value.startsWith('/parent')) return <PickCompanion child={child} onPicked={(id) => chooseCompanion(child.id, id)} />;
  return <Shell />;
}
