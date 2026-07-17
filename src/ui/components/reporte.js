// Reporte imprimible de un mes.
//
// El reporte se abre en una VENTANA APARTE, no con el diálogo de impresión de la
// propia app. El motivo es concreto: en la Mac del usuario el destino de
// impresión por defecto es una impresora térmica de tickets, así que imprimir
// desde la app mandaba el reporte a papel de ticket. Abriéndolo en su propia
// ventana, la persona ve el reporte completo en tamaño carta y decide con calma:
// "Guardar como PDF" (el navegador recuerda ese destino la próxima vez) o
// imprimir donde quiera.
//
// Sigue sin librerías: el motor del navegador escribe el PDF. La ventana enlaza
// la misma hoja de estilos de la app para verse igual que en pantalla.

import { formatearFecha, totalDeCompra } from '../../domain/purchases.js';
import { formatearCantidad, formatearDinero } from '../../domain/units.js';
import { notificar } from './toast.js';
import { el } from '../dom.js';

/**
 * @param mes           el objeto que devuelve comprasPorMes()
 * @param productoPorId Map para resolver nombres
 */
export function imprimirMes(mes, productoPorId) {
  const ventana = window.open('', '_blank');
  if (!ventana) {
    // Sin permiso para ventanas emergentes no hay a dónde abrir el reporte.
    notificar('Permite las ventanas emergentes para ver el PDF del mes', { tipo: 'info' });
    return;
  }
  escribirReporte(ventana.document, mes, productoPorId, hrefDeEstilos());
}

/** La hoja de estilos de la app, para que la ventana del reporte se vea igual. */
function hrefDeEstilos() {
  return document.querySelector('link[rel="stylesheet"]')?.href ?? '';
}

/**
 * Llena un documento con el reporte, una barra para guardarlo (que no aparece en
 * el PDF) y sus estilos. Se exporta aparte de `imprimirMes` para poder probarlo
 * contra un documento suelto, sin abrir ventanas de verdad.
 */
export function escribirReporte(doc, mes, productoPorId, cssHref = '') {
  doc.title = `Compras ${mes.mes}`;

  if (cssHref) {
    const enlace = doc.createElement('link');
    enlace.rel = 'stylesheet';
    enlace.href = cssHref;
    doc.head.appendChild(enlace);
  }

  const estilo = doc.createElement('style');
  estilo.textContent = [
    // El reporte es papel: blanco con tinta negra en pantalla, sea cual sea el
    // tema de la app.
    'body { background: #fff; color: #000; margin: 0; padding: 24px 28px 48px; }',
    '.reporte-barra { display: flex; align-items: center; gap: 12px; margin: 0 0 20px; }',
    '.reporte-barra button { font: inherit; font-size: 13px; font-weight: 500; padding: 7px 16px; border: 0; border-radius: 6px; background: #0c6357; color: #fff; cursor: pointer; }',
    '.reporte-barra span { color: #555; font-size: 12px; }',
    // Al guardar/imprimir, la barra desaparece: el PDF es solo el reporte.
    '@media print { .reporte-barra { display: none !important; } body { padding: 0; } @page { margin: 18mm; } }',
  ].join('\n');
  doc.head.appendChild(estilo);

  const boton = doc.createElement('button');
  boton.type = 'button';
  boton.textContent = 'Guardar como PDF';
  boton.addEventListener('click', () => doc.defaultView?.print());

  const pista = doc.createElement('span');
  pista.textContent = 'En “Destino”, elige “Guardar como PDF”.';

  const barra = doc.createElement('div');
  barra.className = 'reporte-barra';
  barra.append(boton, pista);

  // reporteDeMes crea nodos en el documento de la app; hay que importarlos al
  // documento de la ventana antes de insertarlos.
  const hoja = doc.importNode(reporteDeMes(mes, productoPorId), true);

  doc.body.append(barra, hoja);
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
