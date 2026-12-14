import { ApplicationConfig, provideBrowserGlobalErrorListeners, isDevMode } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { provideStore } from '@ngrx/store';
import { provideEffects } from '@ngrx/effects';
import { provideStoreDevtools } from '@ngrx/store-devtools';
import { provideRouterStore } from '@ngrx/router-store';
import { providePrimeNG } from 'primeng/config';
import Aura from '@primeuix/themes/aura';
import { definePreset } from '@primeuix/themes';
import { provideHttpClient } from '@angular/common/http';
import { environment } from './environments/environment.local';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideStore(),
    provideEffects(),
    provideStoreDevtools({ maxAge: 25, logOnly: !isDevMode() }),
    provideRouterStore(),
    provideHttpClient(),
    providePrimeNG({
      license: environment.primeNgLicenseKey,
      theme: {
        preset: definePreset(Aura, {
          semantic: {
            primary: {
              50: '{violet.50}',
              100: '{violet.100}',
              200: '{violet.200}',
              300: '{violet.300}',
              400: '{violet.400}',
              500: '{violet.500}',
              600: '{violet.600}',
              700: '{violet.700}',
              800: '{violet.800}',
              900: '{violet.900}',
              950: '{violet.950}',
            },
          },
        }),
        options: {
          darkModeSelector: '.app-dark',
          cssLayer: {
            name: 'primeng',
            order: 'theme, base, primeng, components, utilities'
          }
        }
      }
    }),
  ],
};
