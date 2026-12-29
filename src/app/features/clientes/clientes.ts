import { CurrencyPipe } from '@angular/common';
import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ClienteConCompras } from '../../shared/clientes/cliente';
import { CLIENTES } from '../../shared/clientes/datos-ejemplo';
import { EtiquetaEstado } from '../../shared/estado-pedido/estado-pedido';
import { cualDia, haceDias } from '../../shared/fecha';
import { Icono } from '../../shared/icono/icono';
import { normalizar } from '../../shared/lista/normalizar';
import { POR_PAGINA, Paginador } from '../../shared/lista/paginador';
import { PedidosService } from '../../shared/pedidos/pedidos.service';

// Cómo se comparan dos clientes en cada orden; los que tienen más van primero
const ORDENES = {
  total: (a: ClienteConCompras, b: ClienteConCompras) => b.total - a.total,
  pedidos: (a: ClienteConCompras, b: ClienteConCompras) => b.pedidos - a.pedidos,
  ultimo: (a: ClienteConCompras, b: ClienteConCompras) =>
    (b.ultimoPedido ?? '').localeCompare(a.ultimoPedido ?? ''),
  nombre: (a: ClienteConCompras, b: ClienteConCompras) =>
    a.nombres.localeCompare(b.nombres, 'es') || a.apellidos.localeCompare(b.apellidos, 'es'),
};

/** Quiénes compran y cuánto. El ojito muestra sus datos y sus pedidos de hoy */
@Component({
  selector: 'app-clientes',
  imports: [CurrencyPipe, EtiquetaEstado, Icono, Paginador, RouterLink],
  templateUrl: './clientes.html',
  styleUrls: [
    '../../shared/pagina.css',
    '../../shared/lista/lista.css',
    '../../shared/formulario.css',
    './clientes.css',
  ],
})
export class Clientes {
  private readonly injector = inject(Injector);
  private readonly pedidos = inject(PedidosService).pedidos;

  // BACKEND: GET /api/v1/panel/clientes. Con miles, la búsqueda, el orden y la página van en la
  // petición, y el backend responde también cuántos hay y cuántos son nuevos
  protected readonly clientes: readonly ClienteConCompras[] = CLIENTES;

  private readonly inicioDeMes = `${haceDias(0).slice(0, 7)}-01`;
  protected readonly nuevos = this.clientes.filter(
    ({ registrado }) => registrado >= this.inicioDeMes,
  ).length;

  // ---------- Filtros ----------

  protected readonly texto = signal('');
  /** Los registrados desde ese día; vacío son todos */
  protected readonly desde = signal('');
  protected readonly orden = signal<keyof typeof ORDENES>('total');

  protected readonly periodos = [
    { texto: 'Registrados: todos', desde: '' },
    { texto: 'Registrados este mes', desde: this.inicioDeMes },
    { texto: 'Registrados en 90 días', desde: haceDias(90) },
    { texto: 'Registrados este año', desde: `${haceDias(0).slice(0, 4)}-01-01` },
  ];

  protected readonly filtrados = computed(() => {
    const buscado = normalizar(this.texto());
    const sinEspacios = buscado.replace(/\s/g, '');
    return this.clientes
      .filter(
        ({ nombres, apellidos, correo, telefono, registrado }) =>
          registrado >= this.desde() &&
          (normalizar(`${nombres} ${apellidos}`).includes(buscado) ||
            correo.includes(buscado) ||
            // «0987654321» encuentra a «098 765 4321»
            telefono.replace(/\s/g, '').includes(sinEspacios)),
      )
      .sort(ORDENES[this.orden()]);
  });

  private readonly totalPaginas = computed(() => Math.ceil(this.filtrados().length / POR_PAGINA));
  protected readonly pagina = linkedSignal({
    source: () => [this.texto(), this.desde(), this.orden(), this.totalPaginas()],
    computation: () => 1,
  });
  protected readonly visibles = computed(() =>
    this.filtrados().slice((this.pagina() - 1) * POR_PAGINA, this.pagina() * POR_PAGINA),
  );

  protected readonly cualDia = cualDia;

  /** Uno de 6 colores. Sale del id: así cada cliente conserva el suyo al filtrar u ordenar */
  protected tono(id: string): number {
    return [...id].reduce((suma, letra) => suma + letra.charCodeAt(0), 0) % 6;
  }

  // ---------- Ventana con los datos de un cliente ----------

  private readonly ventana = viewChild.required<ElementRef<HTMLDialogElement>>('ventana');
  protected readonly abierto = signal<ClienteConCompras | null>(null);
  // BACKEND: aquí solo están los pedidos de hoy. Para verlos todos hace falta otra ruta
  protected readonly susPedidos = computed(() =>
    this.pedidos().filter(({ cliente }) => cliente.id === this.abierto()?.id),
  );

  constructor() {
    // «Ver perfil», en un pedido, llega con el cliente en la dirección: ?cliente=…
    const id = inject(ActivatedRoute).snapshot.queryParamMap.get('cliente');
    const cliente = this.clientes.find((uno) => uno.id === id);
    if (cliente) this.abrir(cliente);
  }

  protected abrir(cliente: ClienteConCompras): void {
    this.abierto.set(cliente);
    afterNextRender(() => this.ventana().nativeElement.showModal(), { injector: this.injector });
  }

  protected cerrar(): void {
    this.ventana().nativeElement.close();
  }
}
