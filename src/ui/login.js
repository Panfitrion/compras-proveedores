// La puerta: entrar es cargar tu respaldo.
//
// No es seguridad —cualquiera con el archivo entra igual— sino identidad: tu
// respaldo ES tu negocio, y cargarlo es la forma de traerlo. Como toda vista,
// habla con el repositorio y nunca con el almacenamiento del navegador.
//
// Dos caminos, y son los únicos:
//   1. Cargar el respaldo. El camino normal.
//   2. Entrar con lo de este navegador. Sirve para la primera vez (aún no hay
//      archivo) y para cuando se perdió: en ambos casos se entra con lo que ya
//      hay aquí y se guarda para crear/actualizar el archivo. No es un bypass:
//      es la recuperación, porque los datos reales viven en este navegador y
//      dejar el archivo como única llave encerraría al usuario fuera de ellos.

import { repo } from '../data/repository.js';
import { navegadorEsMasNuevo } from '../domain/respaldo.js';
import { notificarError } from './components/toast.js';
import { el, vaciar } from './dom.js';

/**
 * @param onEntrar (baseSesion) => void — baseSesion es el `exportadoEn` del
 *        archivo con el que se entró (el punto contra el que se mide si hay
 *        cambios sin guardar), o null si se entró con lo del navegador.
 */
export async function pantallaLogin(contenedor, { onEntrar }) {
  const mensaje = el('div');

  async function cargarArchivo(file) {
    let datos;
    try {
      datos = JSON.parse(await file.text());
    } catch {
      notificarError(new Error('El archivo no se pudo leer'), 'No parece un respaldo válido');
      return;
    }

    const ultimoCambio = await repo.ultimoCambio();
    if (navegadorEsMasNuevo(ultimoCambio, datos.exportadoEn)) {
      pedirConfirmacion(datos, ultimoCambio);
      return;
    }
    await entrarConArchivo(datos);
  }

  async function entrarConArchivo(datos) {
    try {
      await repo.importar(datos);
    } catch (error) {
      notificarError(error, 'No se pudo cargar el respaldo');
      return;
    }
    onEntrar(datos.exportadoEn ?? null);
  }

  /**
   * El navegador tiene trabajo más reciente que el archivo. Cargar pisaría lo
   * nuevo, así que nunca se hace en silencio: se pregunta.
   */
  function pedirConfirmacion(datos, ultimoCambio) {
    vaciar(mensaje).append(
      el('div.portada-aviso', { role: 'alertdialog', 'aria-label': 'Confirmar carga' }, [
        el('p', {
          texto:
            'Lo que hay en este navegador es más reciente que este archivo. Si lo cargas, pierdes lo más nuevo.',
        }),
        el('p.portada-fechas', {
          texto: `Navegador: ${fecha(ultimoCambio)} · Archivo: ${fecha(datos.exportadoEn)}`,
        }),
        el('div.portada-botones', {}, [
          el('button.boton-secundario', {
            type: 'button',
            texto: 'Entrar con lo del navegador',
            onClick: () => onEntrar(null),
          }),
          el('button.boton-peligro', {
            type: 'button',
            texto: 'Cargar el archivo de todos modos',
            onClick: () => entrarConArchivo(datos),
          }),
        ]),
      ]),
    );
  }

  const archivo = el('input.portada-archivo', {
    type: 'file',
    accept: 'application/json,.json',
    'aria-hidden': 'true',
    tabindex: '-1',
    onChange: (evento) => {
      const [file] = evento.target.files;
      if (file) cargarArchivo(file);
      evento.target.value = '';
    },
  });

  // Un <button> de verdad (enfocable con teclado) dispara el selector oculto.
  // Un <label> no entra en el orden de tabulación: quien navega con teclado no
  // podría entrar, y esta es la única puerta.
  const entrarBtn = el('button.boton-principal.portada-entrar', {
    type: 'button',
    texto: 'Cargar mi respaldo',
    onClick: () => archivo.click(),
  });

  contenedor.append(
    el('div.portada', {}, [
      el('div.portada-tarjeta', {}, [
        el('div.portada-marca', {}, [
          el('h1', { texto: 'Compras' }),
          el('p', { texto: 'y proveedores' }),
        ]),
        el('p.portada-ayuda', { texto: 'Para entrar, carga tu respaldo.' }),
        entrarBtn,
        archivo,
        mensaje,
        el('button.portada-recuperar', {
          type: 'button',
          texto: '¿Primera vez o perdiste tu archivo? Entrar con lo de este navegador',
          onClick: () => onEntrar(null),
        }),
      ]),
    ]),
  );
}

function fecha(iso) {
  if (!iso) return 'sin fecha';
  try {
    return new Date(iso).toLocaleString('es-MX', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'sin fecha';
  }
}
