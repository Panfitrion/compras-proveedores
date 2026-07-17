// Respaldo de datos.
//
// Los datos viven en el navegador: limpiar el historial se los lleva. El
// export/import es la red de seguridad contra eso, y de paso la forma de mover
// el catálogo a otra computadora mientras no exista un servidor.

import { repo } from '../../data/repository.js';
import { notificar, notificarError } from '../components/toast.js';
import { el } from '../dom.js';
import { datosDeEjemplo } from '../../data/seed.js';

export async function vistaDatos(contenedor, { alCambiar, irA }) {
  const exportar = el('button.boton-principal', {
    type: 'button',
    texto: 'Descargar respaldo',
    onClick: async () => {
      const datos = await repo.exportar();
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' }),
      );
      const fecha = new Date().toISOString().slice(0, 10);
      el('a', { href: url, download: `proveedores-${fecha}.json` }).click();
      URL.revokeObjectURL(url);
      notificar('Respaldo descargado', {
        detalle: `proveedores-${fecha}.json · guárdalo en un sitio seguro.`,
      });
    },
  });

  const archivo = el('input', {
    type: 'file',
    accept: 'application/json,.json',
    onChange: async (evento) => {
      const [file] = evento.target.files;
      if (!file) return;
      try {
        await repo.importar(JSON.parse(await file.text()));
        notificar('Datos restaurados', { detalle: `Desde ${file.name}` });
        alCambiar();
        irA('compras');
      } catch (error) {
        notificarError(error, 'No se pudo importar el archivo');
      } finally {
        // Sin esto, volver a elegir el mismo archivo no dispararía el evento.
        evento.target.value = '';
      }
    },
  });

  const ejemplo = el('button.boton-secundario', {
    type: 'button',
    texto: 'Cargar datos de ejemplo',
    onClick: async () => {
      await repo.importar(datosDeEjemplo());
      notificar('Datos de ejemplo cargados', {
        detalle: 'Dos proveedores con precios distintos y compras de dos meses.',
      });
      alCambiar();
      irA('compras');
    },
  });

  const borrar = el('button.boton-peligro', {
    type: 'button',
    texto: 'Borrar todo',
    onClick: async () => {
      if (borrar.dataset.armado !== 'si') {
        borrar.dataset.armado = 'si';
        borrar.textContent = 'Confirmar: borrar todo';
        setTimeout(() => {
          delete borrar.dataset.armado;
          borrar.textContent = 'Borrar todo';
        }, 4000);
        return;
      }
      delete borrar.dataset.armado;
      borrar.textContent = 'Borrar todo';
      await repo.vaciar();
      notificar('Todo borrado', { tipo: 'info', detalle: 'No queda ningún dato en este navegador.' });
      alCambiar();
    },
  });

  contenedor.append(
    el('section.tarjeta', {}, [
      el('header.tarjeta-encabezado', {}, [el('h3', { texto: 'Respaldo' })]),
      el('p.ayuda', {
        texto:
          'Tus datos se guardan en este navegador, en esta computadora. Si limpias el historial del navegador se borran. Descarga un respaldo de vez en cuando: ese archivo también sirve para llevarte el catálogo a otra computadora.',
      }),
      el('div.acciones-fila', {}, [
        exportar,
        el('label.boton-secundario', {}, ['Restaurar desde archivo', archivo]),
      ]),
    ]),
    el('section.tarjeta', {}, [
      el('header.tarjeta-encabezado', {}, [el('h3', { texto: 'Empezar de nuevo' })]),
      el('p.ayuda', {
        texto:
          'Los datos de ejemplo traen dos proveedores con precios distintos para probar la comparación. Ambas acciones reemplazan lo que tengas ahora.',
      }),
      el('div.acciones-fila', {}, [ejemplo, borrar]),
    ]),
  );
}
