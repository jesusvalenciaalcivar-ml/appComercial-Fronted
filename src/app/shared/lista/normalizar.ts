/** Para buscar: "jose" encuentra a «José» y "0987654321" a «098 765 4321» */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f\s]/g, '')
    .toLowerCase();
}
