// Agrupación de compras por mes.
//
// JS puro: no toca el DOM ni el almacenamiento, así que se prueba en Node.
//
// Las fechas se manejan siempre como texto 'YYYY-MM-DD' y nunca se convierten a
// Date. `new Date('2026-07-01')` se interpreta en UTC, así que en México esa
// compra caería el 30 de junio y el total del mes saldría mal. Cortar el texto
// no tiene zona horaria que equivocar.

export function mesDe(fecha) {
  return fecha.slice(0, 7);
}

/**
 * El mes en curso como 'YYYY-MM', leído del reloj local (no en UTC: en México
 * el día 1 a medianoche caería en el mes anterior si se usara toISOString).
 */
export function mesActual() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** '2026-07' con un salto de meses: mesVecino('2026-01', -1) -> '2025-12'. */
export function mesVecino(mes, salto) {
  const [anio, numero] = mes.split('-').map(Number);
  const total = (anio * 12 + (numero - 1)) + salto;
  const a = Math.floor(total / 12);
  const m = (total % 12) + 1;
  return `${a}-${String(m).padStart(2, '0')}`;
}

export function totalDeCompra(compra) {
  return compra.renglones.reduce((suma, r) => suma + r.precio, 0);
}

const NOMBRES_MES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

/** '2026-07' -> 'julio de 2026' */
export function nombreDeMes(mes) {
  const [anio, numero] = mes.split('-');
  return `${NOMBRES_MES[Number(numero) - 1]} de ${anio}`;
}

/** 'YYYY-MM-DD' -> '14 jul', sin construir un Date. */
export function formatearFecha(fecha) {
  const [, mes, dia] = fecha.split('-');
  return `${Number(dia)} ${NOMBRES_MES[Number(mes) - 1].slice(0, 3)}`;
}

/**
 * Agrupa las compras por mes, del más reciente al más antiguo.
 *
 * @param compras     Compra[]
 * @param proveedores Proveedor[] — para resolver el nombre en el desglose
 * @returns [{ mes, etiqueta, total, compras, porProveedor: [{ proveedor, total, compras }] }]
 */
export function comprasPorMes(compras, proveedores) {
  const proveedorPorId = new Map(proveedores.map((p) => [p.id, p]));
  const meses = new Map();

  for (const compra of compras) {
    const mes = mesDe(compra.fecha);
    if (!meses.has(mes)) meses.set(mes, []);
    meses.get(mes).push(compra);
  }

  return [...meses.entries()]
    // El texto 'YYYY-MM' ordena cronológicamente por sí solo.
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([mes, delMes]) => ({
      mes,
      etiqueta: nombreDeMes(mes),
      total: sumar(delMes.map(totalDeCompra)),
      compras: [...delMes].sort((a, b) => b.fecha.localeCompare(a.fecha)),
      porProveedor: desglosePorProveedor(delMes, proveedorPorId),
    }));
}

/**
 * Cuánto se le compró a cada proveedor en el mes, del que más se llevó al que
 * menos. Varias compras al mismo proveedor se suman en un solo renglón: la
 * pregunta es cuánto se le compró en el mes, no en cuántos tickets.
 */
function desglosePorProveedor(compras, proveedorPorId) {
  const porId = new Map();

  for (const compra of compras) {
    const actual = porId.get(compra.proveedorId) ?? { total: 0, compras: 0 };
    porId.set(compra.proveedorId, {
      total: actual.total + totalDeCompra(compra),
      compras: actual.compras + 1,
    });
  }

  return [...porId.entries()]
    .map(([proveedorId, datos]) => ({
      // Un proveedor borrado no debe hacer desaparecer el gasto del mes: el
      // dinero se gastó igual. Se muestra sin nombre en vez de omitirse.
      proveedor: proveedorPorId.get(proveedorId) ?? { id: proveedorId, nombre: 'Proveedor eliminado' },
      ...datos,
    }))
    .sort((a, b) => b.total - a.total);
}

/** Total de todo lo registrado, para el encabezado de la vista. */
export function totalGeneral(compras) {
  return sumar(compras.map(totalDeCompra));
}

function sumar(numeros) {
  return numeros.reduce((a, b) => a + b, 0);
}
