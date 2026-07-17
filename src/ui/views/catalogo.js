// Catálogo: qué compras, a quién y a cuánto. Una sola tabla.
//
// Antes eran tres (Proveedores, Productos y Precios) y en realidad eran una cosa
// partida en tres: cada fila de aquí es una cosa que el usuario compra. Dar de
// alta algo obligaba a recorrer las tres pantallas en orden.
//
// UNA FILA = UN PRECIO (un producto de un proveedor). Si algún día un producto
// tiene dos proveedores, salen dos filas con el mismo nombre y ahí sí hay algo
// que comparar. Un producto sin ningún precio también sale, para que nada quede
// invisible.
//
// El proveedor es solo un nombre: se escribe con sugerencias y se crea solo. Y
// deja de existir en cuanto no lo nombra ni un precio ni una compra.

import { ErrorDeValidacion, repo } from '../../data/repository.js';
import {
  baseDe,
  esAutomedible,
  formatearDinero,
  formatearEquivalencia,
  MEDIBLES,
  precioPorBase,
  SUGERENCIAS_CUENTA,
} from '../../domain/units.js';
import { celdaEditable } from '../components/celda.js';
import { crearFormulario } from '../components/form.js';
import { botonEliminar, crearTabla } from '../components/table.js';
import { notificar, notificarError } from '../components/toast.js';
import { el, estadoVacio, vaciar } from '../dom.js';

export async function vistaCatalogo(contenedor, { alCambiar }) {
  const lista = el('div');

  /** Cada fila es un precio; los productos sin precio salen igual, sin proveedor. */
  async function filas() {
    const [proveedores, productos, ofertas] = await Promise.all([
      repo.listarProveedores(),
      repo.listarProductos(),
      repo.listarOfertas(),
    ]);
    const proveedorPorId = new Map(proveedores.map((p) => [p.id, p]));

    const conPrecio = ofertas.map((o) => ({
      oferta: o,
      producto: productos.find((p) => p.id === o.productoId),
      proveedor: proveedorPorId.get(o.proveedorId),
    }));

    const sinPrecio = productos
      .filter((p) => !ofertas.some((o) => o.productoId === p.id))
      .map((p) => ({ oferta: null, producto: p, proveedor: null }));

    return {
      proveedores,
      productos,
      filas: [...conPrecio, ...sinPrecio]
        .filter((f) => f.producto)
        .sort((a, b) => a.producto.nombre.localeCompare(b.producto.nombre, 'es')),
    };
  }

  // --- Alta -------------------------------------------------------------

  const formulario = crearFormulario({
    textoEnvio: 'Agregar al catálogo',
    campos: [
      { nombre: 'nombre', etiqueta: 'Producto', placeholder: 'Harina de trigo' },
      { nombre: 'proveedor', etiqueta: 'Se lo compro a', placeholder: 'Mi proveedor', sugerencias: [] },
      {
        nombre: 'cuenta',
        etiqueta: 'Lo cuento por',
        placeholder: 'saco',
        sugerencias: SUGERENCIAS_CUENTA,
        onCambio: (valor, api) => {
          const hay = Boolean(valor) && !esAutomedible(valor);
          api.mostrarSi('equivale', hay);
          if (!hay) api.mostrarSi('cada', false);
        },
      },
      { nombre: 'equivaleCantidad', grupo: 'equivale', etiqueta: 'Y uno trae', tipo: 'number', paso: 'any', min: '0', placeholder: '25' },
      {
        nombre: 'equivaleUnidad',
        grupo: 'equivale',
        etiqueta: 'De',
        tipo: 'select',
        placeholder: 'Sin definir',
        opciones: MEDIBLES.map((u) => ({ valor: u, etiqueta: u })),
        onCambio: (valor, api) => api.mostrarSi('cada', valor === 'pieza'),
      },
      { nombre: 'cadaCantidad', grupo: 'cada', etiqueta: 'Y cada pieza pesa', tipo: 'number', paso: 'any', min: '0', placeholder: '450' },
      {
        nombre: 'cadaUnidad',
        grupo: 'cada',
        etiqueta: 'En',
        tipo: 'select',
        placeholder: 'Sin definir',
        opciones: MEDIBLES.filter((u) => u !== 'pieza').map((u) => ({ valor: u, etiqueta: u })),
      },
      { nombre: 'precio', etiqueta: 'Precio', tipo: 'number', paso: '0.01', min: '0', placeholder: '250' },
    ],
    onEnviar: async (datos) => {
      // El producto primero: si su validación falla, no se crea un proveedor a
      // medias que luego habría que recoger.
      const producto = await repo.agregarProducto(datos);
      try {
        const proveedor = await repo.asegurarProveedor(datos.proveedor);
        await repo.agregarOferta({
          proveedorId: proveedor.id,
          productoId: producto.id,
          precio: datos.precio,
        });
        notificar(`${producto.nombre} añadido`, {
          detalle: `${formatearDinero(Number(datos.precio))} el ${producto.cuenta}, de ${proveedor.nombre}.`,
        });
      } catch (error) {
        // Un producto sin precio no sirve para nada: si el precio o el proveedor
        // fallan, se deshace el producto en vez de dejar basura a medio crear.
        await repo.eliminarProducto(producto.id);
        throw error;
      }
      await pintar();
      alCambiar();
    },
  });
  formulario.mostrarSi('equivale', false);
  formulario.mostrarSi('cada', false);

  // --- Edición en la propia fila ----------------------------------------

  async function guardarProducto(fila, cambios) {
    const p = fila.producto;
    try {
      await repo.actualizarProducto(p.id, {
        nombre: cambios.nombre ?? p.nombre,
        cuenta: cambios.cuenta ?? p.cuenta,
        // La equivalencia se manda tal como está guardada: editar el nombre no
        // puede borrar de rebote que un saco pesa 25 kg.
        equivaleCantidad: cambios.equivaleCantidad ?? p.equivale?.cantidad ?? '',
        equivaleUnidad: cambios.equivaleUnidad ?? p.equivale?.unidad ?? '',
        cadaCantidad: p.equivale?.cada?.cantidad ?? '',
        cadaUnidad: p.equivale?.cada?.unidad ?? '',
      });
      await pintar();
      alCambiar();
    } catch (error) {
      notificarError(error, `No se pudo guardar ${p.nombre}`);
      throw error;
    }
  }

  async function guardarPrecio(fila, valor) {
    try {
      await repo.actualizarOferta(fila.oferta.id, {
        proveedorId: fila.oferta.proveedorId,
        productoId: fila.oferta.productoId,
        precio: valor,
      });
      await pintar();
      alCambiar();
    } catch (error) {
      notificarError(error, 'No se pudo guardar el precio');
      throw error;
    }
  }

  async function guardarProveedor(fila, nombre) {
    try {
      const proveedor = await repo.asegurarProveedor(nombre);
      await repo.actualizarOferta(fila.oferta.id, {
        proveedorId: proveedor.id,
        productoId: fila.oferta.productoId,
        precio: fila.oferta.precio,
      });
      await pintar();
      alCambiar();
    } catch (error) {
      notificarError(error, 'No se pudo cambiar el proveedor');
      throw error;
    }
  }

  async function eliminar(fila) {
    try {
      if (fila.oferta) await repo.eliminarOferta(fila.oferta.id);
      // Quitar el último precio de un producto lo saca del catálogo entero: sin
      // precio no se le puede comprar. Si aparece en compras, el repositorio lo
      // bloquea y el producto se queda como fila sin precio.
      const quedan = (await repo.listarOfertas()).some((o) => o.productoId === fila.producto.id);
      if (!quedan) await repo.eliminarProducto(fila.producto.id);
      notificar(`${fila.producto.nombre} eliminado`, { tipo: 'info' });
      await pintar();
      alCambiar();
    } catch (error) {
      notificarError(error, `No se puede eliminar ${fila.producto.nombre}`);
      await pintar();
    }
  }

  // --- Pintado ----------------------------------------------------------

  async function pintar() {
    const { proveedores, filas: datos } = await filas();
    formulario.sugerencias('proveedor', proveedores.map((p) => p.nombre));
    vaciar(lista);

    if (datos.length === 0) {
      lista.append(
        estadoVacio(
          'Tu catálogo está vacío.',
          'Agrega arriba lo primero que compres: qué es, a quién se lo compras y a cuánto.',
        ),
      );
      return;
    }

    const nombresProveedor = proveedores.map((p) => p.nombre);

    lista.append(
      crearTabla({
        filas: datos,
        columnas: [
          {
            titulo: 'Producto',
            valor: (f) =>
              celdaEditable({
                valor: f.producto.nombre,
                aria: `Nombre de ${f.producto.nombre}`,
                alGuardar: (v) => guardarProducto(f, { nombre: v }),
              }),
          },
          {
            titulo: 'Lo cuentas por',
            valor: (f) =>
              celdaEditable({
                valor: f.producto.cuenta,
                sugerencias: SUGERENCIAS_CUENTA,
                aria: `Cómo cuentas ${f.producto.nombre}`,
                alGuardar: (v) => guardarProducto(f, { cuenta: v }),
              }),
          },
          {
            titulo: 'Equivale a',
            valor: (f) =>
              esAutomedible(f.producto.cuenta)
                ? el('span.tenue', { texto: '—' })
                : celdaEditable({
                    valor: f.producto.equivale?.cantidad ?? '',
                    texto: formatearEquivalencia(f.producto) || null,
                    tipo: 'number',
                    paso: 'any',
                    min: '0',
                    aria: `Cuánto es un ${f.producto.cuenta} de ${f.producto.nombre}`,
                    alGuardar: (v) =>
                      guardarProducto(f, {
                        equivaleCantidad: v,
                        // Sin unidad previa se asume kg: es la que usan casi
                        // todos, y se puede corregir en la misma celda.
                        equivaleUnidad: f.producto.equivale?.unidad ?? 'kg',
                      }),
                  }),
          },
          {
            titulo: 'Proveedor',
            valor: (f) =>
              f.oferta
                ? celdaEditable({
                    valor: f.proveedor?.nombre ?? '',
                    sugerencias: nombresProveedor,
                    aria: `Proveedor de ${f.producto.nombre}`,
                    alGuardar: (v) => guardarProveedor(f, v),
                  })
                : el('small.tenue', { texto: 'sin precio' }),
          },
          {
            titulo: 'Precio',
            alinear: 'derecha',
            valor: (f) =>
              f.oferta
                ? celdaEditable({
                    valor: f.oferta.precio,
                    texto: `${formatearDinero(f.oferta.precio)} / ${f.producto.cuenta}`,
                    tipo: 'number',
                    paso: '0.01',
                    min: '0',
                    aria: `Precio de ${f.producto.nombre}`,
                    alGuardar: (v) => guardarPrecio(f, v),
                  })
                : el('span.tenue', { texto: '—' }),
          },
          {
            titulo: 'Precio real',
            alinear: 'derecha',
            valor: (f) => precioReal(f),
          },
        ],
        acciones: (f) => botonEliminar(() => eliminar(f)),
      }),
    );
  }

  await pintar();

  contenedor.append(
    el('section.tarjeta', {}, [
      el('header.tarjeta-encabezado', {}, [el('h3', { texto: 'Nuevo en el catálogo' })]),
      el('p.ayuda', {
        texto:
          'Lo cuentas por: la palabra que usas tú. Si compras sacos y dices "tres sacos", pon "saco". El proveedor se crea solo si es nuevo.',
      }),
      formulario.elemento,
    ]),
    el('section.tarjeta', {}, [
      el('header.tarjeta-encabezado', {}, [el('h3', { texto: 'Qué compras y a quién' })]),
      el('p.ayuda', { texto: 'Toca cualquier celda para cambiarla.' }),
      lista,
    ]),
  );
}

/** El precio por kilo o litro, cuando se puede saber. */
function precioReal(f) {
  if (!f.oferta) return el('span.tenue', { texto: '—' });

  const base = baseDe(f.producto);
  // Si la unidad con la que se cuenta ya ES la base, esta columna repetiría la
  // de al lado.
  if (base === f.producto.cuenta) return el('span.tenue', { texto: '—' });

  const porBase = precioPorBase(f.producto, f.oferta.precio);
  return porBase === null
    ? el('small.tenue', { texto: `falta cuánto pesa un ${f.producto.cuenta}` })
    : `${formatearDinero(porBase)} / ${base}`;
}
