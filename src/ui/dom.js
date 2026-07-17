// Ayudantes mínimos de DOM. Sin dependencias externas: la app se abre con doble
// clic y no hay paso de compilación que mantener.

/**
 * el('div.clase', { attrs }, [hijos]) — crea un elemento.
 * El texto siempre entra como nodo de texto, nunca como HTML, así que un nombre
 * de proveedor con `<` no puede inyectar marcado.
 */
export function el(selector, props = {}, hijos = []) {
  const [etiqueta, ...clases] = selector.split('.');
  const nodo = document.createElement(etiqueta || 'div');
  if (clases.length) nodo.className = clases.join(' ');

  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'onClick') nodo.addEventListener('click', v);
    else if (k === 'onSubmit') nodo.addEventListener('submit', v);
    else if (k === 'onChange') nodo.addEventListener('change', v);
    else if (k === 'onInput') nodo.addEventListener('input', v);
    else if (k === 'texto') nodo.textContent = String(v);
    else if (k === 'dataset') Object.assign(nodo.dataset, v);
    else if (k === 'valor') nodo.value = v;
    else nodo.setAttribute(k, v === true ? '' : String(v));
  }

  for (const hijo of [hijos].flat()) {
    if (hijo === null || hijo === undefined || hijo === false) continue;
    nodo.append(hijo instanceof Node ? hijo : document.createTextNode(String(hijo)));
  }
  return nodo;
}

export function vaciar(nodo) {
  nodo.replaceChildren();
  return nodo;
}

/** Bloque para cuando una lista está vacía: dice qué falta y cómo seguir. */
export function estadoVacio(mensaje, pista) {
  return el('div.estado-vacio', {}, [el('p', { texto: mensaje }), pista && el('small', { texto: pista })]);
}
