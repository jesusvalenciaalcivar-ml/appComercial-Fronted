import { UpperCasePipe } from '@angular/common';
import {
  Component,
  ElementRef,
  Injector,
  Signal,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Campo } from '../../shared/campo/campo';
import { Icono } from '../../shared/icono/icono';
import { normalizar } from '../../shared/lista/normalizar';
import { ProductosService } from '../../shared/productos/productos.service';
import { Cuenta, Opcion } from './ajustes';
import { ConfiguracionService } from './configuracion.service';

interface Grupo {
  lista: 'pago' | 'entrega';
  titulo: string;
  opciones: Signal<Opcion[]>;
  /** Lo que se dice al intentar apagar la última */
  ultima: string;
}

const CAMPOS_CUENTA = ['banco', 'numero', 'titular', 'identificacion'] as const;
const CAMPOS_UNIDAD = ['codigo', 'nombre'] as const;

/** Lo que vale para todo el negocio: pagos, entregas, cuentas bancarias y unidades de medida */
@Component({
  selector: 'app-configuracion',
  imports: [Campo, Icono, ReactiveFormsModule, UpperCasePipe],
  templateUrl: './configuracion.html',
  styleUrls: ['../../shared/pagina.css', '../../shared/formulario.css', './configuracion.css'],
})
export class Configuracion {
  protected readonly servicio = inject(ConfiguracionService);
  protected readonly catalogo = inject(ProductosService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly injector = inject(Injector);

  // Lo último que se hizo, o por qué no se pudo
  protected readonly aviso = signal<{ texto: string; hecho: boolean } | null>(null);

  // ---------- Pagos y entregas ----------

  protected readonly grupos: Grupo[] = [
    {
      lista: 'pago',
      titulo: 'Métodos de pago',
      opciones: this.servicio.metodosDePago,
      ultima: 'Debe quedar al menos un método de pago: sin ninguno, nadie podría comprar.',
    },
    {
      lista: 'entrega',
      titulo: 'Tipos de entrega',
      opciones: this.servicio.tiposDeEntrega,
      ultima: 'Debe quedar al menos un tipo de entrega: sin ninguno, nadie podría comprar.',
    },
  ];

  protected activar(grupo: Grupo, { codigo }: Opcion, casilla: HTMLInputElement): void {
    const quedaOtra = grupo.opciones().some((otra) => otra.activa && otra.codigo !== codigo);
    if (!casilla.checked && !quedaOtra) {
      casilla.checked = true;
      this.aviso.set({ texto: grupo.ultima, hecho: false });
      return;
    }
    this.aviso.set(null);
    this.servicio.activar(grupo.lista, codigo, casilla.checked);
  }

  /** Se puede pagar por transferencia, pero el cliente no vería a dónde */
  protected readonly sinCuenta = computed(
    () =>
      this.servicio
        .metodosDePago()
        .some(({ codigo, activa }) => activa && codigo === 'TRANSFERENCIA') &&
      !this.servicio.cuentas().some(({ visible }) => visible),
  );

  // ---------- Ventana: una cuenta o una unidad ----------

  private readonly ventana = viewChild.required<ElementRef<HTMLDialogElement>>('ventana');
  // No se borra al cerrar: el navegador avisa del cierre un poco tarde y vaciaría la siguiente
  protected readonly edicion = signal<
    { tipo: 'cuenta'; original?: Cuenta } | { tipo: 'unidad' } | null
  >(null);
  protected readonly intentado = signal(false);
  protected readonly formCuenta = this.fb.group({
    banco: '',
    tipo: this.fb.control<Cuenta['tipo']>('Ahorros'),
    numero: '',
    titular: '',
    identificacion: '',
  });
  protected readonly formUnidad = this.fb.group({ codigo: '', nombre: '', decimales: false });

  protected abrirCuenta(original?: Cuenta): void {
    this.formCuenta.reset(original);
    this.edicion.set({ tipo: 'cuenta', original });
    this.mostrar();
  }

  protected abrirUnidad(): void {
    this.formUnidad.reset();
    this.edicion.set({ tipo: 'unidad' });
    this.mostrar();
  }

  private mostrar(): void {
    this.intentado.set(false);
    this.aviso.set(null);
    // Cuando ya tiene el contenido: así el cursor entra directo en el primer campo
    afterNextRender(() => this.ventana().nativeElement.showModal(), { injector: this.injector });
  }

  protected cerrar(): void {
    this.ventana().nativeElement.close();
  }

  // Lleva al primer campo con error, cuando ya esté marcado en pantalla
  private marcarErrores(): void {
    this.intentado.set(true);
    afterNextRender(
      () =>
        this.ventana().nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      { injector: this.injector },
    );
  }

  private terminar(texto: string): void {
    this.aviso.set({ texto, hecho: true });
    this.cerrar();
  }

  // ---------- Cuentas ----------

  /** Qué está mal en un campo de la cuenta; vacío si sirve */
  protected problemaCuenta(campo: (typeof CAMPOS_CUENTA)[number], original?: Cuenta): string {
    const datos = this.formCuenta.getRawValue();
    const texto = datos[campo].trim();
    switch (campo) {
      case 'banco':
        return texto ? '' : 'Escribe el banco.';
      case 'numero':
        if (!/^\d{6,20}$/.test(texto)) return 'Solo números, entre 6 y 20.';
        return this.servicio
          .cuentas()
          .some(
            ({ id, banco, numero }) =>
              id !== original?.id &&
              numero === texto &&
              normalizar(banco) === normalizar(datos.banco),
          )
          ? 'Esa cuenta ya está en la lista.'
          : '';
      case 'titular':
        return texto ? '' : 'Escribe a nombre de quién está.';
      case 'identificacion':
        return /^(\d{10}|\d{13})$/.test(texto) ? '' : 'La cédula tiene 10 números y el RUC, 13.';
    }
  }

  protected guardarCuenta(original?: Cuenta): void {
    if (CAMPOS_CUENTA.some((campo) => this.problemaCuenta(campo, original))) {
      this.marcarErrores();
      return;
    }
    const datos = this.formCuenta.getRawValue();
    const banco = datos.banco.trim();
    this.servicio.guardarCuenta({
      visible: true,
      ...original,
      id: original?.id ?? crypto.randomUUID(),
      banco,
      tipo: datos.tipo,
      numero: datos.numero.trim(),
      titular: datos.titular.trim(),
      identificacion: datos.identificacion.trim(),
    });
    this.terminar(`La cuenta de ${banco} se guardó.`);
  }

  // ---------- Unidades ----------

  /** Qué está mal en un campo de la unidad; vacío si sirve */
  protected problemaUnidad(campo: (typeof CAMPOS_UNIDAD)[number]): string {
    const texto = normalizar(this.formUnidad.getRawValue()[campo]);
    if (campo === 'codigo' && !/^[a-z0-9]{1,10}$/.test(texto)) {
      return 'Hasta 10 letras o números, como KG.';
    }
    if (!texto) return 'Escribe el nombre.';
    const repetida = this.catalogo
      .unidades()
      .some(({ corta, nombre }) => normalizar(campo === 'codigo' ? corta : nombre) === texto);
    return repetida ? 'Ya existe una unidad así.' : '';
  }

  protected guardarUnidad(): void {
    if (CAMPOS_UNIDAD.some((campo) => this.problemaUnidad(campo))) {
      this.marcarErrores();
      return;
    }
    const { codigo, nombre, decimales } = this.formUnidad.getRawValue();
    this.catalogo.agregarUnidad({
      id: crypto.randomUUID(),
      corta: normalizar(codigo),
      nombre: nombre.trim(),
      decimales,
    });
    this.terminar(`«${nombre.trim()}» se agregó. Ya se puede elegir en los productos.`);
  }
}
