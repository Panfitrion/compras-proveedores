// La interfaz de datos: el único punto por el que la UI llega a la información.
//
// Nada en src/ui/ toca localStorage. Toda la app habla con este módulo, que
// delega en la implementación configurada al arrancar. El día que exista un
// servidor, se escribe un apiRepo.js con estos mismos métodos, se cambia la
// línea de `configurarRepositorio(...)` en app.js y la UI no se entera.
//
// Por eso todos los métodos son asíncronos aunque hoy localStorage sea
// instantáneo: una API no lo será, y si la UI ya espera promesas, ese cambio no
// obliga a reescribirla.

/**
 * Contrato que debe cumplir cualquier implementación:
 *
 *   listarProveedores()        -> Promise<Proveedor[]>
 *   agregarProveedor(datos)    -> Promise<Proveedor>
 *   asegurarProveedor(nombre)  -> Promise<Proveedor>   (lo busca, o lo crea)
 *   eliminarProveedor(id)      -> Promise<void>
 *   listarProductos()          -> Promise<Producto[]>
 *   agregarProducto(datos)     -> Promise<Producto>
 *   actualizarProducto(id, d)  -> Promise<Producto>
 *   eliminarProducto(id)       -> Promise<void>
 *   listarOfertas()            -> Promise<Oferta[]>
 *   agregarOferta(datos)       -> Promise<Oferta>
 *   actualizarOferta(id, d)    -> Promise<Oferta>
 *   eliminarOferta(id)         -> Promise<void>
 *   listarCompras()            -> Promise<Compra[]>
 *   agregarCompra(datos)       -> Promise<Compra>
 *   eliminarCompra(id)         -> Promise<void>
 *   listarIngresos()           -> Promise<Ingreso[]>
 *   obtenerIngreso(mes)        -> Promise<Ingreso|null>
 *   guardarIngreso(datos)      -> Promise<Ingreso>   (upsert por mes)
 *   listarServicios()          -> Promise<Servicio[]>
 *   obtenerServicios(mes)      -> Promise<Servicio|null>
 *   guardarServicios(datos)    -> Promise<Servicio>  (upsert por mes)
 *   exportar()                 -> Promise<object>
 *   importar(datos)            -> Promise<void>
 *   ultimoCambio()             -> Promise<string>   (ISO, o '' si nunca)
 *   vaciar()                   -> Promise<void>
 */
const METODOS = [
  'listarProveedores',
  'agregarProveedor',
  'asegurarProveedor',
  'eliminarProveedor',
  'listarProductos',
  'agregarProducto',
  'actualizarProducto',
  'eliminarProducto',
  'listarOfertas',
  'agregarOferta',
  'actualizarOferta',
  'eliminarOferta',
  'listarCompras',
  'agregarCompra',
  'eliminarCompra',
  'listarIngresos',
  'obtenerIngreso',
  'guardarIngreso',
  'listarServicios',
  'obtenerServicios',
  'guardarServicios',
  'exportar',
  'importar',
  'ultimoCambio',
  'vaciar',
];

/**
 * Un alta rechazada no es una falla del programa, es un dato que hay que
 * corregir. Se distingue con su propio tipo para que el formulario pueda
 * pintar el error en el campo culpable en vez de tratarlo como error genérico.
 */
export class ErrorDeValidacion extends Error {
  constructor(errores) {
    super('Hay campos por corregir');
    this.name = 'ErrorDeValidacion';
    this.errores = errores;
  }
}

let impl = null;

export function configurarRepositorio(implementacion) {
  const faltantes = METODOS.filter((m) => typeof implementacion[m] !== 'function');
  if (faltantes.length) {
    throw new Error(`El repositorio no implementa: ${faltantes.join(', ')}`);
  }
  impl = implementacion;
}

function activo() {
  if (!impl) throw new Error('No hay repositorio configurado');
  return impl;
}

export const repo = Object.fromEntries(
  METODOS.map((m) => [m, (...args) => activo()[m](...args)]),
);
