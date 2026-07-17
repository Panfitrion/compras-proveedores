// Compras: registrar lo que realmente se compró y verlo por mes.
//
// La captura está armada como un mostrador, no como un formulario: eliges el
// proveedor, ves sus productos con su precio y tocas los que te llevaste. Cada
// toque agrega un renglón al ticket con la cantidad ya enfocada, así que la
// secuencia real es tocar, teclear la cantidad, Enter, y seguir.
//
// El renglón se edita en su propio sitio dentro del ticket. No hay un formulario
// aparte que llene una tabla: la tabla es el formulario.

import { repo } from '../../data/repository.js';
import {
  comprasPorMes,
  formatearFecha,
  mesActual,
  mesVecino,
  nombreDeMes,
  totalDeCompra,
} from '../../domain/purchases.js';
import {
  baseDe,
  formatearCantidad,
  formatearDinero,
  nombreDeUnidad,
  precioPorBase,
} from '../../domain/units.js';
import { botonEliminar, crearTabla } from '../components/table.js';
import { crearSelector } from '../components/picker.js';
import { imprimirMes } from '../components/reporte.js';
import { notificar, notificarError } from '../components/toast.js';
import { el, estadoVacio, vaciar } from '../dom.js';

// Borrador en memoria: es material de trabajo hasta que se guarda, no un
// registro.
let borrador = nuevoBorrador();

function nuevoBorrador() {
  return { fecha: '', proveedorId: '', notas: '', renglones: [] };
}

export async function vistaCompras(contenedor, { alCambiar, accion, mes }) {
  const [proveedores, productos, ofertas, compras] = await Promise.all([
    repo.listarProveedores(),
    repo.listarProductos(),
    repo.listarOfertas(),
    repo.listarCompras(),
  ]);

  const productoPorId = new Map(productos.map((p) => [p.id, p]));
  const proveedorPorId = new Map(proveedores.map((p) => [p.id, p]));

  // Un renglón cuyo producto se borró dejaría el borrador imposible de guardar.
  borrador.renglones = borrador.renglones.filter((r) => productoPorId.has(r.productoId));
  if (borrador.proveedorId && !proveedorPorId.has(borrador.proveedorId)) borrador.proveedorId = '';
  if (!borrador.fecha) borrador.fecha = fechaPorDefecto(mes);

  if (proveedores.length === 0 || productos.length === 0) {
    contenedor.append(
      el('section.tarjeta', {}, [
        estadoVacio(
          'Faltan datos para registrar compras.',
          'Necesitas al menos un proveedor y un producto en el catálogo.',
        ),
      ]),
    );
    return;
  }

  const zonaProductos = el('div');
  const ticket = el('div.ticket');
  const historial = el('div');
  // Las acciones de la compra viven en la barra de control de arriba.
  const zonaAcciones = el('div.acciones-fila');
  accion?.(zonaAcciones);

  /**
   * Lo que ese proveedor cobra por UNA unidad de compra de ese producto, o null
   * si no le tiene precio.
   */
  function unitarioDe(productoId) {
    const suyas = ofertas.filter(
      (o) => o.proveedorId === borrador.proveedorId && o.productoId === productoId,
    );
    return suyas.length ? Math.min(...suyas.map((o) => o.precio)) : null;
  }

  /** Solo los productos que ese proveedor vende: es a lo único que le puedes comprar. */
  function productosDelProveedor() {
    if (!borrador.proveedorId) return [];
    const suyos = new Set(
      ofertas.filter((o) => o.proveedorId === borrador.proveedorId).map((o) => o.productoId),
    );
    return productos.filter((p) => suyos.has(p.id));
  }

  // --- Fecha -------------------------------------------------------------

  const campoFecha = el('input.campo-fecha', {
    type: 'date',
    'aria-label': 'Fecha de la compra',
    valor: borrador.fecha,
    onChange: (evento) => {
      borrador.fecha = evento.target.value;
    },
  });

  // --- Proveedor ---------------------------------------------------------

  const selectorProveedor = crearSelector({
    seleccionado: borrador.proveedorId,
    buscar: 'Buscar proveedor…',
    items: proveedores.map((p) => ({
      id: p.id,
      titulo: p.nombre,
      detalle: detalleDeProveedor(p, ofertas),
    })),
    alElegir: (id) => {
      // Cambiar de proveedor con renglones dentro dejaría un ticket con
      // productos y precios de otro. El ticket es de un proveedor.
      if (borrador.proveedorId !== id && borrador.renglones.length) {
        borrador.renglones = [];
        notificar('Se vació el ticket', {
          tipo: 'info',
          detalle: 'Los precios eran del otro proveedor y una compra es de uno solo.',
        });
      }
      borrador.proveedorId = id;
      pintarProductos();
      pintarTicket();
      selectorProducto?.enfocarBusqueda();
    },
  });

  // --- Productos del proveedor -------------------------------------------

  let selectorProducto = null;

  function pintarProductos() {
    vaciar(zonaProductos);

    if (!borrador.proveedorId) {
      zonaProductos.append(
        el('p.ayuda.ayuda-suelta', { texto: 'Elige un proveedor y aquí aparecerán sus productos.' }),
      );
      return;
    }

    const suyos = productosDelProveedor();
    if (suyos.length === 0) {
      zonaProductos.append(
        estadoVacio(
          `${proveedorPorId.get(borrador.proveedorId).nombre} no tiene precios registrados.`,
          'Agrégalos en Catálogo y vuelve aquí.',
        ),
      );
      return;
    }

    selectorProducto = crearSelector({
      seleccionado: null,
      buscar: 'Buscar producto…',
      items: suyos.map((p) => {
        const unitario = unitarioDe(p.id);
        return {
          id: p.id,
          titulo: p.nombre,
          // El precio en la ficha evita tener que ir a Precios a recordarlo, y
          // va en la unidad con la que se cuenta: "$250.00 / saco".
          detalle: `${formatearDinero(unitario)} / ${p.cuenta}`,
        };
      }),
      alElegir: agregarRenglon,
    });

    zonaProductos.append(
      el('p.ayuda.ayuda-suelta', { texto: 'Toca lo que te vendieron y escribe cuánto.' }),
      selectorProducto.elemento,
    );
  }

  /**
   * Tocar un producto agrega su renglón y enfoca la cantidad. Si ya estaba en el
   * ticket no se duplica: se enfoca el que ya está, porque dos renglones del
   * mismo producto en un ticket son casi siempre un doble clic, no una
   * intención.
   */
  function agregarRenglon(productoId) {
    const existente = borrador.renglones.find((r) => r.productoId === productoId);
    if (existente) {
      pintarTicket();
      enfocarCantidad(productoId);
      return;
    }

    const producto = productoPorId.get(productoId);
    borrador.renglones.push({
      productoId,
      cantidad: null,
      // La unidad se congela aquí: es la palabra con la que se contaba este
      // producto el día de la compra.
      unidad: producto.cuenta,
      precio: null,
      // El precio se recalcula solo mientras el usuario no lo toque; en cuanto
      // lo edita a mano, manda lo que él escribió.
      precioTocado: false,
    });
    pintarTicket();
    enfocarCantidad(productoId);
  }

  function enfocarCantidad(productoId) {
    const campo = ticket.querySelector(`[data-cantidad="${productoId}"]`);
    campo?.focus();
    campo?.select();
  }

  // --- Ticket ------------------------------------------------------------

  function pintarTicket() {
    vaciar(ticket);

    if (borrador.renglones.length === 0) {
      ticket.append(
        estadoVacio(
          'El ticket está vacío.',
          borrador.proveedorId
            ? 'Toca arriba los productos que te vendieron.'
            : 'Empieza eligiendo el proveedor.',
        ),
      );
      return;
    }

    // Guardar y Descartar viven en la barra de control, no aquí: la hoja son
    // los datos, la barra son las acciones. Así el botón está siempre a la
    // vista aunque el ticket crezca y haya que desplazarse.
    ticket.append(
      el('div.ticket-renglones', {}, borrador.renglones.map(renglonEditable)),
      el('div.total', {}, [
        el('span', { texto: 'Total del ticket' }),
        el('strong', { texto: formatearDinero(totalDelBorrador()) }),
      ]),
    );
    pintarAcciones();
  }

  /** La acción principal solo existe cuando hay algo que guardar. */
  function pintarAcciones() {
    vaciar(zonaAcciones);
    if (borrador.renglones.length === 0) return;

    zonaAcciones.append(
      el('button.boton-icono', {
        type: 'button',
        texto: 'Descartar',
        onClick: () => {
          borrador.renglones = [];
          pintarTicket();
        },
      }),
      el('button.boton-principal', {
        type: 'button',
        texto: 'Guardar compra',
        onClick: guardar,
      }),
    );
  }

  function renglonEditable(renglon) {
    const producto = productoPorId.get(renglon.productoId);
    const unitario = unitarioDe(renglon.productoId);

    const campoCantidad = el('input.campo-numero', {
      type: 'number',
      step: 'any',
      min: '0',
      placeholder: '0',
      valor: renglon.cantidad ?? '',
      dataset: { cantidad: renglon.productoId },
      'aria-label': `Cuántos ${nombreDeUnidad(renglon.unidad, 2)} de ${producto.nombre}`,
      onInput: (evento) => {
        renglon.cantidad = evento.target.value === '' ? null : Number(evento.target.value);
        if (!renglon.precioTocado && unitario !== null && renglon.cantidad !== null) {
          renglon.precio = Number((unitario * renglon.cantidad).toFixed(2));
          campoPrecio.value = renglon.precio;
        }
        actualizarTotales();
      },
    });

    const campoPrecio = el('input.campo-numero', {
      type: 'number',
      step: '0.01',
      min: '0',
      placeholder: '0.00',
      valor: renglon.precio ?? '',
      dataset: { precio: renglon.productoId },
      'aria-label': `Precio pagado por ${producto.nombre}`,
      onInput: (evento) => {
        renglon.precio = evento.target.value === '' ? null : Number(evento.target.value);
        // A partir de aquí el catálogo deja de mandar en este renglón.
        renglon.precioTocado = true;
        actualizarTotales();
      },
    });

    // Enter no envía nada: devuelve el foco al buscador para seguir agregando.
    // Es lo que hace que capturar sea una sola secuencia sin tocar el ratón.
    for (const campo of [campoCantidad, campoPrecio]) {
      campo.addEventListener('keydown', (evento) => {
        if (evento.key !== 'Enter') return;
        evento.preventDefault();
        selectorProducto?.enfocarBusqueda();
      });
    }

    // La unidad se pluraliza con lo que hay escrito, no con lo que había al
    // dibujar: teclear 3 debe decir "sacos", no "saco".
    const etiquetaUnidad = el('span.unidad', {
      texto: nombreDeUnidad(renglon.unidad, renglon.cantidad ?? 1),
    });
    campoCantidad.addEventListener('input', () => {
      etiquetaUnidad.textContent = nombreDeUnidad(renglon.unidad, renglon.cantidad ?? 1);
    });

    return el('div.renglon', {}, [
      el('div.renglon-producto', {}, [
        el('strong', { texto: producto.nombre }),
        unitario !== null
          ? el('small.tenue', {
              texto: `${formatearDinero(unitario)} / ${renglon.unidad} en catálogo`,
            })
          : null,
      ]),
      el('div.renglon-campo', {}, [campoCantidad, etiquetaUnidad]),
      el('div.renglon-campo', {}, [el('span.moneda', { texto: '$' }), campoPrecio]),
      botonEliminar(() => {
        borrador.renglones = borrador.renglones.filter((r) => r !== renglon);
        pintarTicket();
      }, 'Quitar'),
    ]);
  }

  /**
   * Solo repinta el total. Volver a dibujar los renglones en cada tecla mataría
   * el foco y el cursor a media captura.
   */
  function actualizarTotales() {
    const nodo = ticket.querySelector('.total strong');
    if (nodo) nodo.textContent = formatearDinero(totalDelBorrador());
  }

  function totalDelBorrador() {
    return borrador.renglones.reduce((suma, r) => suma + (r.precio ?? 0), 0);
  }

  // --- Guardar -----------------------------------------------------------

  async function guardar() {
    const incompletos = borrador.renglones.filter(
      (r) => !(r.cantidad > 0) || r.precio === null || r.precio < 0,
    );
    if (incompletos.length) {
      const nombres = incompletos.map((r) => productoPorId.get(r.productoId).nombre).join(', ');
      notificar('Falta la cantidad o el precio', { tipo: 'error', detalle: nombres });
      enfocarCantidad(incompletos[0].productoId);
      return;
    }

    const total = formatearDinero(totalDelBorrador());
    const proveedor = proveedorPorId.get(borrador.proveedorId).nombre;

    try {
      await repo.agregarCompra({
        fecha: borrador.fecha,
        proveedorId: borrador.proveedorId,
        notas: campoNotas.value,
        renglones: borrador.renglones.map(({ productoId, cantidad, unidad, precio }) => ({
          productoId,
          cantidad,
          unidad,
          precio,
        })),
      });
      const fechaGuardada = borrador.fecha;
      borrador = nuevoBorrador();
      borrador.fecha = fechaPorDefecto(mes);
      notificar(`Compra registrada · ${total}`, { detalle: `${proveedor}, ${formatearFecha(fechaGuardada)}` });
      await pintarHistorial();
      alCambiar();
    } catch (error) {
      notificarError(error, 'No se pudo guardar la compra');
    }
  }

  const campoNotas = el('input.campo-notas', {
    type: 'text',
    placeholder: 'Notas: factura, folio…',
    'aria-label': 'Notas de la compra',
    valor: borrador.notas,
  });

  // --- Compras del mes ---------------------------------------------------

  async function pintarHistorial() {
    const actuales = await repo.listarCompras();
    const proveedoresActuales = await repo.listarProveedores();
    vaciar(historial);

    // Solo el mes elegido en la barra lateral: la app entera habla de un mes.
    const delMes = comprasPorMes(actuales, proveedoresActuales).find((m) => m.mes === mes);
    if (!delMes) {
      historial.append(
        estadoVacio(
          `Sin compras en ${nombreDeMes(mes)}.`,
          'Registra una arriba, o cambia de mes en la barra lateral.',
        ),
      );
      return;
    }

    historial.append(bloqueDeMes(delMes, productoPorId, pintarHistorial, alCambiar));
  }

  await pintarHistorial();
  pintarProductos();
  pintarTicket();

  contenedor.append(
    tarjetasResumen(compras, proveedores, mes),
    el('section.tarjeta', {}, [
      el('header.tarjeta-encabezado', {}, [
        el('h3', { texto: 'Registrar una compra' }),
        campoFecha,
      ]),
      el('h4.paso', { texto: '¿A quién le compraste?' }),
      selectorProveedor.elemento,
      el('h4.paso', { texto: '¿Qué te vendió?' }),
      zonaProductos,
      el('h4.paso', { texto: 'Ticket' }),
      ticket,
      campoNotas,
    ]),
    el('section.tarjeta', {}, [
      el('header.tarjeta-encabezado', {}, [el('h3', { texto: 'Compras del mes' })]),
      historial,
    ]),
  );
}

/**
 * Resumen del mes elegido en la barra lateral: cuánto se gastó, cuántas compras
 * y a qué proveedor se le compró más, comparado con el mes anterior.
 */
function tarjetasResumen(compras, proveedores, mes) {
  const meses = comprasPorMes(compras, proveedores);
  const actual = meses.find((m) => m.mes === mes);
  const anterior = meses.find((m) => m.mes === mesVecino(mes, -1));

  if (!actual) {
    return el('section.resumen', {}, [
      el('article.dato', {}, [
        el('span.dato-etiqueta', { texto: capitalizar(nombreDeMes(mes)) }),
        el('strong.dato-valor', { texto: formatearDinero(0) }),
        el('small.dato-pie', { texto: 'Sin compras este mes' }),
      ]),
    ]);
  }

  const principal = actual.porProveedor[0];
  const cambio = anterior ? actual.total - anterior.total : null;

  return el('section.resumen', {}, [
    el('article.dato', {}, [
      el('span.dato-etiqueta', { texto: capitalizar(actual.etiqueta) }),
      el('strong.dato-valor', { texto: formatearDinero(actual.total) }),
      el('small.dato-pie', {}, [
        // Comparar contra el mes anterior solo si existe: inventar un "+100%"
        // contra la nada no dice nada.
        cambio === null
          ? 'Sin mes anterior que comparar'
          : el(`span.tendencia${cambio > 0 ? '.es-sube' : '.es-baja'}`, {
              texto:
                cambio === 0
                  ? 'Igual que el mes pasado'
                  : `${cambio > 0 ? '▲' : '▼'} ${formatearDinero(Math.abs(cambio))} vs. ${anterior.etiqueta}`,
            }),
      ]),
    ]),
    el('article.dato', {}, [
      el('span.dato-etiqueta', { texto: 'Compras' }),
      el('strong.dato-valor', { texto: String(actual.compras.length) }),
      el('small.dato-pie', {
        texto: `Promedio ${formatearDinero(actual.total / actual.compras.length)}`,
      }),
    ]),
    el('article.dato', {}, [
      el('span.dato-etiqueta', { texto: 'Proveedor principal' }),
      el('strong.dato-valor.es-texto', { texto: principal.proveedor.nombre }),
      el('small.dato-pie', {
        texto: `${formatearDinero(principal.total)} · ${Math.round((principal.total / actual.total) * 100)}% del mes`,
      }),
    ]),
  ]);
}

/** La fecha con la que arranca una compra nueva: hoy si es el mes en curso, o el día 1 si es otro mes. */
function fechaPorDefecto(mes) {
  return mes === mesActual() ? hoy() : `${mes}-01`;
}

function detalleDeProveedor(proveedor, ofertas) {
  const cuantos = new Set(
    ofertas.filter((o) => o.proveedorId === proveedor.id).map((o) => o.productoId),
  ).size;
  if (cuantos === 0) return 'sin precios';
  return `${cuantos} ${cuantos === 1 ? 'producto' : 'productos'}`;
}

function bloqueDeMes(mes, productoPorId, repintar, alCambiar) {
  const desglose = el(
    'ul.desglose',
    {},
    mes.porProveedor.map((p) =>
      el('li', {}, [
        el('span', { texto: p.proveedor.nombre }),
        el('strong', { texto: formatearDinero(p.total) }),
      ]),
    ),
  );

  const tabla = crearTabla({
    filas: mes.compras,
    columnas: [
      { titulo: 'Fecha', valor: (c) => formatearFecha(c.fecha) },
      {
        titulo: 'Proveedor',
        valor: (c) => mes.porProveedor.find((p) => p.proveedor.id === c.proveedorId).proveedor.nombre,
      },
      {
        titulo: 'Productos',
        valor: (c) =>
          el(
            'div.alternativas',
            {},
            c.renglones.map((r) =>
              el('small', {
                texto: `${productoPorId.get(r.productoId)?.nombre ?? 'Producto eliminado'} · ${formatearCantidad(r.cantidad, r.unidad)} · ${formatearDinero(r.precio)}`,
              }),
            ),
          ),
      },
      { titulo: 'Notas', valor: (c) => c.notas || '—' },
      { titulo: 'Total', alinear: 'derecha', valor: (c) => formatearDinero(totalDeCompra(c)) },
    ],
    acciones: (c) =>
      botonEliminar(async () => {
        await repo.eliminarCompra(c.id);
        await repintar();
        alCambiar();
      }),
  });

  return el('section.mes', {}, [
    el('header.mes-encabezado', {}, [
      el('h3', { texto: capitalizar(mes.etiqueta) }),
      el('div.mes-acciones', {}, [
        el('button.boton-secundario', {
          type: 'button',
          texto: 'PDF del mes',
          onClick: () => imprimirMes(mes, productoPorId),
        }),
        el('strong.mes-total', { texto: formatearDinero(mes.total) }),
      ]),
    ]),
    desglose,
    tabla,
  ]);
}

/** Fecha de hoy en 'YYYY-MM-DD', con los getters locales para no saltar de día. */
export function hoy() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function capitalizar(texto) {
  return texto[0].toUpperCase() + texto.slice(1);
}
