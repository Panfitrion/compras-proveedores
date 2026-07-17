// Conversión del formato viejo al actual.
//
// Se aplica AL LEER, no una vez al arrancar. Así cubre los dos casos con el
// mismo código: los datos que ya están guardados en este navegador, y un
// respaldo antiguo que alguien importe dentro de seis meses.
//
// EL FORMATO VIEJO
//   producto { familia: 'masa' }                     -> se medía en kg/gr
//   oferta   { cantidad: 25, unidad: 'kg', precio }  -> el precio era de la
//                                                       presentación entera
//
// EL ACTUAL
//   producto { cuenta: 'kg', equivale: null }        -> cómo se cuenta
//   oferta   { precio }                              -> el precio de UNA unidad
//                                                       de compra
//
// La regla que no se puede romper: la conversión NO puede perder dinero. Un
// saco de 25 kg a $480 pasa a "se cuenta por kg, a $19.20 el kg". El mismo
// dinero dicho de otra forma. El usuario decidirá luego si prefiere contarlo por
// saco, y ahí sí tendrá que teclear el precio del saco.

import { aCantidadBase } from '../domain/units.js';

/**
 * El proveedor perdió contacto y notas: estaban siempre vacíos. Se descartan al
 * leer en vez de arrastrarlos como lastre.
 */
export function migrarProveedor(proveedor) {
  if (proveedor.contacto === undefined && proveedor.notas === undefined) return proveedor;
  const { contacto, notas, ...resto } = proveedor;
  return resto;
}

/** La unidad base de cada familia del formato viejo. */
const BASE_DE_FAMILIA = { masa: 'kg', volumen: 'lt', pieza: 'pieza' };

export function migrarProducto(producto) {
  if (producto.cuenta !== undefined) return producto;

  // Sin familia reconocible no hay forma de saber cómo se medía. 'pieza' es la
  // única suposición que no inventa un peso: cuenta unidades sueltas.
  const { familia, ...resto } = producto;
  return { ...resto, cuenta: BASE_DE_FAMILIA[familia] ?? 'pieza', equivale: null };
}

export function migrarOferta(oferta) {
  if (oferta.cantidad === undefined && oferta.unidad === undefined) return oferta;

  const { cantidad, unidad, ...resto } = oferta;
  const base = aCantidadBase(cantidad, unidad);
  // Una presentación de cantidad cero no debería existir, pero si existiera,
  // dividir daría Infinity y eso se propagaría a todos los totales. Mejor
  // conservar el precio tal cual que envenenar el historial.
  return { ...resto, precio: base > 0 ? oferta.precio / base : oferta.precio };
}

/**
 * Los renglones de compra no cambian de forma: ya guardaban cantidad + unidad +
 * precio del renglón, y la unidad ya era la base. Se dejan intactos: son un
 * hecho contable y su unidad quedó congelada el día de la compra.
 */
export function migrarCompra(compra) {
  return compra;
}

const POR_COLECCION = {
  proveedores: migrarProveedor,
  productos: migrarProducto,
  ofertas: migrarOferta,
  compras: migrarCompra,
};

/** Migra una colección entera. */
export function migrar(coleccion, filas) {
  const fn = POR_COLECCION[coleccion];
  return fn ? filas.map(fn) : filas;
}
