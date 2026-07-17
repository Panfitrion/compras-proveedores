// Tabla de datos genérica.
//
// `columnas[].valor` puede devolver texto o un nodo, de modo que una celda
// puede llevar un botón o una insignia sin que la tabla sepa de qué trata.

import { el } from '../dom.js';

/**
 * @param columnas [{ titulo, valor: (fila) => string|Node, alinear, clase }]
 * @param acciones (fila) => Node|null — columna final, opcional.
 */
export function crearTabla({ columnas, filas, acciones }) {
  const encabezados = columnas.map((c) =>
    el('th', { texto: c.titulo, class: c.alinear === 'derecha' ? 'al-derecha' : '' }),
  );
  if (acciones) encabezados.push(el('th', { class: 'al-derecha', texto: '' }));

  return el('div.tabla-contenedor', {}, [
    el('table.tabla', {}, [
      el('thead', {}, [el('tr', {}, encabezados)]),
      el('tbody', {}, filas.map((fila) => construirFila(fila, columnas, acciones))),
    ]),
  ]);
}

function construirFila(fila, columnas, acciones) {
  const celdas = columnas.map((c) => {
    const clases = [c.alinear === 'derecha' ? 'al-derecha' : '', c.clase?.(fila) ?? '']
      .filter(Boolean)
      .join(' ');
    return el('td', { class: clases }, [c.valor(fila)]);
  });

  if (acciones) celdas.push(el('td', { class: 'al-derecha' }, [acciones(fila)]));
  return el('tr', {}, celdas);
}

/** Botón de borrado con confirmación en dos pasos. */
export function botonEliminar(alConfirmar, aviso = '¿Eliminar?') {
  const boton = el('button.boton-icono', { type: 'button', texto: 'Eliminar' });
  let armado = false;

  const desarmar = () => {
    armado = false;
    boton.textContent = 'Eliminar';
    boton.classList.remove('es-armado');
  };

  boton.addEventListener('click', () => {
    // Dos pasos en vez de confirm(): un diálogo nativo bloquea la página y en
    // una lista larga es un clic accidental muy fácil de dar.
    if (!armado) {
      armado = true;
      boton.textContent = aviso;
      boton.classList.add('es-armado');
      setTimeout(desarmar, 4000);
      return;
    }
    desarmar();
    alConfirmar();
  });

  boton.addEventListener('blur', desarmar);
  return boton;
}
