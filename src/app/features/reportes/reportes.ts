import { CurrencyPipe } from '@angular/common';
import { Component, computed, signal } from '@angular/core';
import { Icono } from '../../shared/icono/icono';
import { decimal } from '../../shared/numero';
import { METODOS } from '../../shared/pedidos/pedido';
import { reporte } from './datos-ejemplo';
import { Fechas, Grupo, Periodo, agrupar, fechasDe, tope, totales } from './reporte';

const PERIODOS: { valor: Periodo; texto: string }[] = [
  { valor: 'mes', texto: 'Este mes' },
  { valor: 'pasado', texto: 'Mes pasado' },
  { valor: 'dias30', texto: 'Últimos 30 días' },
  { valor: 'anio', texto: 'Este año' },
];

const GRUPOS: { valor: Grupo; texto: string }[] = [
  { valor: 'dia', texto: 'Día' },
  { valor: 'semana', texto: 'Semana' },
  { valor: 'mes', texto: 'Mes' },
];

/** Cuánto se vendió, de qué y cómo se pagó, comparado con las fechas de antes */
@Component({
  selector: 'app-reportes',
  imports: [CurrencyPipe, Icono],
  templateUrl: './reportes.html',
  styleUrls: [
    '../../shared/pagina.css',
    '../../shared/resumen.css',
    '../../shared/lista/lista.css',
    '../../shared/rango.css',
    './reportes.css',
  ],
})
export class Reportes {
  protected readonly periodos = PERIODOS.map(({ valor, texto }) => ({
    valor,
    texto: `${texto}: ${entre(fechasDe(valor), true)}`,
  }));
  protected readonly periodo = signal<Periodo>('mes');
  private readonly fechas = computed(() => fechasDe(this.periodo()));

  // BACKEND: pedir los dos reportes al cambiar las fechas o la sucursal, y avisar mientras cargan
  private readonly datos = computed(() => reporte(this.fechas()));
  protected readonly actual = computed(() => totales(this.datos()));
  private readonly antes = computed(() => totales(reporte(this.fechas().antes)));

  /** «Octubre 2026 · del 1 al 19», o «1 ene – 19 oct 2026» si son varios meses */
  protected readonly subtitulo = computed(() => {
    const { desde, hasta } = this.fechas();
    if (desde.slice(0, 7) !== hasta.slice(0, 7)) return entre({ desde, hasta }, true);
    const mes = new Intl.DateTimeFormat('es', { month: 'long' }).format(local(desde));
    return `${mes} ${desde.slice(0, 4)} · del ${local(desde).getDate()} al ${local(hasta).getDate()}`;
  });
  /** «1–19 sept»; con el año si no es el mismo */
  protected readonly comparadoCon = computed(() => {
    const { desde, antes } = this.fechas();
    return entre(antes, antes.desde.slice(0, 4) !== desde.slice(0, 4));
  });

  /** Cuánto cambió cada número; null si antes no hubo ventas y no hay con qué comparar */
  protected readonly cambio = computed(() => {
    const [actual, antes] = [this.actual(), this.antes()];
    if (!antes.ventas) return null;
    return {
      ventas: Math.round((actual.ventas / antes.ventas - 1) * 100),
      pedidos: actual.pedidos - antes.pedidos,
      ticket: Math.round((actual.ticket - antes.ticket) * 100) / 100,
    };
  });

  // ---------- Gráfico ----------

  protected readonly grupos = GRUPOS;
  protected readonly grupo = signal<Grupo>('dia');

  private readonly serie = computed(() => agrupar(this.datos().dias, this.grupo()));
  private readonly tope = computed(() => tope(this.serie().map(({ total }) => total)));
  protected readonly marcas = computed(() =>
    [4, 3, 2, 1, 0].map((parte) => (this.tope() * parte) / 4),
  );

  protected readonly puntos = computed(() => {
    const serie = this.serie();
    // Como mucho 5 fechas abajo, para que no se encimen
    const salto = Math.ceil(serie.length / 4);
    const etiqueta = new Intl.DateTimeFormat(
      'es',
      this.grupo() === 'mes' ? { month: 'short' } : { day: 'numeric', month: 'short' },
    );
    return serie.map(({ fecha, total }, indice) => ({
      fecha,
      total,
      alto: (total / this.tope()) * 100,
      texto: (this.grupo() === 'semana' ? 'Semana del ' : '') + etiqueta.format(local(fecha)),
      abajo: indice % salto ? '' : etiqueta.format(local(fecha)),
      // Si la línea viene bajando, arriba del punto taparía el pico. Muy abajo taparía las fechas
      debajo: serie[indice - 1]?.total > total && total > this.tope() / 4,
      // Cerca de una orilla, el cartel se abre hacia adentro para no salirse
      orilla:
        indice < serie.length / 6 ? 'izquierda' : indice >= (serie.length * 5) / 6 ? 'derecha' : '',
    }));
  });
  /** La línea, en un cuadro de 100 × 100. Cada punto va al centro de su columna */
  protected readonly linea = computed(() => {
    const puntos = this.puntos();
    return puntos
      .map(({ alto }, indice) => `${((indice + 0.5) / puntos.length) * 100},${100 - alto}`)
      .join(' ');
  });
  protected readonly orillas = computed(() => {
    const media = 50 / this.puntos().length;
    return [media, 100 - media];
  });

  // ---------- Tablas y barras ----------

  protected readonly todos = signal(false);
  protected readonly productos = computed(() =>
    this.datos().productos.slice(0, this.todos() ? undefined : 5),
  );

  protected readonly metodos = computed(() => {
    const { EFECTIVO, TRANSFERENCIA, TARJETA } = this.datos().metodos;
    return partes([
      { texto: METODOS.EFECTIVO.texto, pedidos: EFECTIVO, color: 'verde' },
      { texto: METODOS.TRANSFERENCIA.texto, pedidos: TRANSFERENCIA, color: 'azul' },
      { texto: METODOS.TARJETA.texto, pedidos: TARJETA, color: 'rojo' },
    ]);
  });
  protected readonly entregas = computed(() => {
    const { domicilio, retiro } = this.datos().entregas;
    return partes([
      { texto: 'Domicilio', pedidos: domicilio, color: 'azul' },
      { texto: 'Retiro en local', pedidos: retiro, color: 'amarillo' },
    ]);
  });

  protected readonly decimal = decimal;
}

/** Agrega a cada barra su parte del total, en % */
function partes<T extends { pedidos: number }>(barras: T[]) {
  const total = barras.reduce((suma, { pedidos }) => suma + pedidos, 0);
  return barras.map((barra) => ({
    ...barra,
    parte: total ? Math.round((barra.pedidos / total) * 100) : 0,
  }));
}

/** «1–19 oct» o «1 ene – 19 oct», con el año si se pide */
function entre({ desde, hasta }: Fechas, conAnio: boolean): string {
  return new Intl.DateTimeFormat('es', {
    day: 'numeric',
    month: 'short',
    year: conAnio ? 'numeric' : undefined,
  }).formatRange(local(desde), local(hasta));
}

/** Sin la hora, «2026-10-01» se leería como la noche del 30 de septiembre en Ecuador */
function local(fecha: string): Date {
  return new Date(`${fecha}T00:00`);
}
