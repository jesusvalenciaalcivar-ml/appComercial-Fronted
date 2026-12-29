import { Component, ElementRef, Injector, afterNextRender, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { Icono } from '../../../shared/icono/icono';
import { revisarImagen } from '../../../shared/imagen';
import { numero } from '../../../shared/numero';
import { Imagen, Presentacion } from '../../../shared/productos/producto';
import { ProductosService } from '../../../shared/productos/productos.service';

// Lo que debe medir cada foto, en píxeles. BACKEND: revisarlo también allá
const LADO_MINIMO = 800;

/** Agregar un producto (/productos/nuevo) o editar uno (/productos/{id}) */
@Component({
  selector: 'app-producto-formulario',
  imports: [Icono, ReactiveFormsModule, RouterLink],
  templateUrl: './producto-formulario.html',
  styleUrls: [
    '../../../shared/pagina.css',
    '../../../shared/formulario.css',
    './producto-formulario.css',
  ],
})
export class ProductoFormulario {
  protected readonly servicio = inject(ProductosService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly injector = inject(Injector);
  private readonly elemento: HTMLElement = inject(ElementRef).nativeElement;

  // null al agregar uno nuevo
  protected readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id');
  // undefined al agregar, o si alguien escribe en la dirección uno que no existe
  protected readonly producto = this.servicio.productos().find(({ id }) => id === this.id);
  // Se decide una sola vez: con un doble clic en «Guardar» no se agrega dos veces
  private readonly idAlGuardar = this.id ?? crypto.randomUUID();

  protected readonly form = this.fb.group({
    nombre: this.producto?.nombre ?? '',
    categoria: this.producto?.categoriaId ?? '',
    marca: this.producto?.marcaId ?? '',
    descripcion: this.producto?.descripcion ?? '',
    controlaCaducidad: this.producto?.controlaCaducidad ?? false,
    destacado: this.producto?.destacado ?? false,
    presentaciones: this.fb.array(
      (this.producto?.presentaciones ?? [undefined]).map((presentacion) => this.fila(presentacion)),
    ),
  });
  protected readonly presentaciones = this.form.controls.presentaciones;

  protected readonly imagenes = signal<Imagen[]>(this.producto?.imagenes ?? []);
  protected readonly errorImagen = signal('');

  // Los errores salen al intentar guardar, no mientras se llena por primera vez
  protected readonly intentado = signal(false);

  constructor() {
    this.servicio.aviso.set(null);
  }

  /** Lo pregunta la ruta antes de salir de esta página */
  puedeSalir(): boolean {
    // Sin sesión hay que dejar ir al login sin preguntar nada
    if (!this.form.dirty || !this.auth.autenticado()) return true;
    return confirm('¿Salir sin guardar? Se perderán los cambios de este producto.');
  }

  // ---------- Presentaciones ----------

  // Los números van como texto para aceptar «2,50» y «2.50» y mostrar siempre dos decimales
  private fila(presentacion?: Presentacion) {
    return this.fb.group({
      id: presentacion?.id ?? '',
      sku: presentacion?.sku ?? '',
      descripcion: presentacion?.descripcion ?? '',
      unidad: presentacion?.unidad.id ?? this.servicio.unidades()[0].id,
      contenido: String(presentacion?.contenido ?? 1),
      precio: presentacion?.precio.toFixed(2) ?? '',
      costo: presentacion?.costo?.toFixed(2) ?? '',
      activa: presentacion?.activa ?? true,
    });
  }

  protected agregar(): void {
    this.presentaciones.push(this.fila());
    this.form.markAsDirty();
  }

  protected quitar(indice: number): void {
    this.presentaciones.removeAt(indice);
    this.form.markAsDirty();
  }

  /** Cuánto queda del precio después del costo, en %; null si falta alguno de los dos */
  protected margen(indice: number): number | null {
    const { precio, costo } = this.presentaciones.at(indice).getRawValue();
    const ganancia = 1 - numero(costo) / numero(precio);
    return Number.isFinite(ganancia) ? Math.round(ganancia * 100) : null;
  }

  /** Lo primero que está mal en una fila, y en qué campo */
  protected problema(indice: number): { campo: string; texto: string } | null {
    const filas = this.presentaciones.getRawValue();
    const { sku, descripcion, contenido, precio, costo } = filas[indice];
    const mismoSku = (otra: { sku: string }) =>
      otra.sku.trim().toUpperCase() === sku.trim().toUpperCase();

    if (!sku.trim()) return { campo: 'sku', texto: 'Escribe el SKU, como QSO-LB.' };
    if (filas.slice(0, indice).some(mismoSku)) {
      return { campo: 'sku', texto: 'Ese SKU ya está en otra fila.' };
    }
    const otro = this.servicio
      .productos()
      .find(({ id, presentaciones }) => id !== this.id && presentaciones.some(mismoSku));
    if (otro) return { campo: 'sku', texto: `Ese SKU ya lo usa «${otro.nombre}».` };
    if (!descripcion.trim()) {
      return { campo: 'descripcion', texto: 'Escribe la descripción, como «Funda 1 L».' };
    }
    if (!(numero(contenido, 3) > 0)) {
      return { campo: 'contenido', texto: 'El contenido debe ser un número mayor que cero.' };
    }
    if (!(numero(precio) > 0)) {
      return { campo: 'precio', texto: 'El precio debe ser mayor que cero, como 2.50.' };
    }
    if (costo.trim() && Number.isNaN(numero(costo))) {
      return { campo: 'costo', texto: 'El costo debe ser un número, como 1.80, o quedar vacío.' };
    }
    return null;
  }

  // ---------- Imágenes ----------

  protected async subir(campo: HTMLInputElement): Promise<void> {
    this.errorImagen.set('');
    for (const archivo of Array.from(campo.files ?? [])) {
      const error = await revisarImagen(archivo, LADO_MINIMO, LADO_MINIMO);
      if (error) {
        this.errorImagen.set(`${archivo.name}: ${error}`);
        continue;
      }
      // BACKEND: la foto solo se ve en este navegador. Al guardar hay que enviar el archivo
      const url = URL.createObjectURL(archivo);
      this.imagenes.update((imagenes) => [...imagenes, { url }]);
      this.form.markAsDirty();
    }
    // Sin esto, elegir otra vez el mismo archivo no haría nada
    campo.value = '';
  }

  protected quitarImagen(imagen: Imagen): void {
    this.imagenes.update((imagenes) => imagenes.filter((otra) => otra !== imagen));
    this.form.markAsDirty();
  }

  // ---------- Guardar ----------

  protected guardar(): void {
    const datos = this.form.getRawValue();
    const nombre = datos.nombre.trim();
    const filasBien = datos.presentaciones.every((_, indice) => !this.problema(indice));

    if (!nombre || !datos.categoria || !filasBien) {
      this.intentado.set(true);
      // Lleva al primer campo con error, cuando ya esté marcado en pantalla
      afterNextRender(
        () => this.elemento.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
        { injector: this.injector },
      );
      return;
    }

    this.servicio.guardar({
      id: this.idAlGuardar,
      nombre,
      categoriaId: datos.categoria,
      marcaId: datos.marca || null,
      descripcion: datos.descripcion.trim(),
      controlaCaducidad: datos.controlaCaducidad,
      destacado: datos.destacado,
      activo: this.producto?.activo ?? true,
      imagenes: this.imagenes(),
      presentaciones: datos.presentaciones.map((fila) => {
        const anterior = this.producto?.presentaciones.find(({ id }) => id === fila.id);
        return {
          id: anterior?.id ?? crypto.randomUUID(),
          sku: fila.sku.trim(),
          descripcion: fila.descripcion.trim(),
          unidad: this.servicio.unidades().find(({ id }) => id === fila.unidad)!,
          contenido: numero(fila.contenido, 3),
          precio: numero(fila.precio),
          costo: fila.costo.trim() ? numero(fila.costo) : null,
          activa: fila.activa,
          // El stock no se toca: una presentación nueva empieza en cero
          stock: anterior?.stock ?? 0,
          minimo: anterior?.minimo ?? 0,
          ultimoMovimiento: anterior?.ultimoMovimiento ?? null,
        };
      }),
    });
    this.form.markAsPristine();
    void this.router.navigateByUrl('/productos');
  }
}
