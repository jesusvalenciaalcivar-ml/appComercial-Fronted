/** «18,5», con coma como en el diseño */
export const decimal = new Intl.NumberFormat('es').format;

/** «2,50» y «2.50» → 2.5; NaN si no es un número positivo o tiene decimales de más */
export function numero(texto: string, decimales = 2): number {
  const valido = new RegExp(`^\\d{1,9}([.,]\\d{1,${decimales}})?$`).test(texto.trim());
  return valido ? Number(texto.trim().replace(',', '.')) : NaN;
}
