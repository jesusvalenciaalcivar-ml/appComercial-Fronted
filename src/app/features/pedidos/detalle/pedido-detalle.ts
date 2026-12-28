import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ESTADOS, EstadoPedido, EtiquetaEstado } from '../../../shared/estado-pedido/estado-pedido';
import { Icono, NombreIcono } from '../../../shared/icono/icono';
import { ESTADOS_PAGO, METODOS, siguientePaso } from '../../../shared/pedidos/pedido';
import { PedidosService } from '../../../shared/pedidos/pedidos.service';

/** Un pedido completo: productos, cliente, entrega, pago, historial y el botón para avanzarlo */
@Component({
  selector: 'app-pedido-detalle',
  imports: [CurrencyPipe, EtiquetaEstado, Icono, RouterLink],
  templateUrl: './pedido-detalle.html',
  styleUrls: ['../../../shared/pagina.css', './pedido-detalle.css'],
})
export class PedidoDetalle {
  protected readonly servicio = inject(PedidosService);
  private readonly ruta = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });

  protected readonly numero = computed(() => this.ruta().get('numero'));
  // undefined si alguien escribe en la dirección un número que no existe
  protected readonly pedido = computed(() =>
    this.servicio.pedidos().find((pedido) => String(pedido.numero) === this.numero()),
  );

  // El botón verde; null si el pedido ya terminó
  protected readonly paso = computed(() => {
    const pedido = this.pedido();
    return pedido ? siguientePaso(pedido) : null;
  });
  // No puede salir sin alguien que lo lleve
  protected readonly faltaRepartidor = computed(
    () => this.paso()?.estado === 'EN_CAMINO' && !this.pedido()?.domicilio?.repartidor,
  );

  protected readonly estados = ESTADOS;
  protected readonly estadosPago = ESTADOS_PAGO;
  protected readonly metodos = METODOS;
  // «1,5 lb» y «1,8 km», con coma como en el diseño
  protected readonly decimal = new Intl.NumberFormat('es').format;

  // El último paso del historial lleva el icono de lo que está pasando ahora
  protected iconoActual(estado: EstadoPedido): NombreIcono {
    switch (estado) {
      case 'EN_CAMINO':
        return 'camion';
      case 'LISTO':
        return 'productos';
      case 'ENTREGADO':
        return 'listo';
      case 'CANCELADO':
        return 'cerrar';
      default:
        return 'pedidos';
    }
  }
}
