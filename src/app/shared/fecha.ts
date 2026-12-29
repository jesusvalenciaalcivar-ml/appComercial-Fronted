/** «2026-12-30», según este computador. El formato sueco lo escribe justo así */
export const dia = new Intl.DateTimeFormat('sv').format;

const HORA = new Intl.DateTimeFormat('es', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const DIA_Y_MES = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short' });
const FECHA = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric' });

/** El día de hoy, o de hace tantos días: «2026-12-29» */
export function haceDias(dias: number): string {
  return dia(new Date().setDate(new Date().getDate() - dias));
}

/** «Hoy», «Ayer» o «15 oct», con el año si es otro. Recibe solo el día: «2026-10-15» */
export function cualDia(fecha: string): string {
  if (fecha === haceDias(0)) return 'Hoy';
  if (fecha === haceDias(1)) return 'Ayer';
  const esteAnio = fecha.slice(0, 4) === haceDias(0).slice(0, 4);
  return (esteAnio ? DIA_Y_MES : FECHA).format(new Date(`${fecha}T00:00`));
}

/** Este momento, como lo escriben los campos de fecha y hora: «2026-12-29T09:12» */
export function ahora(): string {
  return `${haceDias(0)}T${new Date().toTimeString().slice(0, 5)}`;
}

/** «Hoy 09:12», «Ayer 19:40», «3 dic 2026», o una raya si no hay fecha */
export function cuando(iso: string | null): string {
  if (!iso) return '—';
  const fecha = new Date(iso);
  if (dia(fecha) === haceDias(0)) return `Hoy ${HORA.format(fecha)}`;
  return dia(fecha) === haceDias(1) ? `Ayer ${HORA.format(fecha)}` : FECHA.format(fecha);
}
