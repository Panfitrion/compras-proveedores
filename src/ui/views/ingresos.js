// Ingresos del mes: un valor por mes, tres canales, todo dinero que ya entró.
//
// Se captura tocando la celda del monto, como en el catálogo. El mes elegido se
// guarda entre re-renders para no volver siempre al mes actual al guardar.

import { repo } from '../../data/repository.js';
import { CATEGORIAS_INGRESOS, totalIngresos } from '../../domain/finanzas.js';
import { mesActual } from '../../domain/purchases.js';
import { formatearDinero } from '../../domain/units.js';
import { celdaEditable } from '../components/celda.js';
import { selectorDeMes, totalDestacado } from '../components/mes.js';
import { crearTabla } from '../components/table.js';
import { notificarError } from '../components/toast.js';
import { el, vaciar } from '../dom.js';

const ETIQUETAS = { efectivo: 'Efectivo', tarjetas: 'Tarjetas', clientes: 'Clientes' };

let mesSel = null;

export async function vistaIngresos(contenedor, { alCambiar }) {
  if (!mesSel) mesSel = mesActual();
  const cuerpo = el('div');

  async function guardar(campo, valor) {
    const actual = (await repo.obtenerIngreso(mesSel)) ?? {};
    try {
      await repo.guardarIngreso({ ...actual, mes: mesSel, [campo]: valor });
      await pintar();
      alCambiar();
    } catch (error) {
      notificarError(error, 'No se pudo guardar el ingreso');
      throw error;
    }
  }

  async function pintar() {
    const registro = (await repo.obtenerIngreso(mesSel)) ?? {};
    vaciar(cuerpo).append(
      selectorDeMes(mesSel, (m) => {
        mesSel = m;
        pintar();
      }),
      crearTabla({
        filas: CATEGORIAS_INGRESOS.map((k) => ({ campo: k, etiqueta: ETIQUETAS[k], valor: registro[k] ?? 0 })),
        columnas: [
          { titulo: 'Concepto', valor: (f) => f.etiqueta },
          {
            titulo: 'Monto',
            alinear: 'derecha',
            valor: (f) =>
              celdaEditable({
                valor: f.valor,
                texto: formatearDinero(f.valor),
                tipo: 'number',
                paso: '0.01',
                min: '0',
                aria: `${f.etiqueta} de ingresos`,
                alGuardar: (v) => guardar(f.campo, v),
              }),
          },
        ],
      }),
      totalDestacado('Total de ingresos', totalIngresos(registro)),
    );
  }

  await pintar();

  contenedor.append(
    el('section.tarjeta', {}, [
      el('header.tarjeta-encabezado', {}, [el('h3', { texto: 'Ingresos del mes' })]),
      el('p.ayuda', { texto: 'Toca un monto para cambiarlo. Es dinero que ya entró.' }),
      cuerpo,
    ]),
  );
}
