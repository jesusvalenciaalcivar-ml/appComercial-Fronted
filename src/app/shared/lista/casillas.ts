import { Signal, computed, signal } from '@angular/core';

/** Las casillas de una tabla: una por fila y la de arriba, que marca las de la página */
export class Casillas<Id> {
  private readonly marcadas = signal<ReadonlySet<Id>>(new Set());

  /** visibles: lo que identifica a cada fila de la página, como el número del pedido */
  constructor(private readonly visibles: Signal<Id[]>) {}

  readonly todas = computed(
    () => this.visibles().length > 0 && this.visibles().every((id) => this.marcadas().has(id)),
  );

  tiene(id: Id): boolean {
    return this.marcadas().has(id);
  }

  marcar(ids: Id[], marcada: boolean): void {
    const marcadas = new Set(this.marcadas());
    for (const id of ids) {
      if (marcada) marcadas.add(id);
      else marcadas.delete(id);
    }
    this.marcadas.set(marcadas);
  }

  marcarTodas(marcada: boolean): void {
    this.marcar(this.visibles(), marcada);
  }
}
