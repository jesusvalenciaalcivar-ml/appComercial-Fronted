import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { EstadoPedido, EtiquetaEstado } from '../../../shared/estado-pedido/estado-pedido';
import { Icono } from '../../../shared/icono/icono';
import { Casillas } from '../../../shared/lista/casillas';
import { normalizar } from '../../../shared/lista/normalizar';
import { POR_PAGINA, Paginador } from '../../../shared/lista/paginador';
import { METODOS } from '../../../shared/pedidos/pedido';
import { PedidosService } from '../../../shared/pedidos/pedidos.service';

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
  imports: [CurrencyPipe, EtiquetaEstado, Icono, Paginador, RouterLink, RouterOutlet],
  templateUrl: './pedidos.html',
  styleUrls: [
    '../../../shared/pagina.css',
    '../../../shared/pestanas.css',
    '../../../shared/lista/lista.css',
    './pedidos.css',
  ],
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
  // Vuelve a la 1 si cambia un filtro o la cantidad de páginas, pero no al avanzar un pedido
  protected readonly pagina = linkedSignal({
    source: () => [this.estado(), this.texto(), this.metodo(), this.entrega(), this.totalPaginas()],
    computation: () => 1,
  });
  protected readonly visibles = computed(() =>
    this.filtrados().slice((this.pagina() - 1) * POR_PAGINA, this.pagina() * POR_PAGINA),
  );

  // Todavía no hay ninguna acción para los pedidos marcados
  protected readonly casillas = new Casillas(
    computed(() => this.visibles().map((pedido) => pedido.numero)),
  );
}
