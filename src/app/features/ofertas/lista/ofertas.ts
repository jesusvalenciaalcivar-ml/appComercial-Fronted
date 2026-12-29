import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Icono } from '../../../shared/icono/icono';
import { EstadoOferta, Oferta, estadoDe } from '../../../shared/ofertas/oferta';
import { OfertasService } from '../../../shared/ofertas/ofertas.service';

const PESTANAS: { texto: string; estado: EstadoOferta | null }[] = [
  { texto: 'Todas', estado: null },
  { texto: 'Activas', estado: 'ACTIVA' },
  { texto: 'Programadas', estado: 'PROGRAMADA' },
  { texto: 'Finalizadas', estado: 'FINALIZADA' },
];

/** Las ofertas en tarjetas. Al apagar una, sus productos pierden la etiqueta «Oferta» */
@Component({
  selector: 'app-ofertas',
  imports: [CurrencyPipe, Icono, RouterLink],
  templateUrl: './ofertas.html',
  styleUrls: ['../../../shared/pagina.css', '../../../shared/pestanas.css', './ofertas.css'],
})
export class Ofertas {
  protected readonly servicio = inject(OfertasService);

  // Lo manda el formulario al guardar. Con info no vuelve a salir al recargar la página
  protected readonly aviso = inject(Router).currentNavigation()?.extras.info;

  /** null son todas */
  protected readonly estado = signal<EstadoOferta | null>(null);

  private readonly conEstado = computed(() =>
    this.servicio.ofertas().map((oferta) => ({ oferta, estado: estadoDe(oferta) })),
  );
  protected readonly pestanas = computed(() =>
    PESTANAS.map((pestana) => ({
      ...pestana,
      cantidad: this.conEstado().filter(
        ({ estado }) => !pestana.estado || estado === pestana.estado,
      ).length,
    })),
  );
  protected readonly visibles = computed(() =>
    this.conEstado().filter(({ estado }) => !this.estado() || estado === this.estado()),
  );

  protected readonly periodo = periodo;
  protected readonly TEXTOS: Record<EstadoOferta, string> = {
    ACTIVA: 'Activa',
    PROGRAMADA: 'Programada',
    FINALIZADA: 'Finalizada',
    APAGADA: 'Apagada',
  };
}

// «13/10 – 19/10/2026»; el primer año solo sale si es otro
function periodo({ desde, hasta }: Oferta): string {
  const [inicio, fin] = [desde, hasta].map((fecha) => fecha.slice(0, 10).split('-').reverse());
  const mismoAnio = inicio[2] === fin[2];
  return `${inicio.slice(0, mismoAnio ? 2 : 3).join('/')} – ${fin.join('/')}`;
}
