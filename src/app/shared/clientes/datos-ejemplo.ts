import { haceDias } from '../fecha';
import { ClienteConCompras } from './cliente';

// BACKEND: todo este archivo es inventado, nada sale de la base de datos. Los usan Clientes y los
// pedidos de ejemplo. Al conectar, que solo lo importen los .spec.ts

let numero = 0;
// dias: hace cuántos fue su último pedido; null si no ha hecho ninguno
const cliente = (
  nombres: string,
  apellidos: string,
  correo: string,
  telefono: string,
  registrado: string,
  pedidos: number,
  total: number,
  dias: number | null,
  activo = true,
): ClienteConCompras => ({
  id: `c${++numero}`,
  nombres,
  apellidos,
  correo: `${correo}@example.com`,
  telefono,
  registrado,
  pedidos,
  total,
  ultimoPedido: dias === null ? null : haceDias(dias),
  activo,
});

// Los que dicen «hoy» tienen un pedido de hoy en la sección Pedidos. El de Ricardo se canceló
// prettier-ignore
export const CLIENTES: ClienteConCompras[] = [
  cliente('María José', 'López Vera', 'maria.lopez', '098 765 4321', '2026-03-12', 14, 236.4, 0),
  cliente('Jorge', 'Alcívar', 'jorge.alcivar', '099 112 3344', '2026-05-04', 9, 188.25, 0),
  cliente('Andrea', 'Cedeño', 'andrea.cedeno', '098 220 1187', '2026-03-02', 21, 412.9, 0),
  cliente('Pedro', 'Zambrano', 'pedro.zambrano', '096 554 7720', '2026-07-19', 3, 41.3, 0),
  cliente('Diana', 'Loor', 'diana.loor', '098 330 9921', '2026-04-08', 17, 301.15, 0),
  cliente('Ricardo', 'Bravo', 'ricardo.bravo', '099 870 1123', '2026-07-27', 2, 18.4, 1),
  cliente('Gabriela', 'Intriago', 'gabriela.intriago', '097 441 2208', '2026-05-21', 11, 159.75, 0),
  cliente('Mónica', 'Chávez', 'monica.chavez', '098 667 0045', '2026-04-15', 6, 92.1, 0),
  cliente('Karla', 'Vélez', 'karla.velez', '098 334 7120', '2026-04-22', 9, 137.55, 0),
  cliente('Luis', 'Mendoza', 'luis.mendoza', '097 845 1093', '2026-06-30', 3, 38.7, 0),
  cliente('Rosa', 'Macías', 'rosa.macias', '099 118 6350', '2026-01-17', 21, 356.2, 0),
  cliente('Teresa', 'Moreira', 'teresa.moreira', '099 554 3018', '2026-02-06', 17, 268.45, 0),
  cliente('Freddy', 'Párraga', 'freddy.parraga', '098 126 7749', '2026-06-11', 4, 87.3, 0),
  cliente('Silvia', 'Andrade', 'silvia.andrade', '096 210 3345', '2026-01-29', 8, 121.6, 75, false),
  cliente('Patricio', 'Vinces', 'patricio.vinces', '099 305 7781', haceDias(9), 1, 14.25, 5),
  cliente('Lucía', 'Quiroz', 'lucia.quiroz', '097 602 8814', haceDias(0), 0, 0, null),
];
