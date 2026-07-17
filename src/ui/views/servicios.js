// Gastos de servicios del mes: cinco fijos y la renta.
//
// El mes lo manda la barra lateral (ctx.mes). La renta se paga parte en efectivo
// y el resto en tarjeta: se escriben el total y el efectivo, y la tarjeta se
// calcula y se muestra, no se captura ni se guarda (un derivado guardado quedaría
// desfasado). Un mes nuevo hereda el total de renta del mes anterior.

import { repo } from '../../data/repository.js';
import {
  CATEGORIAS_SERVICIOS,
  rentaHeredada,
  rentaTarjeta,
  totalServicios,
} from '../../domain/finanzas.js';
import { formatearDinero } from '../../domain/units.js';
import { celdaEditable } from '../components/celda.js';
import { totalDestacado } from '../components/mes.js';
import { crearTabla } from '../components/table.js';
import { notificarError } from '../components/toast.js';
import { el } from '../dom.js';

const ETIQUETAS = {
  agua: 'Agua',
  luz: 'Luz',
  pension: 'Pensión',
  basura: 'Basura',
  limpieza: 'Limpieza',
};

export async function vistaServicios(contenedor, { alCambiar, mes }) {
  const registro = await registroDelMes(mes);
  const renta = registro.renta;

  async function guardar(cambios) {
    const actual = await registroDelMes(mes);
    try {
      await repo.guardarServicios({ ...actual, ...cambios, mes });
      alCambiar();
    } catch (error) {
      notificarError(error, 'No se pudo guardar el servicio');
      throw error;
    }
  }

  function celdaMonto(valor, aria, alGuardar) {
    return celdaEditable({
      valor,
      texto: formatearDinero(valor),
      tipo: 'number',
      paso: '0.01',
      min: '0',
      aria,
      alGuardar,
    });
  }

  const filas = CATEGORIAS_SERVICIOS.map((k) => ({
    etiqueta: ETIQUETAS[k],
    monto: celdaMonto(registro[k] ?? 0, ETIQUETAS[k], (v) => guardar({ [k]: v })),
  }));

  filas.push(
    {
      etiqueta: 'Renta',
      monto: celdaMonto(renta.total, 'Renta (total del mes)', (v) =>
        guardar({ renta: { ...renta, total: v } }),
      ),
    },
    {
      etiqueta: el('span.sub', { texto: 'En efectivo' }),
      monto: celdaMonto(renta.efectivo, 'Renta pagada en efectivo', (v) =>
        guardar({ renta: { ...renta, efectivo: v } }),
      ),
    },
    {
      etiqueta: el('span.sub', { texto: 'En tarjeta (calculado)' }),
      monto: el('span.tenue', { texto: formatearDinero(rentaTarjeta(renta.total, renta.efectivo)) }),
    },
  );

  contenedor.append(
    el('section.tarjeta', {}, [
      el('header.tarjeta-encabezado', {}, [el('h3', { texto: 'Servicios del mes' })]),
      el('p.ayuda', {
        texto:
          'Toca un monto para cambiarlo. En la renta, escribe el total y el efectivo; la tarjeta se calcula sola.',
      }),
      crearTabla({
        filas,
        columnas: [
          { titulo: 'Servicio', valor: (f) => f.etiqueta },
          { titulo: 'Monto', alinear: 'derecha', valor: (f) => f.monto },
        ],
      }),
      totalDestacado('Total de servicios', totalServicios(registro)),
    ]),
  );
}

/**
 * El registro del mes con la renta siempre presente. Un mes sin registro hereda
 * el total de renta del mes anterior más reciente (así no se reescribe cada mes
 * ni vive ningún importe en el código). Sin ninguno previo, arranca en 0.
 */
async function registroDelMes(mes) {
  const guardado = await repo.obtenerServicios(mes);
  if (guardado) return { renta: { total: 0, efectivo: 0 }, ...guardado };

  const heredada = rentaHeredada(await repo.listarServicios(), mes);
  return { renta: { total: heredada, efectivo: 0 } };
}
