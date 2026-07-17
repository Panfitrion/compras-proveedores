// Implementación del repositorio sobre localStorage.
//
// Este es el archivo que se reemplaza el día que los datos vivan en un
// servidor. Es el único lugar de toda la app donde aparece la palabra
// localStorage.

import { ErrorDeValidacion } from './repository.js';
import { migrar } from './migraciones.js';
import {
  COLECCIONES,
  nuevoId,
  validarCompra,
  validarIngreso,
  validarOferta,
  validarProducto,
  validarProveedor,
  validarRenglon,
  validarServicios,
} from './schema.js';

const PREFIJO = 'proveedores.v1';

function clave(coleccion) {
  return `${PREFIJO}.${coleccion}`;
}

// Marca de cuándo cambió por última vez lo que hay en este navegador. Es lo que
// deja saber, al cargar un archivo, si el navegador tiene trabajo más reciente,
// y si hay cambios sin guardar. No es un dato del negocio: no viaja en el
// respaldo (el respaldo trae su propio `exportadoEn`), no está en COLECCIONES y
// `vaciar` no lo recorre.
const CLAVE_CAMBIO = `${PREFIJO}.ultimoCambio`;

function marcarCambio() {
  try {
    // Estrictamente creciente: dos cambios en el mismo milisegundo darían la
    // misma marca, y entonces "guardé y volví a editar" no se notaría. Si el
    // reloj no avanzó, se empuja un milisegundo. Sigue siendo un ISO comparable
    // con el `exportadoEn` de un archivo.
    const previo = localStorage.getItem(CLAVE_CAMBIO) || '';
    let ahora = new Date().toISOString();
    if (ahora <= previo) ahora = new Date(new Date(previo).getTime() + 1).toISOString();
    localStorage.setItem(CLAVE_CAMBIO, ahora);
  } catch {
    // Si no se puede escribir, la marca se queda como esté: en el peor caso la
    // app avisa de más que hay cambios sin guardar, nunca de menos.
  }
}

function leer(coleccion) {
  try {
    const crudo = localStorage.getItem(clave(coleccion));
    const datos = crudo ? JSON.parse(crudo) : [];
    if (!Array.isArray(datos)) return [];
    // Se migra AL LEER, no al arrancar: así el mismo código cubre lo que ya está
    // guardado aquí y cualquier respaldo antiguo que se importe en el futuro.
    return migrar(coleccion, datos);
  } catch {
    // Datos corruptos o localStorage bloqueado: arrancar vacío es preferible a
    // dejar la app inservible.
    return [];
  }
}

function escribir(coleccion, filas) {
  localStorage.setItem(clave(coleccion), JSON.stringify(filas));
  // Toda escritura de datos mueve la marca. `importar` la corrige después a la
  // fecha del archivo: cargar un respaldo no cuenta como un cambio nuevo.
  marcarCambio();
}

function crear(coleccion, registro) {
  const fila = { id: nuevoId(), ...registro, creadoEn: new Date().toISOString() };
  escribir(coleccion, [...leer(coleccion), fila]);
  return fila;
}

function borrar(coleccion, id) {
  escribir(coleccion, leer(coleccion).filter((f) => f.id !== id));
}

function reemplazar(coleccion, id, registro) {
  const filas = leer(coleccion);
  const i = filas.findIndex((f) => f.id === id);
  if (i === -1) throw new ErrorDeValidacion({ general: 'Ese registro ya no existe' });
  // El id y el creadoEn no se tocan nunca: son la identidad del registro.
  const actualizado = { ...filas[i], ...registro, id: filas[i].id, creadoEn: filas[i].creadoEn };
  filas[i] = actualizado;
  escribir(coleccion, filas);
  return actualizado;
}

/**
 * Ingresos y servicios llevan UN registro por mes: la clave natural es el mes,
 * no un id. Guardar sobre un mes que ya existe lo reemplaza en su sitio; uno
 * nuevo se agrega. El `creadoEn` del original no se pierde.
 */
function guardarPorMes(coleccion, registro) {
  const filas = leer(coleccion);
  const i = filas.findIndex((f) => f.mes === registro.mes);
  if (i === -1) {
    const nuevo = { ...registro, creadoEn: new Date().toISOString() };
    escribir(coleccion, [...filas, nuevo]);
    return nuevo;
  }
  const actualizado = { ...filas[i], ...registro, creadoEn: filas[i].creadoEn };
  filas[i] = actualizado;
  escribir(coleccion, filas);
  return actualizado;
}

/**
 * Un proveedor existe solo mientras algo lo use.
 *
 * Al quitarse la tabla de Proveedores, ya no hay dónde borrar uno a mano. Sin
 * esto, escribir "Elizonndo" por error dejaría un proveedor fantasma para
 * siempre en las sugerencias. Se recogen los que no tienen ni precios ni
 * compras: nada los nombra, así que no existen.
 */
function recogerProveedoresHuerfanos() {
  const usados = new Set([
    ...leer('ofertas').map((o) => o.proveedorId),
    ...leer('compras').map((c) => c.proveedorId),
  ]);
  const vivos = leer('proveedores').filter((p) => usados.has(p.id));
  if (vivos.length !== leer('proveedores').length) escribir('proveedores', vivos);
}

function nombreYaExiste(coleccion, nombre) {
  const normal = nombre.trim().toLocaleLowerCase('es');
  return leer(coleccion).some((f) => f.nombre.trim().toLocaleLowerCase('es') === normal);
}

function porNombre(a, b) {
  return a.nombre.localeCompare(b.nombre, 'es');
}

function plural(n, singular, plural_) {
  return n === 1 ? singular : plural_;
}

export const localStorageRepo = {
  async listarProveedores() {
    return leer('proveedores').sort(porNombre);
  },

  async agregarProveedor(datos) {
    const { valido, errores, registro } = validarProveedor(datos);
    if (!valido) throw new ErrorDeValidacion(errores);
    if (nombreYaExiste('proveedores', registro.nombre)) {
      throw new ErrorDeValidacion({ nombre: 'Ya existe un proveedor con ese nombre' });
    }
    return crear('proveedores', registro);
  },

  /**
   * Busca un proveedor por nombre y lo crea si no existe. Es lo que permite
   * escribir el proveedor en la misma fila del catálogo en vez de darlo de alta
   * aparte.
   */
  async asegurarProveedor(nombre) {
    const { valido, errores, registro } = validarProveedor({ nombre });
    if (!valido) throw new ErrorDeValidacion(errores);

    const normal = registro.nombre.toLocaleLowerCase('es');
    const existente = leer('proveedores').find(
      (p) => p.nombre.trim().toLocaleLowerCase('es') === normal,
    );
    // Se devuelve el que ya está, con su grafía original: si el usuario escribe
    // "proveedor" y ya existe "Proveedor", son el mismo y manda el que ya estaba.
    return existente ?? crear('proveedores', registro);
  },

  async eliminarProveedor(id) {
    // Un precio es un dato vigente y se puede tirar; una compra es un hecho
    // contable. Si borrar un proveedor se llevara sus compras, el total de un
    // mes ya cerrado cambiaría meses después.
    const compras = leer('compras').filter((c) => c.proveedorId === id);
    if (compras.length) {
      throw new ErrorDeValidacion({
        general: `No se puede eliminar: tiene ${compras.length} ${plural(compras.length, 'compra', 'compras')} registradas. Borrarlo cambiaría los totales de esos meses.`,
      });
    }
    // Un precio sin proveedor no significa nada.
    escribir('ofertas', leer('ofertas').filter((o) => o.proveedorId !== id));
    borrar('proveedores', id);
  },

  async listarProductos() {
    return leer('productos').sort(porNombre);
  },

  async agregarProducto(datos) {
    const { valido, errores, registro } = validarProducto(datos);
    if (!valido) throw new ErrorDeValidacion(errores);
    // El catálogo compartido es lo que hace comparables a los proveedores: dos
    // "harina" distintas partirían las ofertas en dos grupos que nunca se
    // comparan entre sí.
    if (nombreYaExiste('productos', registro.nombre)) {
      throw new ErrorDeValidacion({ nombre: 'Ese producto ya está en el catálogo' });
    }
    return crear('productos', registro);
  },

  async actualizarProducto(id, datos) {
    const { valido, errores, registro } = validarProducto(datos);
    if (!valido) throw new ErrorDeValidacion(errores);

    // El nombre sigue siendo único, pero un producto no choca consigo mismo.
    const normal = registro.nombre.trim().toLocaleLowerCase('es');
    const choca = leer('productos').some(
      (p) => p.id !== id && p.nombre.trim().toLocaleLowerCase('es') === normal,
    );
    if (choca) throw new ErrorDeValidacion({ nombre: 'Ya hay otro producto con ese nombre' });

    return reemplazar('productos', id, registro);
  },

  async eliminarProducto(id) {
    const compras = leer('compras').filter((c) =>
      c.renglones.some((r) => r.productoId === id),
    );
    if (compras.length) {
      throw new ErrorDeValidacion({
        general: `No se puede eliminar: aparece en ${compras.length} ${plural(compras.length, 'compra', 'compras')} registradas. Borrarlo cambiaría los totales de esos meses.`,
      });
    }
    escribir('ofertas', leer('ofertas').filter((o) => o.productoId !== id));
    borrar('productos', id);
  },

  async listarOfertas() {
    return leer('ofertas');
  },

  async agregarOferta(datos) {
    const producto = leer('productos').find((p) => p.id === datos.productoId);
    const { valido, errores, registro } = validarOferta(datos, producto);
    if (!valido) throw new ErrorDeValidacion(errores);
    if (!leer('proveedores').some((p) => p.id === registro.proveedorId)) {
      throw new ErrorDeValidacion({ proveedorId: 'Ese proveedor ya no existe' });
    }
    return crear('ofertas', registro);
  },

  async actualizarOferta(id, datos) {
    const producto = leer('productos').find((p) => p.id === datos.productoId);
    const { valido, errores, registro } = validarOferta(datos, producto);
    if (!valido) throw new ErrorDeValidacion(errores);
    if (!leer('proveedores').some((p) => p.id === registro.proveedorId)) {
      throw new ErrorDeValidacion({ proveedorId: 'Ese proveedor ya no existe' });
    }

    const actualizada = reemplazar('ofertas', id, registro);
    // Cambiar de proveedor puede dejar al anterior sin nada que lo nombre.
    recogerProveedoresHuerfanos();
    return actualizada;
  },

  async eliminarOferta(id) {
    borrar('ofertas', id);
    recogerProveedoresHuerfanos();
  },

  async listarCompras() {
    return leer('compras');
  },

  async agregarCompra(datos) {
    const { valido, errores, registro } = validarCompra(datos);
    if (!valido) throw new ErrorDeValidacion(errores);

    if (!leer('proveedores').some((p) => p.id === registro.proveedorId)) {
      throw new ErrorDeValidacion({ proveedorId: 'Ese proveedor ya no existe' });
    }

    // Los renglones se validan otra vez al guardar, no solo al capturarse: entre
    // que se armó el borrador y se guardó, alguien pudo borrar un producto en
    // otra pestaña.
    const productos = leer('productos');
    for (const [i, renglon] of registro.renglones.entries()) {
      const producto = productos.find((p) => p.id === renglon.productoId);
      const revision = validarRenglon(renglon, producto);
      if (!revision.valido) {
        const motivo = Object.values(revision.errores)[0];
        throw new ErrorDeValidacion({ general: `Renglón ${i + 1}: ${motivo}` });
      }
    }

    return crear('compras', registro);
  },

  async eliminarCompra(id) {
    borrar('compras', id);
  },

  async listarIngresos() {
    return leer('ingresos');
  },

  async obtenerIngreso(mes) {
    return leer('ingresos').find((r) => r.mes === mes) ?? null;
  },

  async guardarIngreso(datos) {
    const { valido, errores, registro } = validarIngreso(datos);
    if (!valido) throw new ErrorDeValidacion(errores);
    return guardarPorMes('ingresos', registro);
  },

  async listarServicios() {
    return leer('servicios');
  },

  async obtenerServicios(mes) {
    return leer('servicios').find((r) => r.mes === mes) ?? null;
  },

  async guardarServicios(datos) {
    const { valido, errores, registro } = validarServicios(datos);
    if (!valido) throw new ErrorDeValidacion(errores);
    return guardarPorMes('servicios', registro);
  },

  async exportar() {
    return {
      // 3: los productos declaran cómo se cuentan y el precio es por unidad de
      // compra. Un respaldo de una versión anterior se migra al importarlo.
      version: 3,
      exportadoEn: new Date().toISOString(),
      ...Object.fromEntries(COLECCIONES.map((c) => [c, leer(c)])),
    };
  },

  async importar(datos) {
    if (!datos || !Array.isArray(datos.proveedores)) {
      throw new Error('El archivo no parece un respaldo de esta app');
    }
    // Una colección ausente se toma como vacía en vez de rechazar el archivo:
    // así un respaldo hecho antes de que existieran las compras se sigue
    // pudiendo restaurar, y simplemente llega sin compras.
    const invalidas = COLECCIONES.filter(
      (c) => datos[c] !== undefined && !Array.isArray(datos[c]),
    );
    if (invalidas.length) {
      throw new Error(`El archivo tiene datos dañados en: ${invalidas.join(', ')}`);
    }
    for (const c of COLECCIONES) escribir(c, datos[c] ?? []);
    // Justo lo que se acaba de cargar no es un cambio pendiente: la marca del
    // navegador pasa a ser la fecha del propio archivo. Un archivo sin fecha
    // (respaldo viejo) deja la marca en el ahora, que es lo más prudente.
    try {
      localStorage.setItem(CLAVE_CAMBIO, datos.exportadoEn ?? new Date().toISOString());
    } catch {
      // Sin marca, la app avisará de cambios sin guardar de más, nunca de menos.
    }
  },

  /** Cuándo cambió por última vez lo que hay en este navegador ('' si nunca). */
  async ultimoCambio() {
    try {
      return localStorage.getItem(CLAVE_CAMBIO) ?? '';
    } catch {
      return '';
    }
  },

  async vaciar() {
    for (const c of COLECCIONES) escribir(c, []);
  },
};
