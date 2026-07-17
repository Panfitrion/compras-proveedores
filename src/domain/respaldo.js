// Reglas del respaldo como puerta.
//
// Dos decisiones, y las dos se reducen a comparar dos marcas de tiempo. Se
// escriben con toISOString(), que en UTC es comparable letra por letra: una
// fecha mayor es siempre una cadena mayor. Por eso esto es JS puro y se prueba
// en Node, sin navegador ni localStorage.
//
// Las marcas:
//   - ultimoCambio: cuándo cambió por última vez lo que hay en ESTE navegador.
//   - exportadoEn:  cuándo se generó el ARCHIVO que se intenta cargar.
//   - baseGuardada: el exportadoEn del archivo con el que se entró o que se
//                   guardó por última vez en esta sesión. Es el punto de partida
//                   contra el que se mide si hay algo sin guardar.

/**
 * ¿Lo que hay en el navegador es más reciente que el archivo que se quiere
 * cargar? Si lo es, cargar el archivo REGRESARÍA el trabajo: hay que avisar
 * antes, nunca pisar en silencio.
 *
 * Un archivo sin fecha (respaldo viejo o hecho a mano) cuenta como el más
 * antiguo posible: ante la duda, se avisa.
 */
export function navegadorEsMasNuevo(ultimoCambioNavegador, exportadoEnArchivo) {
  const nav = ultimoCambioNavegador || '';
  const archivo = exportadoEnArchivo || '';
  if (!nav) return false; // el navegador no registra ningún cambio: no es más nuevo que nada
  return nav > archivo;
}

/**
 * ¿Hay cambios sin guardar en el archivo? Sin un punto de guardado conocido
 * (se entró con lo del navegador, sin cargar archivo) se asume que sí: así la
 * marca empuja a guardar y crear el archivo.
 */
export function hayCambiosSinGuardar(ultimoCambio, baseGuardada) {
  if (!baseGuardada) return true;
  return (ultimoCambio || '') > baseGuardada;
}
