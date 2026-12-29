import { haceDias } from '../../shared/fecha';
import { Fechas, Reporte } from './reporte';

// BACKEND: todo este archivo es inventado, nada sale de la base de datos. Al conectar, que solo lo
// importen los .spec.ts

// [ventas, pedidos] de los 19 días del diseño; el último es hoy. Suman $6,332.80 y 417
const DIAS = [
  [264.5, 18],
  [239.8, 16],
  [309.6, 21],
  [297.4, 20],
  [354.3, 23],
  [400.7, 26],
  [329.9, 22],
  [281.5, 19],
  [261.2, 17],
  [317.6, 21],
  [343.9, 23],
  [370.2, 25],
  [305.2, 20],
  [288.4, 20],
  [412.1, 27],
  [356.9, 23],
  [299.5, 21],
  [487.3, 32],
  [412.8, 23],
];

// [nombre, cantidad, unidad, ventas] de esos mismos 19 días
const PRODUCTOS: [string, number, string, number][] = [
  ['Queso fresco', 312, 'lb', 742.4],
  ['Leche entera', 486, 'und', 510.3],
  ['Arroz blanco 5 lb', 121, 'und', 453.75],
  ['Huevos cubeta 30 u', 88, 'und', 396],
  ['Aceite vegetal 1 L', 104, 'und', 281.2],
  ['Yogur de mora 1 L', 118, 'und', 243.1],
  ['Azúcar blanca 2 kg', 102, 'und', 214.2],
  ['Atún en agua 180 g', 109, 'und', 201.65],
  ['Mantequilla 250 g', 78, 'und', 183.3],
  ['Pan de molde 500 g', 92, 'und', 174.8],
];

const centavos = (monto: number) => Math.round(monto * 100) / 100;
const mesesDe = (fecha: string) => Number(fecha.slice(0, 4)) * 12 + Number(fecha.slice(5, 7));

/** Repite los 19 días hacia atrás; cada mes anterior vendió un poco menos */
export function reporte({ desde, hasta }: Fechas): Reporte {
  const dias: Reporte['dias'] = [];
  for (let hace = 0; haceDias(hace) >= desde; hace++) {
    const fecha = haceDias(hace);
    if (fecha > hasta) continue;
    const [total, pedidos] = DIAS[18 - (hace % 19)];
    const meses = mesesDe(haceDias(0)) - mesesDe(fecha);
    dias.unshift({
      fecha,
      total: centavos(total * 0.92 ** meses),
      pedidos: Math.round(pedidos * 0.9 ** meses),
    });
  }
  const ventas = dias.reduce((suma, { total }) => suma + total, 0);
  const pedidos = dias.reduce((suma, uno) => suma + uno.pedidos, 0);
  const veces = ventas / 6332.8;
  return {
    dias,
    costo: centavos(ventas * 0.735),
    productos: PRODUCTOS.map(([nombre, cantidad, unidad, total]) => ({
      nombre,
      cantidad: Math.round(cantidad * veces),
      unidad,
      total: centavos(total * veces),
    })),
    metodos: {
      EFECTIVO: Math.round(pedidos * 0.46),
      TRANSFERENCIA: Math.round(pedidos * 0.31),
      TARJETA: pedidos - Math.round(pedidos * 0.46) - Math.round(pedidos * 0.31),
    },
    entregas: {
      domicilio: Math.round(pedidos * 0.64),
      retiro: pedidos - Math.round(pedidos * 0.64),
    },
  };
}
