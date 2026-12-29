import { dia, haceDias } from '../../shared/fecha';
import { MetodoPago } from '../../shared/pedidos/pedido';

/** De un día a otro, los dos incluidos: «2026-10-01» */
export interface Fechas {
  desde: string;
  hasta: string;
}

/**
 * Las ventas de unas fechas.
 * BACKEND: es el contrato de GET /api/v1/panel/reportes?desde=…&hasta=…&sucursal=…
 */
export interface Reporte {
  /** Un elemento por cada día, también los que no tuvieron ventas */
  dias: { fecha: string; total: number; pedidos: number }[];
  /** Lo que costó lo vendido; con esto se calcula la ganancia */
  costo: number;
  /** Los que más vendieron, primero el que más */
  productos: { nombre: string; cantidad: number; unidad: string; total: number }[];
  /** Cuántos pedidos se pagaron con cada método */
  metodos: Record<MetodoPago, number>;
  /** Cuántos se llevaron y cuántos se retiraron */
  entregas: { domicilio: number; retiro: number };
}

/** Lo que se elige arriba: este mes, el mes pasado, los últimos 30 días o este año */
export type Periodo = 'mes' | 'pasado' | 'dias30' | 'anio';

/** Las fechas de cada opción, y las de antes con las que se compara */
export function fechasDe(periodo: Periodo): Fechas & { antes: Fechas } {
  const [anio, mes, hoy] = haceDias(0).split('-').map(Number);
  // mes empieza en 1; el día 0 es el último del mes anterior
  const fecha = (a: number, m: number, d: number) => dia(new Date(a, m - 1, d));
  // El 31 no existe en todos los meses: se queda en el último que haya
  const hastaHoy = (a: number, m: number) =>
    fecha(a, m, Math.min(hoy, new Date(a, m, 0).getDate()));

  switch (periodo) {
    case 'mes':
      return {
        desde: fecha(anio, mes, 1),
        hasta: haceDias(0),
        antes: { desde: fecha(anio, mes - 1, 1), hasta: hastaHoy(anio, mes - 1) },
      };
    case 'pasado':
      return {
        desde: fecha(anio, mes - 1, 1),
        hasta: fecha(anio, mes, 0),
        antes: { desde: fecha(anio, mes - 2, 1), hasta: fecha(anio, mes - 1, 0) },
      };
    case 'dias30':
      return {
        desde: haceDias(29),
        hasta: haceDias(0),
        antes: { desde: haceDias(59), hasta: haceDias(30) },
      };
    case 'anio':
      return {
        desde: fecha(anio, 1, 1),
        hasta: haceDias(0),
        antes: { desde: fecha(anio - 1, 1, 1), hasta: hastaHoy(anio - 1, mes) },
      };
  }
}

/** Los números de las tarjetas. Sin pedidos, el ticket y el margen son 0 */
export function totales({ dias, costo }: Reporte) {
  const ventas = dias.reduce((suma, { total }) => suma + total, 0);
  const pedidos = dias.reduce((suma, uno) => suma + uno.pedidos, 0);
  return {
    ventas,
    pedidos,
    ganancia: ventas - costo,
    // En %, con un decimal
    margen: ventas ? Math.round(((ventas - costo) / ventas) * 1000) / 10 : 0,
    ticket: pedidos ? ventas / pedidos : 0,
  };
}

/** Qué representa cada punto del gráfico */
export type Grupo = 'dia' | 'semana' | 'mes';

/** Junta los días para el gráfico. La semana empieza el lunes; fecha es su primer día con datos */
export function agrupar(dias: Reporte['dias'], grupo: Grupo): { fecha: string; total: number }[] {
  const grupos = new Map<string, { fecha: string; total: number }>();
  for (const { fecha, total } of dias) {
    const clave = { dia: fecha, semana: lunesDe(fecha), mes: fecha.slice(0, 7) }[grupo];
    const anterior = grupos.get(clave);
    grupos.set(clave, {
      fecha: anterior?.fecha ?? fecha,
      total: (anterior?.total ?? 0) + total,
    });
  }
  return [...grupos.values()];
}

function lunesDe(fecha: string): string {
  const lunes = new Date(`${fecha}T00:00`);
  // getDay: 0 es domingo
  lunes.setDate(lunes.getDate() - ((lunes.getDay() + 6) % 7));
  return dia(lunes);
}

/** El tope del gráfico, para que sus 4 partes sean números redondos: 487 → 600 (de 150 en 150) */
export function tope(totales: number[]): number {
  const parte = Math.max(40, ...totales) / 4;
  const base = 10 ** Math.floor(Math.log10(parte));
  return [1, 1.5, 2, 2.5, 3, 4, 5, 10].find((paso) => paso * base >= parte)! * base * 4;
}
