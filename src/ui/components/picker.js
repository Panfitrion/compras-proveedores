// Selector de fichas.
//
// Reemplaza al <select> en las pantallas de captura. Un desplegable esconde las
// opciones detrás de un clic y obliga a leer una lista vertical para encontrar
// lo que ya sabías que querías; las fichas están a la vista, muestran datos
// útiles (el precio del proveedor) y se eligen de un toque.
//
// El buscador aparece solo cuando hay suficientes fichas para que valga la pena
// filtrar. Con cuatro productos, un buscador es un campo más que estorba.

import { el, vaciar } from '../dom.js';

const MINIMO_PARA_BUSCAR = 7;

/**
 * @param items       [{ id, titulo, detalle?, deshabilitado? }]
 * @param alElegir    (id) => void
 * @param seleccionado id actualmente marcado, o null si el selector no conserva selección
 * @param vacio       texto cuando no hay items
 * @param buscar      placeholder del buscador; si se omite, se decide por cantidad
 */
export function crearSelector({ items = [], alElegir, seleccionado = null, vacio = '', buscar }) {
  const fichas = el('div.fichas', { role: 'group' });
  const contenedor = el('div.selector');

  let actuales = items;
  let marcado = seleccionado;
  let filtro = '';

  const campoBusqueda = el('input.buscador', {
    type: 'search',
    placeholder: buscar ?? 'Buscar…',
    autocomplete: 'off',
    'aria-label': buscar ?? 'Buscar',
    onInput: (evento) => {
      filtro = evento.target.value.trim();
      pintar();
    },
  });

  // Enter en el buscador elige la única coincidencia: teclear "har" + Enter
  // agrega harina sin tocar el ratón.
  campoBusqueda.addEventListener('keydown', (evento) => {
    if (evento.key !== 'Enter') return;
    evento.preventDefault();
    const visibles = filtrar();
    if (visibles.length === 1) elegir(visibles[0].id);
  });

  function filtrar() {
    if (!filtro) return actuales;
    const aguja = filtro.toLocaleLowerCase('es');
    return actuales.filter((i) => i.titulo.toLocaleLowerCase('es').includes(aguja));
  }

  function elegir(id) {
    const item = actuales.find((i) => i.id === id);
    if (!item || item.deshabilitado) return;
    marcado = seleccionado === null ? null : id;
    filtro = '';
    campoBusqueda.value = '';
    pintar();
    alElegir(id);
  }

  function pintar() {
    vaciar(fichas);

    if (actuales.length === 0) {
      fichas.append(el('p.fichas-vacio', { texto: vacio }));
      return;
    }

    const visibles = filtrar();
    if (visibles.length === 0) {
      fichas.append(el('p.fichas-vacio', { texto: `Nada coincide con “${filtro}”.` }));
      return;
    }

    for (const item of visibles) {
      const activa = marcado === item.id;
      fichas.append(
        el(
          `button.ficha${activa ? '.es-activa' : ''}`,
          {
            type: 'button',
            'aria-pressed': marcado === null ? null : String(activa),
            disabled: item.deshabilitado,
            onClick: () => elegir(item.id),
          },
          [
            el('span.ficha-titulo', { texto: item.titulo }),
            item.detalle ? el('span.ficha-detalle', { texto: item.detalle }) : null,
          ],
        ),
      );
    }
  }

  pintar();
  contenedor.append(fichas);

  const api = {
    elemento: contenedor,
    /** Cambia las fichas sin reconstruir el componente (p. ej. al cambiar de proveedor). */
    actualizar(nuevos, nuevoSeleccionado = marcado) {
      actuales = nuevos;
      marcado = nuevoSeleccionado;
      mostrarBuscador();
      pintar();
    },
    marcar(id) {
      marcado = id;
      pintar();
    },
    enfocarBusqueda() {
      if (campoBusqueda.isConnected) campoBusqueda.focus();
    },
  };

  function mostrarBuscador() {
    const hace_falta = actuales.length >= MINIMO_PARA_BUSCAR;
    if (hace_falta && !campoBusqueda.isConnected) contenedor.prepend(campoBusqueda);
    if (!hace_falta && campoBusqueda.isConnected) campoBusqueda.remove();
  }

  mostrarBuscador();
  return api;
}
