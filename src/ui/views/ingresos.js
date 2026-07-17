// Ingresos del mes: un valor por mes, tres canales, todo dinero que ya entró.
//
// El mes lo manda la barra lateral (ctx.mes), uno solo para toda la app. Se
// captura tocando la celda del monto, como en el catálogo.

import { repo } from '../../data/repository.js';
import { CATEGORIAS_INGRESOS, totalIngresos } from '../../domain/finanzas.js';
import { formatearDinero } from '../../domain/units.js';
import { celdaEditable } from '../components/celda.js';
import { totalDestacado } from '../components/mes.js';
import { crearTabla } from '../components/table.js';
import { notificarError } from '../components/toast.js';
import { el } from '../dom.js';

const ETIQUETAS = { efectivo: 'Efectivo', tarjetas: 'Tarjetas', clientes: 'Clientes' };

export async function vistaIngresos(contenedor, { alCambiar, mes }) {
  const registro = (await repo.obtenerIngreso(mes)) ?? {};

  async function guardar(campo, valor) {
    const actual = (await repo.obtenerIngreso(mes)) ?? {};
    try {
      await repo.guardarIngreso({ ...actual, mes, [campo]: valor });
      alCambiar();
    } catch (error) {
      notificarError(error, 'No se pudo guardar el ingreso');
      throw error;
    }
  }

  contenedor.append(
    el('section.tarjeta', {}, [
      el('header.tarjeta-encabezado', {}, [el('h3', { texto: 'Ingresos del mes' })]),
      el('p.ayuda', { texto: 'Toca un monto para cambiarlo. Es dinero que ya entró.' }),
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
    ]),
  );
}
