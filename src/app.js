// Arranque y navegación entre vistas.

import { configurarRepositorio, repo } from './data/repository.js';
import { localStorageRepo } from './data/localStorageRepo.js';
import { guardarPreferencia, leerPreferencia } from './data/preferencias.js';
import { mesActual } from './domain/purchases.js';
import { hayCambiosSinGuardar } from './domain/respaldo.js';
import { VERSION } from './version.js';
import { pantallaLogin } from './ui/login.js';
import { notificar } from './ui/components/toast.js';
import { selectorDeMes } from './ui/components/mes.js';
import { el, vaciar } from './ui/dom.js';
import { vistaCatalogo } from './ui/views/catalogo.js';
import { vistaCompras } from './ui/views/compras.js';
import { vistaDatos } from './ui/views/datos.js';
import { vistaIngresos } from './ui/views/ingresos.js';
import { vistaServicios } from './ui/views/servicios.js';
import { vistaResumen } from './ui/views/resumen.js';

// La única línea que ata la app a localStorage. Para mudarse a un servidor se
// cambia por `configurarRepositorio(apiRepo)` y nada más.
configurarRepositorio(localStorageRepo);

// La barra lateral va agrupada, como en una app de Mac: primero lo que se hace
// a diario, luego lo que se configura de vez en cuando.
const GRUPOS = [
  {
    titulo: 'Día a día',
    vistas: [
      { id: 'compras', titulo: 'Compras', render: vistaCompras, contador: 'compras' },
      { id: 'ingresos', titulo: 'Ingresos', render: vistaIngresos },
      { id: 'servicios', titulo: 'Servicios', render: vistaServicios },
    ],
  },
  {
    titulo: 'Resumen',
    vistas: [{ id: 'resumen', titulo: 'Resumen del mes', render: vistaResumen }],
  },
  {
    titulo: 'Configuración',
    vistas: [
      { id: 'catalogo', titulo: 'Catálogo', render: vistaCatalogo, contador: 'ofertas' },
    ],
  },
  {
    titulo: 'Datos',
    vistas: [{ id: 'datos', titulo: 'Respaldo', render: vistaDatos }],
  },
];

const VISTAS = GRUPOS.flatMap((g) => g.vistas);

const SUBTITULOS = {
  compras: 'Registra lo que compraste y revisa el gasto de cada mes.',
  ingresos: 'Lo que entró este mes: efectivo, tarjetas y clientes.',
  servicios: 'Los servicios del mes: agua, luz, renta y demás.',
  resumen: 'Cuánto fue de compras, de servicios y de ingresos, cada uno por su lado.',
  catalogo: 'Tus proveedores, tus productos y a cuánto te vende cada quien.',
  datos: 'Respalda o restaura toda tu información.',
};

const contenido = document.getElementById('contenido');
const nav = document.getElementById('nav');
const tituloArea = document.getElementById('titulo-area');
const lateralPie = document.getElementById('lateral-pie');
const marco = document.querySelector('.marco');

// --- La puerta: entrar es cargar el respaldo -----------------------------
//
// La sesión vive solo en memoria: cada vez que se abre la app (o se recarga) se
// arranca sin sesión y se pide el respaldo. Navegar entre pantallas no la pierde
// —es el mismo contexto de JS— pero cerrar y volver sí, y eso es a propósito.

let sesionIniciada = false;
// El `exportadoEn` del archivo con el que se entró o que se guardó por última
// vez. Es el punto contra el que se mide si hay cambios sin guardar. null = se
// entró con lo del navegador, así que hay que guardar para crear el archivo.
let baseSesion = null;
let hayCambios = false;

// El mes en el que se trabaja, uno solo para toda la app. Se controla desde la
// barra lateral y lo usan Compras, Ingresos, Servicios y Resumen: así el mes se
// elige una vez, no en cada pantalla.
let mesSeleccionado = mesActual();

const portadaRaiz = el('div');

async function mostrarLogin() {
  marco.hidden = true;
  document.body.append(portadaRaiz);
  vaciar(portadaRaiz);
  await pantallaLogin(portadaRaiz, { onEntrar: entrar });
}

async function entrar(base) {
  sesionIniciada = true;
  baseSesion = base;
  portadaRaiz.remove();
  marco.hidden = false;
  await render();
}

/**
 * Guardar = descargar el respaldo. Safari no puede reescribir el archivo en su
 * sitio, así que baja uno nuevo con la fecha en el nombre; el usuario reemplaza
 * el anterior. Al guardar, la sesión toma esa fecha como nueva base: la marca de
 * "sin guardar" se apaga.
 */
async function guardar() {
  const datos = await repo.exportar();
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' }),
  );
  const nombre = `compras-${datos.exportadoEn.slice(0, 10)}.json`;
  el('a', { href: url, download: nombre }).click();
  URL.revokeObjectURL(url);
  baseSesion = datos.exportadoEn;
  notificar('Respaldo guardado', { detalle: `${nombre} · reemplaza tu archivo anterior.` });
  await render();
}

// --- Barra lateral ocultable ---------------------------------------------

let lateralOculta = leerPreferencia('lateralOculta', false);

/**
 * El icono del botón. Es un SVG a mano, que normalmente se evita a favor de una
 * librería de iconos: aquí no hay ninguna disponible porque la app no tiene
 * dependencias en tiempo de ejecución, y tres líneas rectas son un dibujo que
 * no se puede estropear.
 */
function iconoMenu() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', '15');
  svg.setAttribute('height', '15');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('fill', 'currentColor');
  for (const y of [3, 7.25, 11.5]) {
    const barra = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    barra.setAttribute('x', '1');
    barra.setAttribute('y', String(y));
    barra.setAttribute('width', '14');
    barra.setAttribute('height', '1.5');
    barra.setAttribute('rx', '0.75');
    svg.append(barra);
  }
  return svg;
}

const botonLateral = el('button.boton-menu', {
  type: 'button',
  onClick: () => alternarLateral(),
});
botonLateral.append(iconoMenu());

function aplicarLateral() {
  marco.classList.toggle('es-lateral-oculta', lateralOculta);
  // El estado va en el botón, no en la barra: es el botón el que lo controla, y
  // es lo que anuncia un lector de pantalla al llegar a él.
  botonLateral.setAttribute('aria-expanded', String(!lateralOculta));
  botonLateral.setAttribute('aria-controls', 'lateral');
  botonLateral.setAttribute('aria-label', lateralOculta ? 'Mostrar el menú' : 'Ocultar el menú');
  botonLateral.title = lateralOculta ? 'Mostrar el menú' : 'Ocultar el menú';
}

function alternarLateral() {
  lateralOculta = !lateralOculta;
  guardarPreferencia('lateralOculta', lateralOculta);
  aplicarLateral();
}

function vistaActual() {
  const id = location.hash.slice(1);
  return VISTAS.find((v) => v.id === id) ?? VISTAS[0];
}

function irA(id) {
  location.hash = id;
}

/** Los contadores de la barra lateral: cuánto hay de cada cosa, de un vistazo. */
async function contadores() {
  const [proveedores, productos, ofertas, compras] = await Promise.all([
    repo.listarProveedores(),
    repo.listarProductos(),
    repo.listarOfertas(),
    repo.listarCompras(),
  ]);
  return {
    proveedores: proveedores.length,
    productos: productos.length,
    ofertas: ofertas.length,
    compras: compras.length,
  };
}

function pintarNav(vista, cuentas) {
  vaciar(nav);

  for (const grupo of GRUPOS) {
    nav.append(
      el('h2.lateral-grupo', { texto: grupo.titulo }),
      el(
        'ul.lateral-lista',
        {},
        grupo.vistas.map((v) => {
          const activa = v.id === vista.id;
          const cuenta = v.contador ? cuentas[v.contador] : null;

          return el('li', {}, [
            el(
              `button.lateral-item${activa ? '.es-activa' : ''}`,
              {
                type: 'button',
                dataset: { vista: v.id },
                'aria-current': activa ? 'page' : 'false',
                onClick: () => irA(v.id),
              },
              [
                el('span.lateral-texto', { texto: v.titulo }),
                cuenta ? el('span.lateral-cuenta', { texto: String(cuenta) }) : null,
              ],
            ),
          ]);
        }),
      ),
    );
  }
}

/**
 * El pie de la barra lateral: el mes en el que se trabaja (el que manda en todas
 * las pantallas) y la versión de la app. Cambiar el mes aquí re-renderiza la
 * vista actual con el mes nuevo.
 */
function pintarPie() {
  vaciar(lateralPie).append(
    selectorDeMes(mesSeleccionado, (nuevo) => {
      mesSeleccionado = nuevo;
      render();
    }),
    el('span.lateral-version', { texto: `v${VERSION}` }),
  );
}

/**
 * La barra de control: dónde estás a la izquierda, qué puedes hacer a la
 * derecha. La zona de acciones la rellena cada vista con su acción principal
 * (`ctx.accion(nodo)`); si no tiene ninguna, queda vacía en vez de inventarse
 * un botón para llenar el hueco.
 */
function pintarGuardado() {
  if (hayCambios) {
    return el('div.guardado.es-sucio', {}, [
      el('span.guardado-punto', { 'aria-hidden': 'true' }),
      el('span.guardado-texto', { texto: 'Cambios sin guardar' }),
      el('button.boton-secundario.guardado-boton', {
        type: 'button',
        texto: 'Guardar respaldo',
        onClick: guardar,
      }),
    ]);
  }
  return el('div.guardado', {}, [
    el('span.guardado-texto.es-ok', { texto: 'Respaldo al día' }),
  ]);
}

function pintarControl(vista) {
  const acciones = el('div.area-acciones', {}, [pintarGuardado()]);

  vaciar(tituloArea).append(
    // El botón del menú va aquí y no en la barra lateral: si viviera dentro de
    // ella, al ocultarla se iría con ella y no habría forma de traerla de vuelta.
    el('div.migas', {}, [
      botonLateral,
      el('h2', { texto: vista.titulo }),
      el('p', { texto: SUBTITULOS[vista.id] ?? '' }),
    ]),
    acciones,
  );

  return acciones;
}

async function render() {
  const vista = vistaActual();
  const cuentas = await contadores();
  hayCambios = hayCambiosSinGuardar(await repo.ultimoCambio(), baseSesion);

  pintarNav(vista, cuentas);
  pintarPie();
  const acciones = pintarControl(vista);

  vaciar(contenido);
  try {
    // `alCambiar` re-renderiza: un dato nuevo cambia los contadores de la barra
    // lateral, así que nada puede quedarse con una copia vieja.
    await vista.render(contenido, {
      alCambiar: render,
      irA,
      // El mes en el que se trabaja, uno solo para toda la app.
      mes: mesSeleccionado,
      // Deja que la vista ponga su acción principal en la barra de control.
      accion: (nodo) => acciones.append(nodo),
    });
  } catch (error) {
    contenido.append(
      el('section.tarjeta', {}, [
        el('h3', { texto: 'Algo salió mal' }),
        el('p.form-mensaje.es-error', { texto: error.message }),
      ]),
    );
    console.error(error);
  }
}

// Navegar entre pantallas re-renderiza, pero solo con sesión: un cambio de hash
// mientras se está en la puerta no debe colar la app por detrás.
window.addEventListener('hashchange', () => {
  if (sesionIniciada) render();
});

// Red de seguridad, no guardado automático: si hay cambios sin guardar y se va a
// cerrar, el navegador pregunta. Safari no deja personalizar el texto.
window.addEventListener('beforeunload', (evento) => {
  if (sesionIniciada && hayCambios) {
    evento.preventDefault();
    evento.returnValue = '';
  }
});

aplicarLateral();
mostrarLogin();
