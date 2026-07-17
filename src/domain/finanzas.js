// Cálculos de ingresos y gastos de servicios del mes. JS puro: sin DOM ni
// almacenamiento, así que se prueba en Node.
//
// Regla del resumen del mes: las categorías NUNCA se cruzan entre sí. No hay
// "neto" ni restas entre compras, servicios e ingresos. Solo se suma DENTRO de
// cada una. Es lo que pidió el usuario: saber cuánto fue cada cosa, no el saldo.

export const CATEGORIAS_INGRESOS = ['efectivo', 'tarjetas', 'clientes'];
export const CATEGORIAS_SERVICIOS = ['agua', 'luz', 'pension', 'basura', 'limpieza'];

/** Un valor faltante, vacío o no numérico cuenta como 0, no rompe la suma. */
export function aNumero(valor) {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : 0;
  const limpio = String(valor ?? '').replace(/,/g, '').trim();
  if (limpio === '') return 0;
  const n = Number(limpio);
  return Number.isFinite(n) ? n : 0;
}

/** Total de ingresos del mes: efectivo + tarjetas + clientes. */
export function totalIngresos(ingreso) {
  return CATEGORIAS_INGRESOS.reduce((suma, k) => suma + aNumero(ingreso?.[k]), 0);
}

/**
 * La renta se paga parte en efectivo y el resto en tarjeta. Se entra el
 * efectivo y esto calcula la tarjeta. Nunca negativa: si el efectivo supera la
 * renta (un error de captura), la tarjeta es 0 y la validación avisa aparte.
 */
export function rentaTarjeta(total, efectivo) {
  return Math.max(0, aNumero(total) - aNumero(efectivo));
}

/**
 * Total de servicios del mes: los cinco fijos más la renta COMPLETA. La renta
 * cuenta por su total; el reparto efectivo/tarjeta solo dice cómo se pagó, no
 * cambia cuánto se gastó.
 */
export function totalServicios(gasto) {
  const fijos = CATEGORIAS_SERVICIOS.reduce((suma, k) => suma + aNumero(gasto?.[k]), 0);
  return fijos + aNumero(gasto?.renta?.total);
}

/**
 * Con qué total de renta arranca un mes que aún no tiene registro: el del mes
 * anterior más reciente que lo tenga. Así no hay que reescribir la renta cada
 * mes ni fijar ningún importe en el código. Sin ningún mes previo, 0.
 */
export function rentaHeredada(servicios, mes) {
  const previos = servicios
    .filter((s) => s.mes < mes && aNumero(s.renta?.total) > 0)
    .sort((a, b) => b.mes.localeCompare(a.mes));
  return aNumero(previos[0]?.renta?.total);
}
