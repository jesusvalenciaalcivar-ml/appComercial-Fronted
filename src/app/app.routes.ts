import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';

/**
 * Qué página abre cada dirección. Cada una se descarga al entrar en ella (loadComponent), así el
 * login no carga el panel entero.
 */
export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
  },
  {
    // El marco (barra lateral y barra de arriba) envuelve a todas las páginas del panel
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./core/layout/panel').then((m) => m.Panel),
    children: [
      {
        path: '',
        loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'pedidos',
        loadComponent: () => import('./features/pedidos/lista/pedidos').then((m) => m.Pedidos),
        // Hija de la lista: el detalle se abre encima y la lista conserva sus filtros
        children: [
          {
            path: ':numero',
            loadComponent: () =>
              import('./features/pedidos/detalle/pedido-detalle').then((m) => m.PedidoDetalle),
          },
        ],
      },
      {
        path: 'transferencias',
        loadComponent: () =>
          import('./features/transferencias/transferencias').then((m) => m.Transferencias),
      },
      // shortcut: toda sección sin página cae aquí; cada página nueva se agrega antes de esta ruta
      {
        path: ':seccion',
        loadComponent: () =>
          import('./features/proximamente/proximamente').then((m) => m.Proximamente),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
