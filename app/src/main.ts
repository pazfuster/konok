import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  PreloadAllModules,
  provideRouter,
  RouteReuseStrategy,
  withComponentInputBinding,
  withPreloading,
} from '@angular/router';
import { IonicRouteStrategy, provideIonicAngular } from '@ionic/angular';

import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';
import { sesionCaducadaInterceptor } from './app/core/sesion-caducada.interceptor';

// Arranca la app con sus "proveedores": las piezas que usa toda la app
bootstrapApplication(AppComponent, {
  providers: [
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    // mode 'ios': el mismo diseño minimalista en Android y en iPhone
    provideIonicAngular({ mode: 'ios' }),
    // withComponentInputBinding: los parámetros de la URL (:id) llegan como inputs
    provideRouter(routes, withPreloading(PreloadAllModules), withComponentInputBinding()),
    provideHttpClient(withInterceptors([sesionCaducadaInterceptor])),
  ],
});
