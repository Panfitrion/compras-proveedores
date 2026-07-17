// Celda editable en su sitio.
//
// Tocas, escribes, sales. Sin abrir formularios ni pulsar "Editar": corregir un
// precio es lo que más se repite en el catálogo, y no debería costar tres clics.
//
// Reglas que resuelven los problemas que este patrón siempre tiene:
//   - Se guarda al salir del campo o con Enter; Escape cancela y devuelve el
//     valor anterior.
//   - No se guarda si el valor no cambió: escribir y salir sin tocar nada no
//     debe disparar una escritura ni una notificación.
//   - Si el guardado falla, el valor vuelve a lo que había. La celda no puede
//     quedarse mostrando algo que no está guardado.

import { el } from '../dom.js';

/**
 * @param valor       lo que hay ahora (string o número)
 * @param texto       cómo se ve cuando no se está editando
 * @param alGuardar   (nuevoValor) => Promise<void>. Si lanza, se revierte.
 * @param tipo        'text' | 'number'
 * @param sugerencias lista opcional para el datalist
 * @param aria        etiqueta accesible
 */
export function celdaEditable({ valor, texto, alGuardar, tipo = 'text', sugerencias, aria, paso, min }) {
  const contenedor = el('div.celda');

  const vista = el('button.celda-vista', {
    type: 'button',
    'aria-label': aria ? `${aria}: ${texto ?? valor}. Toca para editar` : undefined,
    texto: texto ?? String(valor ?? ''),
    onClick: () => editar(),
  });

  contenedor.append(vista);
  if (!texto && (valor === null || valor === undefined || valor === '')) {
    vista.classList.add('es-vacia');
    vista.textContent = '—';
  }

  function editar() {
    const input = el('input.celda-input', {
      type: tipo,
      valor: valor ?? '',
      step: paso,
      min,
      'aria-label': aria,
      autocomplete: 'off',
    });

    let cerrado = false;
    const lista = sugerencias?.length
      ? el(
          'datalist',
          { id: `lista-${Math.random().toString(36).slice(2, 8)}` },
          sugerencias.map((s) => el('option', { value: s })),
        )
      : null;
    if (lista) input.setAttribute('list', lista.id);

    const cerrar = (guardando) => {
      if (cerrado) return;
      cerrado = true;
      if (!guardando) contenedor.replaceChildren(vista);
    };

    const guardar = async () => {
      const nuevo = input.value;
      // Sin cambio no hay escritura: salir de una celda que no se tocó no debe
      // disparar un guardado ni una notificación.
      if (String(nuevo) === String(valor ?? '')) return cerrar(false);

      cerrar(true);
      contenedor.replaceChildren(el('span.celda-guardando', { texto: nuevo }));
      try {
        await alGuardar(nuevo);
      } catch {
        // Quien llama ya avisa del error; aquí solo hay que no dejar la celda
        // mostrando un valor que no llegó a guardarse.
        contenedor.replaceChildren(vista);
      }
    };

    input.addEventListener('blur', guardar);
    input.addEventListener('keydown', (evento) => {
      if (evento.key === 'Enter') {
        evento.preventDefault();
        input.blur();
      } else if (evento.key === 'Escape') {
        evento.preventDefault();
        input.value = valor ?? '';
        cerrar(false);
        vista.focus();
      }
    });

    contenedor.replaceChildren(input, ...(lista ? [lista] : []));
    input.focus();
    input.select?.();
  }

  return contenedor;
}
