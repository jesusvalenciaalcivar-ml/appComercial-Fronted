import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { EtiquetaEstado } from '../../shared/estado-pedido/estado-pedido';
import { Icono } from '../../shared/icono/icono';
import { PedidosService } from '../../shared/pedidos/pedidos.service';
import { ProductosService } from '../../shared/productos/productos.service';
import {
  ALERTAS,
  EN_CURSO,
  RESUMEN,
  SUCURSAL,
  TOTALES_SEMANA,
  ULTIMOS_PEDIDOS,
  VENTAS_SEMANA,
} from './datos-ejemplo';

/**
 * La página de inicio. BACKEND: todo sale de datos-ejemplo.ts menos «Comprobantes por verificar» y
 * «Productos con stock bajo», que ya cuentan lo mismo que Transferencias y Stock.
 */
@Component({
  selector: 'app-dashboard',
  imports: [CurrencyPipe, EtiquetaEstado, Icono, RouterLink],
  templateUrl: './dashboard.html',
  styleUrls: [
    '../../shared/pagina.css',
    '../../shared/resumen.css',
    '../../shared/rango.css',
    './dashboard.css',
  ],
})
export class Dashboard {
  private readonly auth = inject(AuthService);

  protected readonly nombre = computed(() => this.auth.usuario()?.nombres.trim().split(' ')[0]);
  protected readonly saludo = saludo(new Date().getHours());
  protected readonly fecha = new Intl.DateTimeFormat('es', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
    .format(new Date())
    .replace(',', '');

  protected readonly sucursal = SUCURSAL;
  protected readonly resumen = RESUMEN;
  protected readonly porVerificar = inject(PedidosService).porVerificar;
  protected readonly minutosMasAntiguo = computed(() =>
    Math.max(0, ...this.porVerificar().map((pedido) => pedido.comprobante?.haceMinutos ?? 0)),
  );
  protected readonly porReponer = inject(ProductosService).porReponer;
  protected readonly sinStock = computed(
    () => this.porReponer().filter(({ presentacion }) => !presentacion.stock).length,
  );
  protected readonly ventas = VENTAS_SEMANA;
  protected readonly totales = TOTALES_SEMANA;
  protected readonly enCurso = EN_CURSO;
  protected readonly pedidos = ULTIMOS_PEDIDOS;
  protected readonly alertas = ALERTAS;

  // El eje llega a la centena siguiente al día más alto (mínimo $100, así nunca se divide por 0)
  protected readonly tope = escala(this.ventas.map((venta) => venta.total));
  protected readonly marcas = [5, 4, 3, 2, 1, 0].map((paso) => (this.tope * paso) / 5);
}

/** Según la hora del computador, de 0 a 23 */
export function saludo(hora: number): string {
  if (hora < 12) return 'Buenos días';
  return hora < 19 ? 'Buenas tardes' : 'Buenas noches';
}

/** El tope del gráfico: 487 → 500 */
export function escala(totales: number[]): number {
  return Math.ceil(Math.max(100, ...totales) / 100) * 100;
}
