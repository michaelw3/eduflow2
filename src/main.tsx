import { render } from 'preact';
import '@fontsource/rubik/hebrew-400.css';
import '@fontsource/rubik/hebrew-500.css';
import '@fontsource/rubik/hebrew-600.css';
import '@fontsource/rubik/hebrew-700.css';
import '@fontsource/rubik/hebrew-800.css';
import '@fontsource/rubik/latin-400.css';
import '@fontsource/rubik/latin-600.css';
import '@fontsource/rubik/latin-700.css';
import '@fontsource/rubik/latin-800.css';
import './styles/app.css';
import './app/features';
import { loadPacks } from './core/packs/packs';
import { bundledPackFiles } from './core/packs/bundled';
import { boot } from './app/state';
import { App } from './app/App';
import { registerSW } from 'virtual:pwa-register';

loadPacks(bundledPackFiles);
render(<App />, document.getElementById('app')!);
void boot();

// Offline support. Inside the Android app the files are already on the device.
if (!(window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()) {
  registerSW({
    immediate: true,
    // Look for a new version whenever the app comes back to the screen, not only at start.
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') void reg.update();
      });
    }
  });
}
