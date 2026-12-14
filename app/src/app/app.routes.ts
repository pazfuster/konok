import type { Routes } from '@angular/router';

import { sesionGuard } from './core/sesion.guard';

// Las pantallas de la app. loadComponent carga cada una solo cuando hace falta.
export const routes: Routes = [
  {
    path: 'entrar',
    loadComponent: () => import('./paginas/entrar/entrar.page').then((m) => m.EntrarPage),
  },
  {
    // El enlace de invitación. Comprueba la sesión ella misma.
    path: 'unirse/:codigo',
    loadComponent: () => import('./paginas/unirse/unirse.page').then((m) => m.UnirsePage),
  },
  {
    // Se puede leer sin sesión, por eso va fuera de las pestañas
    path: 'privacidad',
    loadComponent: () => import('./paginas/privacidad/privacidad.page').then((m) => m.PrivacidadPage),
  },
  {
    // Todo lo demás va dentro de las pestañas y necesita sesión
    path: '',
    canActivate: [sesionGuard],
    loadChildren: () => import('./paginas/tabs/tabs.routes').then((m) => m.routes),
  },
  { path: '**', redirectTo: 'inicio' },
];
