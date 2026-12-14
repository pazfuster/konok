import type { Routes } from '@angular/router';

import { TabsPage } from './tabs.page';

// Las tres pestañas de abajo. Las pantallas que cuelgan de una pestaña
// (como el detalle de un grupo) empiezan por su nombre: así la pestaña
// sigue marcada.
export const routes: Routes = [
  {
    path: '',
    component: TabsPage,
    children: [
      {
        path: 'inicio',
        loadComponent: () => import('../inicio/inicio.page').then((m) => m.InicioPage),
      },
      {
        path: 'inicio/grupos/:id',
        loadComponent: () => import('../grupo/grupo.page').then((m) => m.GrupoPage),
      },
      {
        path: 'inicio/avisos',
        loadComponent: () => import('../avisos/avisos.page').then((m) => m.AvisosPage),
      },
      {
        path: 'inicio/ajustes',
        loadComponent: () => import('../ajustes/ajustes.page').then((m) => m.AjustesPage),
      },
      {
        path: 'mi-horario',
        loadComponent: () => import('../mi-horario/mi-horario.page').then((m) => m.MiHorarioPage),
      },
      {
        path: 'quedadas',
        loadComponent: () => import('../quedadas/quedadas.page').then((m) => m.QuedadasPage),
      },
      {
        path: 'quedadas/:id',
        loadComponent: () => import('../quedada/quedada.page').then((m) => m.QuedadaPage),
      },
      { path: '', redirectTo: 'inicio', pathMatch: 'full' },
    ],
  },
];
