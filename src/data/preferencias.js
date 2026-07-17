// Preferencias de la interfaz en este dispositivo.
//
// Vive en `data/` y NO en `ui/` por la regla del proyecto: la interfaz nunca
// toca localStorage. Pero tampoco entra en el repositorio, y eso es a propósito.
//
// El repositorio guarda DATOS DEL NEGOCIO: proveedores, compras, precios. Eso
// es lo que algún día se mudará a un servidor para compartirse. Que la barra
// lateral esté oculta no es un dato del negocio: es una manía de esta máquina.
// Si viviera en el repositorio, mudarlo a un servidor obligaría a sincronizar
// entre dispositivos algo que no tiene ningún sentido sincronizar.
//
// Por eso son dos almacenes separados, y por eso un respaldo (`repo.exportar`)
// no arrastra estas preferencias.

const CLAVE = 'proveedores.v1.preferencias';

function leerTodas() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE)) ?? {};
  } catch {
    // Preferencias corruptas o localStorage bloqueado: los valores por defecto
    // son perfectamente usables. Nunca vale la pena romper la app por esto.
    return {};
  }
}

export function leerPreferencia(nombre, porDefecto) {
  const valor = leerTodas()[nombre];
  return valor === undefined ? porDefecto : valor;
}

export function guardarPreferencia(nombre, valor) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify({ ...leerTodas(), [nombre]: valor }));
  } catch {
    // Si no se puede guardar (modo privado, cuota llena), la preferencia dura
    // lo que dure la sesión. Molesta, pero no justifica un error en pantalla.
  }
}
