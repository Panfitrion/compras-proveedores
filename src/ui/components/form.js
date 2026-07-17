// Componente de formulario.
//
// Aquí vive la regla de "los inputs siempre vacíos al agregar algo". El
// formulario se limpia solo tras un alta exitosa, en lugar de dejar que cada
// vista se acuerde de hacerlo: ese olvido es exactamente donde este requisito
// se rompe cuando se agrega la quinta pantalla.
//
// En cambio, si el alta falla, los datos se conservan. Vaciar un formulario que
// acaba de dar error obligaría a recapturar todo para corregir una letra.

import { ErrorDeValidacion } from '../../data/repository.js';
import { el, vaciar } from '../dom.js';

/**
 * @param campos [{ nombre, etiqueta, tipo, opciones, placeholder, paso, min, ancho, onCambio }]
 * @param onEnviar (datos) => Promise<void> — si lanza ErrorDeValidacion, sus
 *        errores se pintan en los campos correspondientes.
 */
export function crearFormulario({ campos, textoEnvio = 'Agregar', onEnviar }) {
  const controles = new Map();
  const erroresDom = new Map();
  // Los contenedores de cada campo, para poder mostrarlos y ocultarlos por grupo.
  const camposDom = new Map();

  const mensajeGeneral = el('p.form-mensaje', { role: 'status' });
  const boton = el('button.boton-principal', { type: 'submit', texto: textoEnvio });

  const form = el('form.form', { novalidate: true }, [
    el(
      'div.form-campos',
      {},
      campos.map((campo) => construirCampo(campo, controles, erroresDom, camposDom)),
    ),
    el('div.form-acciones', {}, [boton, mensajeGeneral]),
  ]);

  function leerDatos() {
    return Object.fromEntries([...controles].map(([nombre, input]) => [nombre, input.value]));
  }

  function limpiarErrores() {
    for (const [nombre, nodo] of erroresDom) {
      nodo.textContent = '';
      controles.get(nombre).removeAttribute('aria-invalid');
    }
    mensajeGeneral.textContent = '';
    mensajeGeneral.className = 'form-mensaje';
  }

  function mostrarErrores(errores) {
    for (const [nombre, mensaje] of Object.entries(errores)) {
      const nodo = erroresDom.get(nombre);
      if (nodo) {
        nodo.textContent = mensaje;
        controles.get(nombre).setAttribute('aria-invalid', 'true');
      } else {
        mensajeGeneral.textContent = mensaje;
        mensajeGeneral.className = 'form-mensaje es-error';
      }
    }
    const primero = campos.find((c) => errores[c.nombre]);
    if (primero) controles.get(primero.nombre).focus();
  }

  function reset() {
    form.reset();
    // form.reset() devuelve los selects a su opción inicial, no a la vacía.
    for (const input of controles.values()) {
      if (input.tagName === 'SELECT') input.selectedIndex = 0;
    }
    limpiarErrores();
    for (const campo of campos) campo.onCambio?.(controles.get(campo.nombre).value, api);
  }

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    limpiarErrores();
    boton.disabled = true;

    try {
      await onEnviar(leerDatos());
      reset();
      mensajeGeneral.textContent = 'Agregado';
      mensajeGeneral.className = 'form-mensaje es-exito';
      controles.get(campos[0].nombre).focus();
    } catch (error) {
      if (error instanceof ErrorDeValidacion) {
        mostrarErrores(error.errores);
      } else {
        mensajeGeneral.textContent = error.message;
        mensajeGeneral.className = 'form-mensaje es-error';
      }
    } finally {
      boton.disabled = false;
    }
  });

  const api = {
    elemento: form,
    reset,
    /** Repuebla un select cuyas opciones dependen de otro campo. */
    actualizarOpciones(nombre, opciones) {
      const select = controles.get(nombre);
      if (!select) return;
      const previo = select.value;
      vaciar(select).append(...construirOpciones(select.dataset.vacio, opciones));
      select.value = opciones.some((o) => o.valor === previo) ? previo : '';
    },
    valor(nombre) {
      return controles.get(nombre)?.value ?? '';
    },
    /** Reescribe la etiqueta de un campo, para que diga la unidad real. */
    etiqueta(nombre, texto) {
      const nodo = camposDom.get(nombre)?.querySelector('label');
      if (nodo) nodo.textContent = texto;
    },
    /**
     * Repuebla las sugerencias de un campo de texto. A diferencia de
     * `actualizarOpciones`, esto NO cierra el campo: se puede seguir escribiendo
     * cualquier cosa que no esté en la lista.
     */
    sugerencias(nombre, valores) {
      const campo = camposDom.get(nombre);
      const lista = campo?.querySelector('datalist');
      if (!lista) return;
      vaciar(lista).append(...valores.map((v) => el('option', { value: v })));
    },
    /**
     * Muestra u oculta un grupo de campos. Los ocultos se vacían: si no, un
     * valor invisible viajaría al guardar y nadie entendería de dónde salió.
     */
    mostrarSi(grupo, visible) {
      for (const campo of campos) {
        if (campo.grupo !== grupo) continue;
        const nodo = camposDom.get(campo.nombre);
        if (!nodo) continue;
        nodo.hidden = !visible;
        if (!visible) {
          const control = controles.get(campo.nombre);
          if (control.tagName === 'SELECT') control.selectedIndex = 0;
          else control.value = '';
        }
      }
    },
  };

  for (const campo of campos) {
    if (!campo.onCambio) continue;
    const control = controles.get(campo.nombre);
    // En un <select>, 'change' salta al elegir. En un campo de texto no salta
    // hasta salir del campo, así que se escucha también 'input': si no, teclear
    // "saco" no revelaría los campos que dependen de ese valor hasta hacer clic
    // en otro sitio.
    const eventos = control.tagName === 'SELECT' ? ['change'] : ['change', 'input'];
    for (const evento of eventos) {
      control.addEventListener(evento, (e) => campo.onCambio(e.target.value, api));
    }
  }

  return api;
}

function construirCampo(campo, controles, erroresDom, camposDom) {
  const id = `campo-${campo.nombre}-${Math.random().toString(36).slice(2, 8)}`;
  const errorId = `${id}-error`;

  const input = construirControl(campo, id, errorId);
  const error = el('small.campo-error', { id: errorId, role: 'alert' });
  const sugerencias = construirSugerencias(campo, id);
  if (sugerencias) input.setAttribute('list', sugerencias.id);

  const contenedor = el(`div.campo${campo.ancho === 'completo' ? '.campo-completo' : ''}`, {}, [
    el('label', { for: id, texto: campo.etiqueta }),
    input,
    sugerencias,
    error,
  ]);

  controles.set(campo.nombre, input);
  erroresDom.set(campo.nombre, error);
  camposDom.set(campo.nombre, contenedor);

  return contenedor;
}

function construirControl(campo, id, errorId) {
  const comunes = { id, name: campo.nombre, 'aria-describedby': errorId };

  if (campo.tipo === 'select') {
    const select = el('select', { ...comunes, dataset: { vacio: campo.placeholder ?? 'Elige…' } });
    select.append(...construirOpciones(campo.placeholder ?? 'Elige…', campo.opciones ?? []));
    return select;
  }

  if (campo.tipo === 'textarea') {
    return el('textarea', { ...comunes, rows: 2, placeholder: campo.placeholder ?? '' });
  }

  const input = el('input', {
    ...comunes,
    type: campo.tipo ?? 'text',
    placeholder: campo.placeholder ?? '',
    step: campo.paso,
    min: campo.min,
    autocomplete: 'off',
  });

  return input;
}

/**
 * `sugerencias` ofrece valores frecuentes SIN cerrar el campo: se puede escribir
 * cualquier otra cosa. Es lo contrario de un desplegable, que solo deja elegir
 * de una lista fija.
 *
 * El <datalist> va al lado del <input>, no dentro: un input no admite hijos.
 */
function construirSugerencias(campo, id) {
  // Se comprueba que EXISTA la propiedad, no que tenga elementos: un campo que
  // arranca con la lista vacía y se puebla luego (los proveedores) necesita su
  // <datalist> desde el principio.
  if (!campo.sugerencias) return null;
  return el(
    'datalist',
    { id: `${id}-lista` },
    campo.sugerencias.map((v) => el('option', { value: v })),
  );
}

function construirOpciones(textoVacio, opciones) {
  return [
    el('option', { value: '', texto: textoVacio }),
    ...opciones.map((o) => el('option', { value: o.valor, texto: o.etiqueta })),
  ];
}
