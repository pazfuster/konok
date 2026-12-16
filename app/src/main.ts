import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { isDevMode } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  PreloadAllModules,
  provideRouter,
  RouteReuseStrategy,
  withComponentInputBinding,
  withPreloading,
} from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { IonicRouteStrategy, provideIonicAngular } from '@ionic/angular';

import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';
import { sesionCaducadaInterceptor } from './app/core/sesion-caducada.interceptor';

// Al volver de Google, Netlify puede arrastrar ?state=...&code=... a la
// dirección. Es un código ya usado: lo quitamos para que no quede a la vista.
const parametros = new URLSearchParams(location.search);
if (parametros.has('code') && parametros.has('state')) {
  history.replaceState(null, '', location.pathname);
}

// Arranca la app con sus "proveedores": las piezas que usa toda la app
bootstrapApplication(AppComponent, {
  providers: [
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    // mode 'ios': el mismo diseño minimalista en Android y en iPhone
    provideIonicAngular({ mode: 'ios' }),
    // withComponentInputBinding: los parámetros de la URL (:id) llegan como inputs
    provideRouter(routes, withPreloading(PreloadAllModules), withComponentInputBinding()),
    provideHttpClient(withInterceptors([sesionCaducadaInterceptor])),
    // PWA: el service worker guarda la app para que abra rápido y se pueda
    // instalar. Solo en producción: en desarrollo molestaría al recargar.
    // Nunca guarda respuestas de la API (no hay "dataGroups" en ngsw-config.json).
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
});
