import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Icono } from '../../shared/icono/icono';
import { Pedido } from '../../shared/pedidos/pedido';
import { PedidosService } from '../../shared/pedidos/pedidos.service';

/**
 * Los pagos por transferencia que esperan revisión. Aprobar confirma el pedido; rechazar pide un
 * motivo y lo deja pendiente. Es el único lugar donde se aprueban, para que siempre se vea el
 * comprobante antes.
 */
@Component({
  selector: 'app-transferencias',
  imports: [CurrencyPipe, Icono, RouterLink],
  templateUrl: './transferencias.html',
  styleUrls: ['../../shared/pagina.css', './transferencias.css'],
})
export class Transferencias {
  private readonly servicio = inject(PedidosService);
  protected readonly pendientes = this.servicio.porVerificar;

  // El botón «Revisar transferencia» de un pedido llega con ?pedido=1063
  private readonly elegido = signal(
    Number(inject(ActivatedRoute).snapshot.queryParamMap.get('pedido')),
  );
  // Al terminar una se muestra el resultado y no la siguiente: con un doble clic en «Aprobar»
  // se aprobaría también la que ocupa su lugar
  protected readonly resultado = signal<{ numero: number; texto: string } | null>(null);
  protected readonly pedido = computed(() => {
    if (this.resultado()) return undefined;
    const pendientes = this.pendientes();
    return pendientes.find((pedido) => pedido.numero === this.elegido()) ?? pendientes.at(0);
  });

  // Otro pedido con el mismo número de comprobante: puede ser la misma foto usada dos veces.
  // BACKEND: aquí solo se busca entre los pedidos cargados; debe buscarlo el backend entre todos
  protected readonly repetido = computed(() => {
    const pedido = this.pedido();
    const numero = pedido?.comprobante?.numero;
    return this.servicio
      .pedidos()
      .find((otro) => numero && otro !== pedido && otro.comprobante?.numero === numero);
  });

  // Se vacían al pasar a otra transferencia
  protected readonly motivo = linkedSignal({ source: this.pedido, computation: () => '' });
  protected readonly faltaMotivo = linkedSignal({ source: this.pedido, computation: () => false });

  protected elegir(pedido: Pedido): void {
    this.elegido.set(pedido.numero);
    this.resultado.set(null);
  }

  // BACKEND: mostrar el resultado cuando la ruta responda, y apagar el botón mientras tanto
  protected aprobar(pedido: Pedido): void {
    this.servicio.avanzar(pedido);
    this.resultado.set({
      numero: pedido.numero,
      texto: `Pago aprobado. El pedido #${pedido.numero} quedó confirmado.`,
    });
  }

  protected rechazar(pedido: Pedido, campo: HTMLTextAreaElement): void {
    const motivo = this.motivo().trim();
    if (!motivo) {
      this.faltaMotivo.set(true);
      campo.focus();
      return;
    }
    this.servicio.rechazarTransferencia(pedido, motivo);
    this.resultado.set({
      numero: pedido.numero,
      texto: `Transferencia rechazada. El pedido #${pedido.numero} sigue pendiente.`,
    });
  }
}
