// Datos de ejemplo, en el formato exacto que produce `repo.exportar()` para que
// se carguen por la misma puerta que un respaldo.
//
// Están armados para enseñar lo que la app sabe hacer:
//   - La harina se cuenta por SACO (y un saco son 25 kg), así que el ejemplo
//     muestra la unidad de compra, que es el concepto menos obvio.
//   - Dos proveedores venden harina a distinto precio, para que la insignia
//     "mejor" de Precios tenga algo que marcar.
//   - Hay compras en dos meses, para que el historial no salga vacío.

const ahora = () => new Date().toISOString();

/**
 * Fecha 'YYYY-MM-DD' a N meses del actual, para que el ejemplo siempre caiga en
 * el mes en curso y el anterior sin importar cuándo se cargue.
 *
 * Se arma con los getters locales (no con toISOString, que pasa a UTC) para que
 * el día no se recorra al mes anterior en husos al oeste de Greenwich.
 */
function fechaRelativa(mesesAtras, dia) {
  const hoy = new Date();
  const d = new Date(hoy.getFullYear(), hoy.getMonth() - mesesAtras, dia);
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  return `${d.getFullYear()}-${mes}-${String(d.getDate()).padStart(2, '0')}`;
}

export function datosDeEjemplo() {
  const proveedores = [
    { id: 'sd-prov-a', nombre: 'Distribuidora del Norte', contacto: '55 1234 5678', notas: 'Entrega los martes', creadoEn: ahora() },
    { id: 'sd-prov-b', nombre: 'Abarrotes El Sol', contacto: 'ventas@elsol.mx', notas: '', creadoEn: ahora() },
  ];

  const productos = [
    // Se cuenta por saco: es el caso que motivó la unidad de compra. Al capturar
    // se teclea "3" y la app entiende 3 sacos, no 3 kilos.
    { id: 'sd-harina', nombre: 'Harina', cuenta: 'saco', equivale: { cantidad: 25, unidad: 'kg' }, creadoEn: ahora() },
    { id: 'sd-aceite', nombre: 'Aceite', cuenta: 'lt', equivale: null, creadoEn: ahora() },
    { id: 'sd-huevo', nombre: 'Huevo', cuenta: 'pieza', equivale: null, creadoEn: ahora() },
    // Sin equivalencia declarada: la app no puede dar su precio por kilo, y por
    // eso no lo muestra en vez de inventarlo.
    { id: 'sd-levadura', nombre: 'Levadura', cuenta: 'caja', equivale: null, creadoEn: ahora() },
  ];

  // El precio es el de UNA unidad de compra: un saco, un litro, una pieza.
  const ofertas = [
    // Harina: el saco del Norte ($250) le gana al del Sol ($280).
    { id: 'sd-o1', proveedorId: 'sd-prov-a', productoId: 'sd-harina', precio: 250, creadoEn: ahora() },
    { id: 'sd-o2', proveedorId: 'sd-prov-b', productoId: 'sd-harina', precio: 280, creadoEn: ahora() },
    // Aceite: aquí gana el Sol.
    { id: 'sd-o3', proveedorId: 'sd-prov-a', productoId: 'sd-aceite', precio: 40, creadoEn: ahora() },
    { id: 'sd-o4', proveedorId: 'sd-prov-b', productoId: 'sd-aceite', precio: 37, creadoEn: ahora() },
    // Huevo: solo el Sol lo vende.
    { id: 'sd-o5', proveedorId: 'sd-prov-b', productoId: 'sd-huevo', precio: 3, creadoEn: ahora() },
    { id: 'sd-o6', proveedorId: 'sd-prov-a', productoId: 'sd-levadura', precio: 180, creadoEn: ahora() },
  ];

  // Compras repartidas en dos meses y entre ambos proveedores, para que la vista
  // mensual tenga un desglose real que mostrar desde el primer momento.
  const compras = [
    {
      id: 'sd-c1',
      fecha: fechaRelativa(1, 8),
      proveedorId: 'sd-prov-a',
      notas: 'Pedido de inicio de mes',
      renglones: [
        { productoId: 'sd-harina', cantidad: 2, unidad: 'saco', precio: 932 },
        { productoId: 'sd-levadura', cantidad: 2, unidad: 'caja', precio: 360 },
      ],
      creadoEn: ahora(),
    },
    {
      id: 'sd-c2',
      fecha: fechaRelativa(1, 22),
      proveedorId: 'sd-prov-b',
      notas: '',
      renglones: [
        { productoId: 'sd-aceite', cantidad: 20, unidad: 'lt', precio: 740 },
        { productoId: 'sd-huevo', cantidad: 360, unidad: 'pieza', precio: 1080 },
      ],
      creadoEn: ahora(),
    },
    {
      id: 'sd-c3',
      fecha: fechaRelativa(0, 3),
      proveedorId: 'sd-prov-a',
      notas: '',
      renglones: [{ productoId: 'sd-harina', cantidad: 3, unidad: 'saco', precio: 1398 }],
      creadoEn: ahora(),
    },
    {
      id: 'sd-c4',
      fecha: fechaRelativa(0, 11),
      proveedorId: 'sd-prov-b',
      notas: 'Subió el aceite',
      renglones: [
        { productoId: 'sd-aceite', cantidad: 40, unidad: 'lt', precio: 1520 },
        { productoId: 'sd-huevo', cantidad: 180, unidad: 'pieza', precio: 560 },
      ],
      creadoEn: ahora(),
    },
  ];

  // Ingresos y servicios de ejemplo para los mismos dos meses, así el resumen
  // muestra las tres categorías desde el principio.
  const mesActual = fechaRelativa(0, 1).slice(0, 7);
  const mesPasado = fechaRelativa(1, 1).slice(0, 7);

  const ingresos = [
    { mes: mesActual, efectivo: 38000, tarjetas: 21500, clientes: 6400, creadoEn: ahora() },
    { mes: mesPasado, efectivo: 41200, tarjetas: 18900, clientes: 5100, creadoEn: ahora() },
  ];

  const servicios = [
    { mes: mesActual, agua: 320, luz: 1450, pension: 900, basura: 180, limpieza: 600, renta: { total: 12000, efectivo: 5000 }, creadoEn: ahora() },
    { mes: mesPasado, agua: 300, luz: 1380, pension: 900, basura: 180, limpieza: 600, renta: { total: 12000, efectivo: 6000 }, creadoEn: ahora() },
  ];

  return { version: 3, exportadoEn: ahora(), proveedores, productos, ofertas, compras, ingresos, servicios };
}
