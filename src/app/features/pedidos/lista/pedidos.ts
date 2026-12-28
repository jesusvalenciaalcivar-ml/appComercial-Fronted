import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { EstadoPedido, EtiquetaEstado } from '../../../shared/estado-pedido/estado-pedido';
import { Icono } from '../../../shared/icono/icono';
import { METODOS } from '../../../shared/pedidos/pedido';
import { PedidosService } from '../../../shared/pedidos/pedidos.service';

const POR_PAGINA = 10;

// Las pestañas de arriba, en este orden; null muestra todos
const PESTANAS: { texto: string; estado: EstadoPedido | null }[] = [
  { texto: 'Todos', estado: null },
  { texto: 'Pendientes', estado: 'PENDIENTE' },
  { texto: 'Confirmados', estado: 'CONFIRMADO' },
  { texto: 'Preparando', estado: 'EN_PREPARACION' },
  { texto: 'Listos', estado: 'LISTO' },
  { texto: 'En camino', estado: 'EN_CAMINO' },
  { texto: 'Entregados', estado: 'ENTREGADO' },
  { texto: 'Cancelados', estado: 'CANCELADO' },
];

/** La tabla de pedidos, con pestañas por estado, buscador, filtros y páginas */
@Component({
  selector: 'app-pedidos',
  imports: [CurrencyPipe, EtiquetaEstado, Icono, RouterLink, RouterOutlet],
  templateUrl: './pedidos.html',
  styleUrls: ['../../../shared/pagina.css', './pedidos.css'],
})
export class Pedidos {
  private readonly pedidos = inject(PedidosService).pedidos;

  // El detalle se abre encima y la lista solo se esconde: al volver siguen la página y los filtros
  protected readonly detalleAbierto = signal(false);

  // Los filtros; vacío o null significa «todos»
  protected readonly estado = signal<EstadoPedido | null>(null);
  protected readonly texto = signal('');
  protected readonly metodo = signal('');
  protected readonly entrega = signal('');

  protected readonly metodos = METODOS;
  protected readonly pestanas = computed(() =>
    PESTANAS.map((pestana) => ({
      ...pestana,
      cantidad: this.pedidos().filter(
        (pedido) => !pestana.estado || pedido.estado === pestana.estado,
      ).length,
    })),
  );

  // BACKEND: filtra y pagina en el navegador, sobre todos los pedidos cargados. Sirve para los de un
  // día; con miles, los filtros y la página deben ir en la petición y filtrar el backend
  protected readonly filtrados = computed(() => {
    const [estado, metodo, entrega] = [this.estado(), this.metodo(), this.entrega()];
    const buscado = normalizar(this.texto());
    return this.pedidos().filter(
      ({ numero, cliente, ...pedido }) =>
        (!estado || pedido.estado === estado) &&
        (!metodo || pedido.metodoPago === metodo) &&
        (!entrega || (pedido.domicilio ? 'DOMICILIO' : 'RETIRO') === entrega) &&
        normalizar(
          `#${numero} ${cliente.nombres} ${cliente.apellidos} ${cliente.telefono}`,
        ).includes(buscado),
    );
  });

  private readonly totalPaginas = computed(() => Math.ceil(this.filtrados().length / POR_PAGINA));
  protected readonly paginas = computed(() =>
    Array.from({ length: this.totalPaginas() }, (_, i) => i + 1),
  );
  // Vuelve a la 1 si cambia un filtro o la cantidad de páginas, pero no al avanzar un pedido
  protected readonly pagina = linkedSignal({
    source: () => [this.estado(), this.texto(), this.metodo(), this.entrega(), this.totalPaginas()],
    computation: () => 1,
  });
  protected readonly desde = computed(() => (this.pagina() - 1) * POR_PAGINA);
  protected readonly visibles = computed(() =>
    this.filtrados().slice(this.desde(), this.desde() + POR_PAGINA),
  );

  // Las casillas de cada fila. Todavía no hay ninguna acción para los marcados
  protected readonly marcados = signal<ReadonlySet<number>>(new Set());
  protected readonly todosMarcados = computed(
    () =>
      this.visibles().length > 0 &&
      this.visibles().every((pedido) => this.marcados().has(pedido.numero)),
  );

  protected marcar(numeros: number[], marcado: boolean): void {
    const marcados = new Set(this.marcados());
    for (const numero of numeros) {
      if (marcado) marcados.add(numero);
      else marcados.delete(numero);
    }
    this.marcados.set(marcados);
  }

  protected marcarVisibles(marcado: boolean): void {
    this.marcar(
      this.visibles().map((pedido) => pedido.numero),
      marcado,
    );
  }
}

// "jose" encuentra a «José» y "0987654321" a «098 765 4321»
function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f\s]/g, '')
    .toLowerCase();
}
