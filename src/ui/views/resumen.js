// Resumen del mes: cuánto fue de compras, cuánto de servicios y cuánto de
// ingresos. Tres bloques INDEPENDIENTES: nunca se restan ni se cruzan entre sí.
// Es lo que pidió el usuario —saber cuánto fue cada cosa, no el saldo— y por eso
// aquí no hay ninguna operación entre categorías.
//
// Es solo lectura: la captura vive en las vistas de Ingresos y Servicios y en el
// registro de Compras.

import { repo } from '../../data/repository.js';
import {
  CATEGORIAS_INGRESOS,
  CATEGORIAS_SERVICIOS,
  rentaTarjeta,
  totalIngresos,
  totalServicios,
} from '../../domain/finanzas.js';
import { comprasPorMes, mesActual } from '../../domain/purchases.js';
import { formatearDinero } from '../../domain/units.js';
import { selectorDeMes } from '../components/mes.js';
import { crearTabla } from '../components/table.js';
import { el, estadoVacio, vaciar } from '../dom.js';

const ETIQUETAS_INGRESOS = { efectivo: 'Efectivo', tarjetas: 'Tarjetas', clientes: 'Clientes' };
const ETIQUETAS_SERVICIOS = {
  agua: 'Agua',
  luz: 'Luz',
  pension: 'Pensión',
  basura: 'Basura',
  limpieza: 'Limpieza',
};

let mesSel = null;

export async function vistaResumen(contenedor) {
  if (!mesSel) mesSel = mesActual();
  const cuerpo = el('div');

  async function pintar() {
    const [compras, proveedores, ingreso, servicio] = await Promise.all([
      repo.listarCompras(),
      repo.listarProveedores(),
      repo.obtenerIngreso(mesSel),
      repo.obtenerServicios(mesSel),
    ]);
    const mesCompras = comprasPorMes(compras, proveedores).find((m) => m.mes === mesSel);
    const totalCompras = mesCompras?.total ?? 0;

    vaciar(cuerpo).append(
      selectorDeMes(mesSel, (m) => {
        mesSel = m;
        pintar();
      }),
      // Los tres números, uno al lado del otro. Sin restas: solo "cuánto fue".
      el('section.resumen', {}, [
        tile('Compras', totalCompras),
        tile('Servicios', totalServicios(servicio)),
        tile('Ingresos', totalIngresos(ingreso)),
      ]),
      bloqueCompras(mesCompras),
      bloqueServicios(servicio),
      bloqueIngresos(ingreso),
    );
  }

  await pintar();

  contenedor.append(
    el('section.tarjeta', {}, [
      el('header.tarjeta-encabezado', {}, [el('h3', { texto: 'Resumen del mes' })]),
      el('p.ayuda', { texto: 'Cuánto fue de cada cosa. Cada bloque va por su lado.' }),
      cuerpo,
    ]),
  );
}

function tile(etiqueta, monto) {
  return el('article.dato', {}, [
    el('span.dato-etiqueta', { texto: etiqueta }),
    el('strong.dato-valor', { texto: formatearDinero(monto) }),
  ]);
}

function bloque(titulo, contenido) {
  return el('section.tarjeta', {}, [
    el('header.tarjeta-encabezado', {}, [el('h3', { texto: titulo })]),
    contenido,
  ]);
}

function tablaConceptoMonto(filas) {
  return crearTabla({
    filas,
    columnas: [
      { titulo: 'Concepto', valor: (f) => f.etiqueta },
      { titulo: 'Monto', alinear: 'derecha', valor: (f) => formatearDinero(f.monto) },
    ],
  });
}

function bloqueCompras(mesCompras) {
  if (!mesCompras || mesCompras.porProveedor.length === 0) {
    return bloque('Compras', estadoVacio('Sin compras este mes.'));
  }
  return bloque(
    'Compras',
    crearTabla({
      filas: mesCompras.porProveedor,
      columnas: [
        { titulo: 'Proveedor', valor: (f) => f.proveedor.nombre },
        { titulo: 'Compras', alinear: 'derecha', valor: (f) => String(f.compras) },
        { titulo: 'Total', alinear: 'derecha', valor: (f) => formatearDinero(f.total) },
      ],
    }),
  );
}

function bloqueServicios(servicio) {
  const filas = CATEGORIAS_SERVICIOS.map((k) => ({
    etiqueta: ETIQUETAS_SERVICIOS[k],
    monto: servicio?.[k] ?? 0,
  }));
  const renta = servicio?.renta ?? { total: 0, efectivo: 0 };
  filas.push({ etiqueta: 'Renta', monto: renta.total });

  const detalleRenta =
    renta.total > 0
      ? el('p.ayuda', {
          texto: `Renta: ${formatearDinero(renta.efectivo)} en efectivo · ${formatearDinero(rentaTarjeta(renta.total, renta.efectivo))} en tarjeta.`,
        })
      : null;

  return bloque('Servicios', el('div', {}, [tablaConceptoMonto(filas), detalleRenta]));
}

function bloqueIngresos(ingreso) {
  const filas = CATEGORIAS_INGRESOS.map((k) => ({
    etiqueta: ETIQUETAS_INGRESOS[k],
    monto: ingreso?.[k] ?? 0,
  }));
  return bloque('Ingresos', tablaConceptoMonto(filas));
}
