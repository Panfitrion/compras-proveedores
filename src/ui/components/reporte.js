// Reporte imprimible de un mes.
//
// El PDF se genera con el diálogo de impresión del navegador ("Guardar como
// PDF"), no con una librería. La app no tiene dependencias ni paso de
// compilación, y meter un generador de PDF de medio megabyte para armar una
// tabla rompería eso a cambio de nada: el motor de impresión de Chrome ya
// escribe PDF, pagina solo y respeta el tamaño de papel del usuario.
//
// El reporte se monta en un contenedor aparte que solo existe al imprimir; el
// CSS de @media print oculta la app y muestra únicamente esto.

import { formatearFecha, totalDeCompra } from '../../domain/purchases.js';
import { formatearCantidad, formatearDinero } from '../../domain/units.js';
import { el } from '../dom.js';

/**
 * @param mes           el objeto que devuelve comprasPorMes()
 * @param productoPorId Map para resolver nombres
 */
export function imprimirMes(mes, productoPorId) {
  const contenedor = document.getElementById('impresion') ?? crearContenedor();
  contenedor.replaceChildren(reporteDeMes(mes, productoPorId));

  // Chrome usa el título del documento como nombre sugerido del archivo.
  const titulo = document.title;
  document.title = `Compras ${mes.mes}`;

  // El reporte NO se borra con un temporizador. En Safari, window.print() no
  // bloquea: devuelve el control de inmediato y el diálogo de "Guardar como PDF"
  // sigue abierto. Un setTimeout que vaciara el reporte lo borraría mientras
  // Safari todavía lo está guardando, y el PDF saldría en blanco. Se limpia solo
  // al cerrar el diálogo (afterprint), y como Safari no siempre lo dispara, el
  // título se restaura también cuando el foco vuelve a la ventana —que ocurre al
  // cerrar el diálogo, nunca durante. Si el contenido se queda montado, no
  // estorba: vive en display:none fuera de impresión y se reemplaza al siguiente
  // PDF.
  const restaurarTitulo = () => {
    document.title = titulo;
    window.removeEventListener('afterprint', alTerminar);
    window.removeEventListener('focus', restaurarTitulo);
  };
  const alTerminar = () => {
    contenedor.replaceChildren();
    restaurarTitulo();
  };
  window.addEventListener('afterprint', alTerminar);
  window.addEventListener('focus', restaurarTitulo, { once: true });

  window.print();
}

function crearContenedor() {
  const contenedor = el('div', { id: 'impresion' });
  document.body.append(contenedor);
  return contenedor;
}

/**
 * Arma el documento del mes. Se exporta aparte de `imprimirMes` para poder
 * revisar su contenido en las pruebas sin abrir el diálogo de impresión, que
 * bloquearía al navegador.
 */
export function reporteDeMes(mes, productoPorId) {
  return el('article.reporte', {}, [
    el('header.reporte-encabezado', {}, [
      el('h1', { texto: 'Compras' }),
      el('p', { texto: capitalizar(mes.etiqueta) }),
    ]),

    el('h2', { texto: 'Desglose por proveedor' }),
    el('table.reporte-tabla', {}, [
      el('thead', {}, [
        el('tr', {}, [
          el('th', { texto: 'Proveedor' }),
          el('th.al-derecha', { texto: 'Compras' }),
          el('th.al-derecha', { texto: 'Total' }),
          el('th.al-derecha', { texto: '% del mes' }),
        ]),
      ]),
      el('tbody', {}, [
        ...mes.porProveedor.map((p) =>
          el('tr', {}, [
            el('td', { texto: p.proveedor.nombre }),
            el('td.al-derecha', { texto: String(p.compras) }),
            el('td.al-derecha', { texto: formatearDinero(p.total) }),
            el('td.al-derecha', { texto: porcentaje(p.total, mes.total) }),
          ]),
        ),
        el('tr.reporte-total', {}, [
          el('td', { texto: 'Total del mes' }),
          el('td.al-derecha', { texto: String(mes.compras.length) }),
          el('td.al-derecha', { texto: formatearDinero(mes.total) }),
          el('td.al-derecha', { texto: '100%' }),
        ]),
      ]),
    ]),

    el('h2', { texto: 'Detalle de compras' }),
    ...mes.compras.map((compra) => detalleDeCompra(compra, mes, productoPorId)),

    el('footer.reporte-pie', {
      texto: `Generado el ${formatearFechaLarga(new Date())} · ${mes.compras.length} ${mes.compras.length === 1 ? 'compra' : 'compras'}`,
    }),
  ]);
}

function detalleDeCompra(compra, mes, productoPorId) {
  const proveedor = mes.porProveedor.find((p) => p.proveedor.id === compra.proveedorId);

  return el('section.reporte-compra', {}, [
    el('h3', {}, [
      `${formatearFecha(compra.fecha)} · ${proveedor.proveedor.nombre}`,
      compra.notas ? el('span.reporte-notas', { texto: ` (${compra.notas})` }) : null,
    ]),
    el('table.reporte-tabla', {}, [
      el('tbody', {}, [
        ...compra.renglones.map((r) =>
          el('tr', {}, [
            el('td', { texto: productoPorId.get(r.productoId)?.nombre ?? 'Producto eliminado' }),
            el('td.al-derecha', { texto: formatearCantidad(r.cantidad, r.unidad) }),
            el('td.al-derecha', { texto: formatearDinero(r.precio) }),
          ]),
        ),
        el('tr.reporte-total', {}, [
          el('td', { texto: 'Total' }),
          el('td', {}),
          el('td.al-derecha', { texto: formatearDinero(totalDeCompra(compra)) }),
        ]),
      ]),
    ]),
  ]);
}

function porcentaje(parte, total) {
  if (total === 0) return '—';
  return `${Math.round((parte / total) * 100)}%`;
}

function formatearFechaLarga(fecha) {
  return fecha.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
}

function capitalizar(texto) {
  return texto[0].toUpperCase() + texto.slice(1);
}
