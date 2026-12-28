import { Component, computed, input } from '@angular/core';

// Los mismos 7 de la base de datos (estado_pedido); si allá cambia uno, cambia aquí
export type EstadoPedido =
  'PENDIENTE' | 'CONFIRMADO' | 'EN_PREPARACION' | 'LISTO' | 'EN_CAMINO' | 'ENTREGADO' | 'CANCELADO';

/** Cómo se escribe cada estado en pantalla */
export const ESTADOS: Record<EstadoPedido, string> = {
  PENDIENTE: 'Pendiente',
  CONFIRMADO: 'Confirmado',
  EN_PREPARACION: 'En preparación',
  LISTO: 'Listo',
  EN_CAMINO: 'En camino',
  ENTREGADO: 'Entregado',
  CANCELADO: 'Cancelado',
};

/**
 * La etiqueta de color del estado: la usan el dashboard, la lista y el detalle.
 * Uso: <app-estado-pedido [estado]="pedido.estado" />
 */
@Component({
  selector: 'app-estado-pedido',
  template: `{{ texto() }}`,
  host: { '[attr.data-estado]': 'estado()' },
  styles: `
    :host {
      display: inline-block;
      padding: 0.2rem 0.6rem;
      border-radius: 999px;
      font-size: 0.75rem;
      font-weight: 600;
      white-space: nowrap;
    }

    :host([data-estado='PENDIENTE']) {
      background: #fef3c7;
      color: #92400e;
    }

    :host([data-estado='CONFIRMADO']) {
      background: #e0edfd;
      color: #1d4ed8;
    }

    :host([data-estado='EN_PREPARACION']) {
      background: #f1e8fd;
      color: #6b21a8;
    }

    :host([data-estado='EN_CAMINO']) {
      background: #dcf3f6;
      color: #0e7490;
    }

    :host([data-estado='LISTO']) {
      background: #dcf5ee;
      color: #047857;
    }

    :host([data-estado='ENTREGADO']) {
      background: #dcfce7;
      color: #166534;
    }

    :host([data-estado='CANCELADO']) {
      background: #fee2e2;
      color: #b91c1c;
    }
  `,
})
export class EtiquetaEstado {
  readonly estado = input.required<EstadoPedido>();
  protected readonly texto = computed(() => ESTADOS[this.estado()]);
}
