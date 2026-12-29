import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Icono } from '../../shared/icono/icono';
import { normalizar } from '../../shared/lista/normalizar';
import { Categoria, Marca } from '../../shared/productos/producto';
import { ProductosService } from '../../shared/productos/productos.service';

/** Lo que está abierto en la ventana; sin original es uno nuevo */
type Edicion = { tipo: 'categoria'; original?: Categoria } | { tipo: 'marca'; original?: Marca };

/** Las categorías, que se ordenan arrastrando, y las marcas. Se agregan y editan en una ventana */
@Component({
  selector: 'app-categorias',
  imports: [Icono, NgTemplateOutlet, ReactiveFormsModule],
  templateUrl: './categorias.html',
  styleUrls: ['../../shared/pagina.css', '../../shared/formulario.css', './categorias.css'],
})
export class Categorias {
  protected readonly servicio = inject(ProductosService);
  private readonly injector = inject(Injector);

  // Lo último que se hizo, para decirlo arriba
  protected readonly aviso = signal('');

  // BACKEND: los cuenta entre los productos cargados. Con un catálogo grande, que el número llegue
  // con cada categoría y cada marca
  protected readonly grupos = computed(() =>
    this.servicio.arbol().map(({ categoria, hijas }) => {
      const conCuenta = hijas.map((hija) => ({
        categoria: hija,
        productos: this.contar('categoriaId', hija.id),
      }));
      return {
        categoria,
        hijas: conCuenta,
        // Los suyos más los de las que tiene dentro
        productos: conCuenta.reduce(
          (total, { productos }) => total + productos,
          this.contar('categoriaId', categoria.id),
        ),
      };
    }),
  );
  protected readonly marcas = computed(() =>
    this.servicio.marcas().map((marca) => ({ marca, productos: this.contar('marcaId', marca.id) })),
  );

  private contar(campo: 'categoriaId' | 'marcaId', id: string): number {
    return this.servicio.productos().filter((producto) => producto[campo] === id).length;
  }

  // ---------- Mostrar u ocultar las de adentro ----------

  protected readonly plegadas = signal<ReadonlySet<string>>(new Set());

  protected plegar(id: string): void {
    const plegadas = new Set(this.plegadas());
    if (!plegadas.delete(id)) plegadas.add(id);
    this.plegadas.set(plegadas);
  }

  // ---------- Arrastrar para ordenar ----------
  // Quien no puede arrastrar cambia el orden con «Posición en la app», en la ventana del lápiz

  private arrastrada: Categoria | null = null;
  protected readonly destino = signal<string | null>(null);

  protected tomar(evento: DragEvent, categoria: Categoria): void {
    // Una subcategoría está dentro de su principal: sin esto se arrastraría la principal
    evento.stopPropagation();
    evento.dataTransfer?.setData('text/plain', categoria.nombre);
    this.arrastrada = categoria;
  }

  // Solo se ordena entre hermanas; para pasarla a otra categoría está la ventana
  protected pasarSobre(evento: DragEvent, categoria: Categoria): void {
    if (this.arrastrada?.padreId !== categoria.padreId) return;
    evento.preventDefault();
    evento.stopPropagation();
    this.destino.set(categoria.id);
  }

  protected soltarEn(evento: DragEvent, categoria: Categoria, posicion: number): void {
    if (this.arrastrada?.padreId !== categoria.padreId) return;
    evento.preventDefault();
    evento.stopPropagation();
    this.servicio.guardarCategoria(this.arrastrada, posicion);
  }

  protected terminarArrastre(): void {
    this.arrastrada = null;
    this.destino.set(null);
  }

  // ---------- Ventana para agregar o editar ----------

  private readonly ventana = viewChild.required<ElementRef<HTMLDialogElement>>('ventana');
  // No se borra al cerrar: el navegador avisa del cierre un poco tarde y vaciaría la siguiente
  protected readonly edicion = signal<Edicion | null>(null);
  protected readonly intentado = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    nombre: '',
    padreId: '',
    posicion: 0,
  });

  /** El grupo de la principal que se está editando, con sus subcategorías y su cuenta */
  protected readonly grupoEditado = computed(() =>
    this.grupos().find(({ categoria }) => categoria.id === this.edicion()?.original?.id),
  );

  protected abrir(edicion: Edicion): void {
    const categoria = edicion.tipo === 'categoria' ? edicion.original : undefined;
    this.form.setValue({
      nombre: edicion.original?.nombre ?? '',
      padreId: categoria?.padreId ?? '',
      posicion: categoria ? this.hermanas(categoria.padreId).indexOf(categoria) : 0,
    });
    this.intentado.set(false);
    this.aviso.set('');
    this.edicion.set(edicion);
    // Cuando ya tiene el contenido: así el cursor entra directo en el nombre
    afterNextRender(() => this.ventana().nativeElement.showModal(), { injector: this.injector });
  }

  protected cerrar(): void {
    this.ventana().nativeElement.close();
  }

  protected hermanas(padreId: string | null): Categoria[] {
    return this.servicio.categorias().filter((categoria) => categoria.padreId === padreId);
  }

  /** Qué está mal en el nombre; vacío si sirve */
  protected problema(): string {
    const edicion = this.edicion();
    const nombre = normalizar(this.form.value.nombre ?? '');
    if (!nombre) return 'Escribe el nombre.';
    const otras =
      edicion?.tipo === 'marca'
        ? this.servicio.marcas()
        : this.hermanas(this.form.value.padreId || null);
    return otras.some(
      (otra) => otra.id !== edicion?.original?.id && normalizar(otra.nombre) === nombre,
    )
      ? 'Ese nombre ya existe.'
      : '';
  }

  /** Por qué no se puede eliminar lo que está abierto; vacío si se puede */
  protected impedimento({ tipo, original }: Edicion): string {
    if (!original) return '';
    const productos =
      this.grupoEditado()?.productos ??
      this.contar(tipo === 'marca' ? 'marcaId' : 'categoriaId', original.id);
    if (productos) {
      const cuantos = productos === 1 ? '1 producto' : `${productos} productos`;
      return `Tiene ${cuantos}: no se puede eliminar, solo desactivar.`;
    }
    return this.grupoEditado()?.hijas.length
      ? 'Para eliminarla, primero elimina o mueve sus subcategorías.'
      : '';
  }

  protected guardar(edicion: Edicion): void {
    if (this.problema()) {
      this.intentado.set(true);
      this.ventana().nativeElement.querySelector('input')?.focus();
      return;
    }
    const { padreId, posicion, ...datos } = this.form.getRawValue();
    const nombre = datos.nombre.trim();
    const id = edicion.original?.id ?? crypto.randomUUID();
    if (edicion.tipo === 'marca') {
      this.servicio.guardarMarca({ activa: true, ...edicion.original, id, nombre });
    } else {
      const mismoLugar = edicion.original?.padreId === (padreId || null);
      this.servicio.guardarCategoria(
        { activa: true, ...edicion.original, id, nombre, padreId: padreId || null },
        mismoLugar ? posicion : undefined,
      );
    }
    this.aviso.set(`«${nombre}» se guardó.`);
    this.cerrar();
  }

  protected eliminar({ tipo, original }: Edicion): void {
    if (!original || !confirm(`¿Eliminar «${original.nombre}»? No se puede deshacer.`)) return;
    if (tipo === 'marca') this.servicio.eliminarMarca(original.id);
    else this.servicio.eliminarCategoria(original.id);
    this.aviso.set(`«${original.nombre}» se eliminó.`);
    this.cerrar();
  }
}
