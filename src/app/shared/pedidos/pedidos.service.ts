import { computed, inject, Injectable, signal } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { PEDIDOS, REPARTIDORES } from './datos-ejemplo';
import { Pedido, siguientePaso } from './pedido';

/**
 * Los pedidos del panel y todo lo que se puede hacer con ellos. Lista, detalle, Transferencias, menú
 * y Dashboard leen de aquí: al cambiar un pedido, se actualizan todos.
 *
 * BACKEND: es el archivo principal para conectar. Hoy los pedidos son de ejemplo y los cambios viven
 * en memoria: se pierden al recargar. Cada método dice qué ruta debe llamar; son propuestas, están
 * explicadas en el README, en «Conectar los pedidos con el backend».
 */
@Injectable({ providedIn: 'root' })
export class PedidosService {
  private readonly auth = inject(AuthService);
  // BACKEND: empieza vacía y se llena con GET /api/v1/panel/pedidos
  private readonly lista = signal(PEDIDOS);

  /** Solo lectura: las pantallas no cambian la lista, usan los métodos de abajo */
  readonly pedidos = this.lista.asReadonly();
  /** La cola de Transferencias, que también cuentan el menú y el Dashboard */
  readonly porVerificar = computed(() =>
    this.lista().filter((pedido) => pedido.estadoPago === 'EN_REVISION'),
  );
  // BACKEND: GET /api/v1/panel/repartidores, con su id: dos pueden llamarse igual
  readonly repartidores = REPARTIDORES;

  /**
   * Pasa el pedido al estado que sigue y lo anota en su historial.
   *
   * BACKEND: PATCH /pedidos/{numero}/estado. Al confirmar una transferencia es otra ruta,
   * POST /pedidos/{numero}/transferencia/aprobar, porque también aprueba el pago. El nombre de quien
   * hizo el cambio y la hora los pone el backend, no el navegador.
   */
  avanzar(pedido: Pedido): void {
    const paso = siguientePaso(pedido);
    if (!paso) return;
    const { estado } = paso;
    const usuario = this.auth.usuario();
    const quien = `${usuario?.nombres} ${usuario?.apellidos}`;
    const verificada = estado === 'CONFIRMADO' && pedido.metodoPago === 'TRANSFERENCIA';
    let detalle = quien;
    if (verificada) detalle += ' · Comprobante verificado';
    if (estado === 'EN_CAMINO') detalle += ` · Repartidor: ${pedido.domicilio?.repartidor}`;

    this.guardar({
      ...pedido,
      estado,
      // Al entregar ya está cobrado todo
      estadoPago: verificada || estado === 'ENTREGADO' ? 'APROBADO' : pedido.estadoPago,
      historial: [...pedido.historial, { estado, hora: 'Ahora', detalle }],
    });
  }

  /**
   * El pedido sigue pendiente: el cliente puede enviar otro comprobante.
   *
   * BACKEND: POST /pedidos/{numero}/transferencia/rechazar con el motivo.
   */
  rechazarTransferencia(pedido: Pedido, motivoRechazo: string): void {
    this.guardar({ ...pedido, estadoPago: 'RECHAZADO', motivoRechazo });
  }

  /** BACKEND: PATCH /pedidos/{numero}/repartidor con el id, no con el nombre */
  asignarRepartidor(pedido: Pedido, repartidor: string): void {
    if (!pedido.domicilio) return;
    this.guardar({ ...pedido, domicilio: { ...pedido.domicilio, repartidor } });
  }

  // Cambia ese pedido en la lista por su versión nueva. BACKEND: guardar aquí el que responda cada ruta
  private guardar(pedido: Pedido): void {
    this.lista.update((lista) =>
      lista.map((otro) => (otro.numero === pedido.numero ? pedido : otro)),
    );
  }
}
