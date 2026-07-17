# Compras y proveedores

Webapp para registrar las compras a proveedores mes a mes, con desglose por proveedor y
PDF del mes. HTML/CSS/JS sin dependencias en tiempo de ejecución ni paso de compilación.

## Knowledge map

- [User profile](02-DOCS/wiki/harness/user-profile.md) — nivel técnico, dial de
  acompañamiento, objetivos, contexto y restricciones. **Toda skill lee esto primero y
  adapta su verbosidad y sus preguntas.**
- [Decisions log](02-DOCS/wiki/harness/decisions.md) — registro append-only de cada decisión
  significativa y su porqué.

## Comandos

```
npm test              # 28 pruebas de dominio en Node (unidades y agrupación por mes)
npm run test:browser  # 48 pruebas de las vistas reales en Chrome headless
npm run test:a11y     # axe-core sobre las 3 vistas x 2 temas
npm run test:contrast # contraste medido sobre los píxeles pintados, no sobre el CSS
npm run test:a11y-manual  # zonas táctiles, foco, encabezados, landmarks
npm start             # sirve la app en localhost:3000
```

## La regla que sostiene la arquitectura

`src/ui/` **nunca** toca `localStorage`. Todo pasa por `src/data/repository.js`. Es lo que
permite mudar los datos a un servidor escribiendo un `apiRepo.js` con los mismos métodos, sin
tocar la interfaz. Se verifica así:

```
grep -rn "localStorage" src/ui/   # debe salir vacío
```

`src/domain/` es JS puro: sin DOM y sin almacenamiento. Por eso se prueba en Node.
