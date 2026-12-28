import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';
import { chargerConfig } from './app/core/config';

// Configuration externalisée (config.json à côté de index.html) lue avant le démarrage d'Angular
chargerConfig()
  .then(() => bootstrapApplication(AppComponent, appConfig))
  .catch((err) => console.error(err));

// PWA : installation sur l'appareil, démarrage rapide et page « Hors ligne » (hors développement local)
if ('serviceWorker' in navigator && !['localhost', '127.0.0.1'].includes(location.hostname)) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => console.warn('Service worker non enregistré', err));
  });
}
