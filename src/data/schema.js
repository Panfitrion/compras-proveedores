// Forma y validación de los registros. Vive del lado de los datos para que
// tanto la UI como cualquier repositorio futuro (una API) validen igual.

import { esAutomedible, MEDIBLES } from '../domain/units.js';
import { CATEGORIAS_INGRESOS, CATEGORIAS_SERVICIOS } from '../domain/finanzas.js';

export const COLECCIONES = [
  'proveedores',
  'productos',
  'ofertas',
  'compras',
  'ingresos',
  'servicios',
];

const ES_MES = /^\d{4}-\d{2}$/;

export function nuevoId() {
  return crypto.randomUUID();
}

function texto(valor) {
  return typeof valor === 'string' ? valor.trim() : '';
}

function numero(valor) {
  if (typeof valor === 'number') return valor;
  const limpio = texto(valor).replace(/,/g, '');
  if (limpio === '') return NaN;
  return Number(limpio);
}

/**
 * Cada validador devuelve { valido, errores, registro }. `errores` va indexado
 * por campo para que el formulario pueda señalar el input exacto en vez de
 * mostrar un mensaje suelto que no dice dónde corregir.
 */
/**
 * Un proveedor es solo un nombre.
 *
 * Llegó a tener contacto y notas; nadie los llenó nunca. Un campo que existe y
 * está siempre vacío no es una función pendiente: es una tabla que mantener,
 * validar y auditar a cambio de nada.
 */
export function validarProveedor(datos) {
  const errores = {};
  const nombre = texto(datos.nombre);
  if (!nombre) errores.nombre = 'El nombre es obligatorio';

  return {
    valido: Object.keys(errores).length === 0,
    errores,
    registro: { nombre },
  };
}

/**
 * Un producto declara CÓMO SE CUENTA, que es lo que se teclea al capturar una
 * compra: 'saco', 'kg', 'caja'. La equivalencia (un saco = 25 kg) es opcional y
 * solo sirve para poder dar además el precio por kilo.
 */
export function validarProducto(datos) {
  const errores = {};
  const nombre = texto(datos.nombre);
  const cuenta = texto(datos.cuenta).toLocaleLowerCase('es');

  if (!nombre) errores.nombre = 'El nombre es obligatorio';
  if (!cuenta) errores.cuenta = 'Escribe con qué lo cuentas: saco, kg, pieza…';
  else if (cuenta.length > 20) errores.cuenta = 'Usa una palabra corta';

  // La equivalencia solo sobra cuando la unidad ya ES una medida: decir "1 kg
  // equivale a 1 kg" es ruido. Para 'pieza' sí se admite, porque una pieza de
  // queso pesa 1.9 kg y eso es un dato real.
  let equivale = null;
  if (cuenta && !esAutomedible(cuenta)) {
    const cantidad = numero(datos.equivaleCantidad);
    const unidad = texto(datos.equivaleUnidad);

    // Ambos campos o ninguno: media equivalencia no dice nada.
    if (Number.isFinite(cantidad) && unidad) {
      if (cantidad <= 0) errores.equivaleCantidad = 'Debe ser mayor que cero';
      else if (!MEDIBLES.includes(unidad)) errores.equivaleUnidad = 'Elige kg, gr, lt o pieza';
      else equivale = { cantidad, unidad };
    } else if (Number.isFinite(cantidad) && !unidad) {
      errores.equivaleUnidad = 'Di en qué se mide';
    } else if (!Number.isFinite(cantidad) && unidad && texto(datos.equivaleCantidad)) {
      errores.equivaleCantidad = 'Escribe cuánto';
    }
  }

  // El segundo salto: "1 paquete = 24 PIEZAS, y cada pieza pesa 450 gr". Solo
  // tiene sentido cuando el primer salto acaba en piezas: si un saco ya equivale
  // a 25 kg, no hay nada más que encadenar.
  //
  // Es opcional: un paquete de 24 piezas de las que no se sabe el peso sigue
  // siendo un dato válido y útil.
  if (equivale?.unidad === 'pieza') {
    const cadaCantidad = numero(datos.cadaCantidad);
    const cadaUnidad = texto(datos.cadaUnidad);

    if (Number.isFinite(cadaCantidad) && cadaUnidad) {
      if (cadaCantidad <= 0) errores.cadaCantidad = 'Debe ser mayor que cero';
      else if (!MEDIBLES.includes(cadaUnidad) || cadaUnidad === 'pieza') {
        // Encadenar piezas dentro de piezas no acaba nunca y no significa nada.
        errores.cadaUnidad = 'Elige kg, gr o lt';
      } else {
        equivale = { ...equivale, cada: { cantidad: cadaCantidad, unidad: cadaUnidad } };
      }
    } else if (Number.isFinite(cadaCantidad) && !cadaUnidad) {
      errores.cadaUnidad = 'Di en qué se mide';
    } else if (!Number.isFinite(cadaCantidad) && cadaUnidad && texto(datos.cadaCantidad)) {
      errores.cadaCantidad = 'Escribe cuánto';
    }
  }

  return {
    valido: Object.keys(errores).length === 0,
    errores,
    registro: { nombre, cuenta, equivale },
  };
}

/**
 * Un renglón de compra: cuántas unidades de compra se llevaron y cuánto se pagó
 * en total por ellas.
 *
 * `unidad` se congela aquí: es la palabra con la que se contaba el producto EL
 * DÍA de la compra. Si mañana pasa de 'saco' a 'costal', el historial sigue
 * diciendo sacos, porque eso fue lo que ocurrió.
 */
export function validarRenglon(datos, producto) {
  const errores = {};
  const cantidad = numero(datos.cantidad);
  const precio = numero(datos.precio);
  const unidad = texto(datos.unidad);

  if (!texto(datos.productoId)) errores.productoId = 'Elige un producto';
  else if (!producto) errores.productoId = 'Ese producto ya no existe';

  if (!Number.isFinite(cantidad)) errores.cantidad = 'Escribe una cantidad';
  else if (cantidad <= 0) errores.cantidad = 'La cantidad debe ser mayor que cero';

  if (!Number.isFinite(precio)) errores.precio = 'Escribe cuánto pagaste';
  else if (precio < 0) errores.precio = 'El precio no puede ser negativo';

  if (!unidad) errores.unidad = 'Falta la unidad del renglón';

  return {
    valido: Object.keys(errores).length === 0,
    errores,
    registro: { productoId: texto(datos.productoId), cantidad, unidad, precio },
  };
}

/**
 * Una compra es un ticket: fecha, proveedor y al menos un renglón. Los
 * renglones ya vienen validados por `validarRenglon` al agregarse al borrador,
 * así que aquí solo se comprueba la cabecera y que la lista no esté vacía.
 */
export function validarCompra(datos) {
  const errores = {};
  const fecha = texto(datos.fecha);
  const renglones = Array.isArray(datos.renglones) ? datos.renglones : [];

  if (!fecha) errores.fecha = 'Elige la fecha de la compra';
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) errores.fecha = 'La fecha no es válida';

  if (!texto(datos.proveedorId)) errores.proveedorId = 'Elige un proveedor';
  if (renglones.length === 0) errores.renglones = 'Agrega al menos un producto a la compra';

  return {
    valido: Object.keys(errores).length === 0,
    errores,
    registro: {
      fecha,
      proveedorId: texto(datos.proveedorId),
      notas: texto(datos.notas),
      renglones,
    },
  };
}

/**
 * Una oferta es lo que un proveedor cobra por UNA unidad de compra: un saco,
 * un kilo. Ya no lleva presentación: la presentación es el producto.
 */
export function validarOferta(datos, producto) {
  const errores = {};
  const precio = numero(datos.precio);

  if (!texto(datos.proveedorId)) errores.proveedorId = 'Elige un proveedor';
  if (!texto(datos.productoId)) errores.productoId = 'Elige un producto';
  else if (!producto) errores.productoId = 'Ese producto ya no existe';

  if (!Number.isFinite(precio)) errores.precio = 'Escribe un precio';
  else if (precio < 0) errores.precio = 'El precio no puede ser negativo';

  return {
    valido: Object.keys(errores).length === 0,
    errores,
    registro: {
      proveedorId: texto(datos.proveedorId),
      productoId: texto(datos.productoId),
      precio,
    },
  };
}

/** Un vacío cuenta como 0; solo un negativo es error. */
function montoNoNegativo(valor, errores, campo) {
  const n = numero(valor);
  const monto = Number.isFinite(n) ? n : 0;
  if (monto < 0) errores[campo] = 'No puede ser negativo';
  return monto;
}

/**
 * Los ingresos del mes: un registro por mes con tres canales, todos dinero que
 * ya entró. La clave es el mes 'YYYY-MM'.
 */
export function validarIngreso(datos) {
  const errores = {};
  const mes = texto(datos.mes);
  if (!ES_MES.test(mes)) errores.mes = 'Falta el mes';

  const registro = { mes };
  for (const k of CATEGORIAS_INGRESOS) registro[k] = montoNoNegativo(datos[k], errores, k);

  return { valido: Object.keys(errores).length === 0, errores, registro };
}

/**
 * Los gastos de servicios del mes. Cinco fijos y la renta, que se paga parte en
 * efectivo y el resto en tarjeta: se guarda el total y el efectivo, y la tarjeta
 * se calcula (no se guarda un dato que se puede derivar y quedaría desfasado).
 */
export function validarServicios(datos) {
  const errores = {};
  const mes = texto(datos.mes);
  if (!ES_MES.test(mes)) errores.mes = 'Falta el mes';

  const registro = { mes };
  for (const k of CATEGORIAS_SERVICIOS) registro[k] = montoNoNegativo(datos[k], errores, k);

  // Renta ausente -> 0; presente (incluido 0) -> se respeta. El valor con el que
  // arranca un mes nuevo lo decide la vista (hereda el del mes anterior), no el
  // esquema: así no hay ninguna renta concreta escrita en el código.
  const totalCrudo = numero(datos.renta?.total);
  const total = Number.isFinite(totalCrudo) ? totalCrudo : 0;
  const efectivo = montoNoNegativo(datos.renta?.efectivo, errores, 'rentaEfectivo');
  if (total < 0) errores.rentaTotal = 'No puede ser negativo';
  else if (efectivo > total) errores.rentaEfectivo = 'El efectivo no puede ser mayor que la renta';

  registro.renta = { total, efectivo };
  return { valido: Object.keys(errores).length === 0, errores, registro };
}
