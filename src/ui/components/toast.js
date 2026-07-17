// Notificaciones flotantes.
//
// Sustituyen a los mensajitos grises que aparecían junto a los botones y que
// nadie veía. Una acción que cambia datos (guardar una compra, borrar un
// proveedor) merece una respuesta que se note.
//
// Reglas de uso:
//   - Solo para resultados TRANSITORIOS de una acción del usuario.
//   - Los errores de un campo concreto NO van aquí: van bajo su campo, que es
//     donde hay que corregirlos. Un error a 800px del input es inútil.
//
// El éxito se cierra solo; el error se queda hasta que se lea o se cierre, para
// que no se pierda algo que salió mal.

import { el } from '../dom.js';

const DURACION = { exito: 3200, info: 4000, error: 7000 };

function contenedor() {
  let nodo = document.getElementById('notificaciones');
  if (!nodo) {
    nodo = el('div', {
      id: 'notificaciones',
      // `polite` para no interrumpir al lector de pantalla a media frase.
      'aria-live': 'polite',
      'aria-atomic': 'false',
    });
    document.body.append(nodo);
  }
  return nodo;
}

/**
 * @param texto   la frase principal, en una línea
 * @param tipo    'exito' | 'error' | 'info'
 * @param detalle segunda línea opcional con el porqué
 */
export function notificar(texto, { tipo = 'exito', detalle = '' } = {}) {
  const nodo = el(`div.toast.es-${tipo}`, { role: tipo === 'error' ? 'alert' : 'status' }, [
    el('span.toast-marca', { 'aria-hidden': 'true' }),
    el('div.toast-cuerpo', {}, [
      el('strong', { texto }),
      detalle ? el('small', { texto: detalle }) : null,
    ]),
    el('button.toast-cerrar', {
      type: 'button',
      'aria-label': 'Cerrar notificación',
      texto: '✕',
      onClick: () => cerrar(nodo),
    }),
  ]);

  contenedor().append(nodo);
  // El salto de un frame deja que el navegador registre el estado inicial; sin
  // esto la transición de entrada no ocurre.
  requestAnimationFrame(() => nodo.classList.add('es-visible'));

  const vida = DURACION[tipo] ?? DURACION.info;
  const temporizador = setTimeout(() => cerrar(nodo), vida);

  // Con el ratón encima no se va: se está leyendo.
  nodo.addEventListener('mouseenter', () => clearTimeout(temporizador));
  nodo.addEventListener('mouseleave', () => setTimeout(() => cerrar(nodo), 1200));

  return nodo;
}

function cerrar(nodo) {
  if (!nodo.isConnected) return;
  nodo.classList.remove('es-visible');
  nodo.addEventListener('transitionend', () => nodo.remove(), { once: true });
  // Si las transiciones están desactivadas (reduced motion), transitionend no
  // llega nunca y el aviso se quedaría pegado.
  setTimeout(() => nodo.remove(), 400);
}

/** Traduce un error del repositorio a una notificación legible. */
export function notificarError(error, textoPorDefecto = 'No se pudo completar') {
  const detalle = error?.errores ? Object.values(error.errores)[0] : error?.message;
  notificar(textoPorDefecto, { tipo: 'error', detalle });
}
