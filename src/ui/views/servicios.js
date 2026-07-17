// Gastos de servicios del mes: cinco fijos y la renta.
//
// La renta se paga parte en efectivo y el resto en tarjeta. Se escriben el total
// y el efectivo; la tarjeta se calcula y se muestra, no se captura ni se guarda:
// un dato derivado que se guardara quedaría desfasado en cuanto cambiara
// cualquiera de los otros dos. Un mes nuevo hereda el total del mes anterior.

import { repo } from '../../data/repository.js';
import {
  CATEGORIAS_SERVICIOS,
  rentaHeredada,
  rentaTarjeta,
  totalServicios,
} from '../../domain/finanzas.js';
import { mesActual } from '../../domain/purchases.js';
import { formatearDinero } from '../../domain/units.js';
import { celdaEditable } from '../components/celda.js';
import { selectorDeMes, totalDestacado } from '../components/mes.js';
import { crearTabla } from '../components/table.js';
import { notificarError } from '../components/toast.js';
import { el, vaciar } from '../dom.js';

const ETIQUETAS = {
  agua: 'Agua',
  luz: 'Luz',
  pension: 'Pensión',
  basura: 'Basura',
  limpieza: 'Limpieza',
};

let mesSel = null;

export async function vistaServicios(contenedor, { alCambiar }) {
  if (!mesSel) mesSel = mesActual();
  const cuerpo = el('div');

  /**
   * Lee el registro del mes con la renta siempre presente. Un mes sin registro
   * hereda el total de renta del mes anterior más reciente que lo tenga: así no
   * hay que reescribir la renta cada mes, y ningún importe concreto vive en el
   * código. Sin ningún mes previo, arranca en 0.
   */
  async function registroDelMes() {
    const guardado = await repo.obtenerServicios(mesSel);
    if (guardado) return { renta: { total: 0, efectivo: 0 }, ...guardado };

    const heredada = rentaHeredada(await repo.listarServicios(), mesSel);
    return { renta: { total: heredada, efectivo: 0 } };
  }

  async function guardar(cambios) {
    const actual = await registroDelMes();
    try {
      await repo.guardarServicios({ ...actual, ...cambios, mes: mesSel });
      await pintar();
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

  async function pintar() {
    const registro = await registroDelMes();
    const renta = registro.renta;

    const filas = CATEGORIAS_SERVICIOS.map((k) => ({
      etiqueta: ETIQUETAS[k],
      monto: celdaMonto(registro[k] ?? 0, `${ETIQUETAS[k]}`, (v) => guardar({ [k]: v })),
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

    vaciar(cuerpo).append(
      selectorDeMes(mesSel, (m) => {
        mesSel = m;
        pintar();
      }),
      crearTabla({
        filas,
        columnas: [
          { titulo: 'Servicio', valor: (f) => f.etiqueta },
          { titulo: 'Monto', alinear: 'derecha', valor: (f) => f.monto },
        ],
      }),
      totalDestacado('Total de servicios', totalServicios(registro)),
    );
  }

  await pintar();

  contenedor.append(
    el('section.tarjeta', {}, [
      el('header.tarjeta-encabezado', {}, [el('h3', { texto: 'Servicios del mes' })]),
      el('p.ayuda', {
        texto:
          'Toca un monto para cambiarlo. En la renta, escribe el total y el efectivo; la tarjeta se calcula sola.',
      }),
      cuerpo,
    ]),
  );
}
