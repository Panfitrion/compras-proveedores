// Unidades del dominio.
//
// La idea central: cada producto declara CÓMO SE CUENTA, y eso no es lo mismo
// que cómo se mide ni que cómo lo vende el proveedor.
//
//   Harina    -> se cuenta por 'saco'; un saco equivale a 25 kg.
//   Sal       -> se cuenta por 'kg'.
//
// El saco es la unidad de compra: es lo que se teclea al capturar ("3 sacos").
// La equivalencia es opcional y solo sirve para una cosa: poder decir además el
// precio por kilo. Si no se sabe cuánto pesa un saco, no se inventa.

/**
 * Las únicas unidades que la app sabe convertir entre sí. Todo lo demás
 * ('saco', 'bolsa', 'caja', 'costal'...) es una palabra para contar y su
 * significado solo lo da la equivalencia.
 */
export const MEDIBLES = ['kg', 'gr', 'lt', 'pieza'];

/**
 * Las unidades que YA SON una medida: contar en kg es medir en kg, y declarar
 * que "1 kg equivale a 1 kg" sería ruido.
 *
 * 'pieza' queda fuera a propósito, aunque sea medible. Una pieza de queso crema
 * pesa 1.9 kg: se cuenta por piezas Y tiene sentido saber su peso. Si 'pieza'
 * estuviera aquí, ese caso no se podría expresar.
 */
export const AUTOMEDIBLES = ['kg', 'gr', 'lt'];

export function esAutomedible(unidad) {
  return AUTOMEDIBLES.includes(unidad);
}

/** Sugerencias del campo "lo cuento por". No es una lista cerrada. */
export const SUGERENCIAS_CUENTA = ['kg', 'gr', 'lt', 'pieza', 'saco', 'bolsa', 'caja', 'bote'];

const A_BASE = { kg: 1, gr: 0.001, lt: 1, pieza: 1 };
const BASE_DE = { kg: 'kg', gr: 'kg', lt: 'lt', pieza: 'pieza' };

export function esMedible(unidad) {
  return MEDIBLES.includes(unidad);
}

/** La unidad en la que se comparan precios: gr y kg comparten 'kg'. */
export function unidadBaseDe(unidad) {
  return BASE_DE[unidad] ?? null;
}

/** Cantidad expresada en la unidad base de su familia: 500 gr -> 0.5 (kg). */
export function aCantidadBase(cantidad, unidad) {
  const factor = A_BASE[unidad];
  if (factor === undefined) throw new Error(`Unidad desconocida: ${unidad}`);
  return cantidad * factor;
}

/**
 * Cuánto vale UNA unidad de compra en unidades base, o null si no hay forma de
 * saberlo.
 *
 * Devolver null es lo importante: un producto contado por 'saco' sin
 * equivalencia declarada NO tiene precio por kilo, y suponerle un peso sería
 * inventar dinero. Quien lo pinte, que se calle.
 */
export function baseDeUnaUnidad(producto) {
  const { equivale, cuenta } = producto;

  if (!equivale) {
    return esMedible(cuenta) ? aCantidadBase(1, cuenta) : null;
  }

  // Dos saltos: "1 paquete = 24 piezas, y cada pieza pesa 450 gr". El usuario
  // conoce el dato así; que la multiplicación (24 x 450 gr = 10.8 kg) la haga la
  // máquina es justamente el motivo de que exista este eslabón.
  if (equivale.cada) {
    return equivale.cantidad * aCantidadBase(equivale.cada.cantidad, equivale.cada.unidad);
  }

  // Un salto: "1 saco = 25 kg". La equivalencia declarada manda siempre, aunque
  // `cuenta` sea de por sí una unidad medible (una pieza de queso pesa 1.9 kg).
  return aCantidadBase(equivale.cantidad, equivale.unidad);
}

/** La unidad en la que se expresa el precio por unidad base: kg, lt, pieza. */
export function baseDe(producto) {
  const { equivale, cuenta } = producto;
  if (!equivale) return esMedible(cuenta) ? unidadBaseDe(cuenta) : null;
  if (equivale.cada) return unidadBaseDe(equivale.cada.unidad);
  return unidadBaseDe(equivale.unidad);
}

/**
 * Cuántas piezas trae una unidad de compra, o null si no aplica.
 *
 * Existe porque el dato está ahí: si un paquete trae 24 piezas, decirlo es
 * gratis. No hace falta para el precio por kilo, pero sí para poder escribir
 * "1 paquete = 24 piezas de 450 gr" en pantalla.
 */
export function piezasPorUnidad(producto) {
  const { equivale } = producto;
  return equivale?.cada ? equivale.cantidad : null;
}

/**
 * El precio por unidad base (por kg, por lt...), o null si el producto no
 * declara equivalencia.
 *
 * @param precio lo que cuesta UNA unidad de compra (un saco)
 */
export function precioPorBase(producto, precio) {
  const base = baseDeUnaUnidad(producto);
  if (base === null || base <= 0) return null;
  return precio / base;
}

/**
 * "1 saco" / "3 sacos". Pluraliza a la española: si la palabra acaba en vocal se
 * le añade una 's'; si acaba en consonante, 'es'. Las medibles (kg, lt) son
 * símbolos y no se pluralizan nunca.
 */
export function nombreDeUnidad(cuenta, cantidad = 1) {
  // kg, gr y lt son SÍMBOLOS y no se pluralizan ("50 kg", nunca "50 kgs").
  // 'pieza' no está aquí: es una palabra española normal y hace "3 piezas".
  if (esAutomedible(cuenta)) return cuenta;
  if (cantidad === 1) return cuenta;
  return /[aeiou]$/i.test(cuenta) ? `${cuenta}s` : `${cuenta}es`;
}

/** "3 sacos" / "50 kg" */
export function formatearCantidad(cantidad, cuenta) {
  return `${formatearNumero(cantidad)} ${nombreDeUnidad(cuenta, cantidad)}`;
}

/**
 * Texto de la equivalencia tal como la conoce el usuario, no como la calcula la
 * app: "1 paquete = 24 piezas de 450 gr", no "1 paquete = 10.8 kg". Devuelve ''
 * si no hay equivalencia.
 */
export function formatearEquivalencia(producto) {
  const { equivale, cuenta } = producto;
  if (!equivale) return '';

  const primero = `1 ${cuenta} = ${formatearNumero(equivale.cantidad)} ${nombreDeUnidad(equivale.unidad, equivale.cantidad)}`;
  if (!equivale.cada) return primero;
  return `${primero} de ${formatearNumero(equivale.cada.cantidad)} ${equivale.cada.unidad}`;
}

export function formatearNumero(n) {
  return Number(n.toFixed(3)).toLocaleString('es-MX');
}

export function formatearDinero(n) {
  return n.toLocaleString('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
