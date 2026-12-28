import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Icono, NombreIcono } from '../../shared/icono/icono';
import { PedidosService } from '../../shared/pedidos/pedidos.service';
import { AuthService } from '../auth/auth.service';
import { AvisoSesion } from '../auth/aviso-sesion';

interface ItemMenu {
  ruta: string;
  texto: string;
  icono: NombreIcono;
  /** El número en el círculo; sin él no se muestra */
  contador?: number;
  /** Círculo amarillo en vez de rojo */
  amarillo?: boolean;
}

// BACKEND: los contadores de Pedidos (7) y Stock (6) son fijos. El de Transferencias ya se calcula
// en contador(); los otros dos se conectan igual cuando lleguen sus datos
const MENU: { titulo: string; items: ItemMenu[] }[] = [
  {
    titulo: 'Ventas',
    items: [
      { ruta: '/pedidos', texto: 'Pedidos', icono: 'pedidos', contador: 7 },
      { ruta: '/transferencias', texto: 'Transferencias', icono: 'banco' },
      { ruta: '/clientes', texto: 'Clientes', icono: 'clientes' },
    ],
  },
  {
    titulo: 'Catálogo',
    items: [
      { ruta: '/productos', texto: 'Productos', icono: 'productos' },
      { ruta: '/categorias', texto: 'Categorías y marcas', icono: 'categorias' },
      { ruta: '/ofertas', texto: 'Ofertas', icono: 'ofertas' },
    ],
  },
  {
    titulo: 'Inventario',
    items: [
      { ruta: '/stock', texto: 'Stock', icono: 'stock', contador: 6, amarillo: true },
      { ruta: '/lotes', texto: 'Lotes y vencimientos', icono: 'calendario' },
      { ruta: '/movimientos', texto: 'Movimientos', icono: 'movimientos' },
    ],
  },
  { titulo: 'Análisis', items: [{ ruta: '/reportes', texto: 'Reportes', icono: 'reportes' }] },
  {
    titulo: 'Administración',
    items: [
      { ruta: '/sucursales', texto: 'Sucursales', icono: 'sucursal' },
      { ruta: '/usuarios', texto: 'Usuarios y roles', icono: 'escudo' },
      { ruta: '/configuracion', texto: 'Configuración', icono: 'ajustes' },
    ],
  },
];

// Marco de todas las páginas del panel: barra lateral fija, barra de arriba y el contenido
@Component({
  selector: 'app-panel',
  imports: [AvisoSesion, Icono, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './panel.html',
  styleUrl: './panel.css',
  host: { '(document:keydown.escape)': 'cerrarMenu()' },
})
export class Panel {
  protected readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);
  private readonly lateral = viewChild.required<ElementRef<HTMLElement>>('lateral');
  private readonly botonMenu = viewChild.required<ElementRef<HTMLButtonElement>>('botonMenu');

  protected readonly menu = MENU;
  private readonly porVerificar = inject(PedidosService).porVerificar;
  // Solo se usa en pantallas angostas: en computadora la barra lateral siempre está visible
  protected readonly menuAbierto = signal(false);

  protected readonly nombre = computed(() => {
    const usuario = this.auth.usuario();
    return usuario ? `${primera(usuario.nombres)} ${primera(usuario.apellidos)}` : '';
  });
  protected readonly iniciales = computed(() => {
    const usuario = this.auth.usuario();
    return usuario ? (usuario.nombres.charAt(0) + usuario.apellidos.charAt(0)).toUpperCase() : '';
  });
  protected readonly rol = computed(() => nombreDelRol(this.auth.usuario()?.rol));

  // Transferencias cuenta las que faltan por verificar; las demás usan el número de MENU
  protected contador(item: ItemMenu): number | undefined {
    return item.ruta === '/transferencias' ? this.porVerificar().length : item.contador;
  }

  // El foco entra al menú para que con el teclado se pueda recorrer apenas se abre
  protected abrirMenu(): void {
    this.menuAbierto.set(true);
    afterNextRender(() => this.lateral().nativeElement.querySelector('a')?.focus(), {
      injector: this.injector,
    });
  }

  // Con Escape el foco vuelve al botón ☰; si no, quedaría en un enlace ya oculto
  protected cerrarMenu(): void {
    if (!this.menuAbierto()) return;
    this.menuAbierto.set(false);
    this.botonMenu().nativeElement.focus();
  }
}

// «Carlos Andrés» → «Carlos»
function primera(texto: string): string {
  return texto.trim().split(' ')[0];
}

// Un switch y no un objeto: un rol como "constructor" no puede colarse por las propiedades de Object
function nombreDelRol(rol: string | undefined): string {
  switch (rol) {
    case 'ADMIN':
      return 'Administrador';
    case 'EMPLEADO':
      return 'Empleado';
    case 'REPARTIDOR':
      return 'Repartidor';
    default:
      return '';
  }
}
