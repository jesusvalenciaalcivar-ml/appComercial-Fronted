import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';

// Los formularios avisan si hay cambios sin guardar
const avisarAlSalir = [(pagina: { puedeSalir(): boolean }) => pagina.puedeSalir()];

// Agregar y editar usan la misma pantalla
const formularioDeProducto = {
  loadComponent: () =>
    import('./features/productos/formulario/producto-formulario').then((m) => m.ProductoFormulario),
  canDeactivate: avisarAlSalir,
};

const formularioDeOferta = {
  loadComponent: () =>
    import('./features/ofertas/formulario/oferta-formulario').then((m) => m.OfertaFormulario),
  canDeactivate: avisarAlSalir,
};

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
      {
        path: 'clientes',
        loadComponent: () => import('./features/clientes/clientes').then((m) => m.Clientes),
      },
      {
        path: 'productos',
        loadComponent: () =>
          import('./features/productos/lista/productos').then((m) => m.Productos),
        children: [
          { path: 'nuevo', ...formularioDeProducto },
          { path: ':id', ...formularioDeProducto },
        ],
      },
      {
        path: 'categorias',
        loadComponent: () => import('./features/categorias/categorias').then((m) => m.Categorias),
      },
      {
        path: 'stock',
        loadComponent: () => import('./features/stock/stock').then((m) => m.Stock),
      },
      {
        path: 'lotes',
        loadComponent: () => import('./features/lotes/lotes').then((m) => m.Lotes),
      },
      {
        path: 'movimientos',
        loadComponent: () =>
          import('./features/movimientos/lista/movimientos').then((m) => m.Movimientos),
      },
      {
        path: 'movimientos/nuevo',
        loadComponent: () =>
          import('./features/movimientos/ingreso/ingreso').then((m) => m.IngresoMercaderia),
        canDeactivate: avisarAlSalir,
      },
      {
        path: 'ofertas',
        loadComponent: () => import('./features/ofertas/lista/ofertas').then((m) => m.Ofertas),
      },
      { path: 'ofertas/nueva', ...formularioDeOferta },
      { path: 'ofertas/:id', ...formularioDeOferta },
      {
        path: 'reportes',
        loadComponent: () => import('./features/reportes/reportes').then((m) => m.Reportes),
      },
      {
        path: 'sucursales',
        loadComponent: () => import('./features/sucursales/sucursales').then((m) => m.Sucursales),
        canDeactivate: avisarAlSalir,
      },
      {
        path: 'usuarios',
        loadComponent: () => import('./features/usuarios/usuarios').then((m) => m.Usuarios),
      },
      {
        path: 'configuracion',
        loadComponent: () =>
          import('./features/configuracion/configuracion').then((m) => m.Configuracion),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
