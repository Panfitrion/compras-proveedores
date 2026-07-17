// Piezas compartidas por las vistas mensuales (ingresos, servicios, resumen).
//
// El mes es texto 'YYYY-MM' y se navega sumando meses sobre ese texto, nunca
// construyendo un Date (que en UTC correría el día 1 al mes anterior).

import { mesVecino, nombreDeMes } from '../../domain/purchases.js';
import { formatearDinero } from '../../domain/units.js';
import { el } from '../dom.js';

/** Flechas para ir al mes anterior o siguiente. `onCambio(nuevoMes)`. */
export function selectorDeMes(mes, onCambio) {
  return el('div.selector-mes', {}, [
    el('button.boton-icono', {
      type: 'button',
      'aria-label': 'Mes anterior',
      texto: '‹',
      onClick: () => onCambio(mesVecino(mes, -1)),
    }),
    el('strong.selector-mes-etiqueta', { texto: capitalizar(nombreDeMes(mes)) }),
    el('button.boton-icono', {
      type: 'button',
      'aria-label': 'Mes siguiente',
      texto: '›',
      onClick: () => onCambio(mesVecino(mes, 1)),
    }),
  ]);
}

/** La fila de total, bajo una tabla mensual. */
export function totalDestacado(etiqueta, monto) {
  return el('div.total-mes', {}, [
    el('span', { texto: etiqueta }),
    el('strong', { texto: formatearDinero(monto) }),
  ]);
}

function capitalizar(texto) {
  return texto[0].toUpperCase() + texto.slice(1);
}
