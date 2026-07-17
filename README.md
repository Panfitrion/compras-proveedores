# Compras y proveedores

Webapp para registrar las compras a proveedores mes a mes, con desglose por
proveedor y PDF de cada mes. HTML/CSS/JS sin dependencias ni paso de compilación:
se abre con doble clic o desde su dirección web.

## Usarla

**En línea:** https://panfitrion.github.io/compras-proveedores/

Al entrar, la app pide **cargar tu respaldo** (un archivo `.json`). Es tu llave:
tus datos viven en tu propio navegador, no en ningún servidor. La primera vez,
entra con *"Entrar con lo de este navegador"* y crea tu archivo con **Guardar
respaldo**.

## Cómo guarda los datos

Todo se guarda en el navegador de tu dispositivo (localStorage). No hay servidor,
no hay cuenta, nadie más ve tu información. El respaldo `.json` es tu copia de
seguridad y la forma de llevar tus datos a otro dispositivo: guárdalo en una
carpeta que se sincronice (iCloud Drive, por ejemplo).

Como no hay servidor, **este login da identidad, no seguridad**: es tu forma de
cargar tu negocio, no un candado contra terceros.

## El PDF del mes

El PDF se abre en una ventana aparte, en tamaño carta, con un botón "Guardar como
PDF". Así eliges tú el destino (y no se va a la impresora por defecto).

## Correrla en tu propia computadora

No hace falta instalar nada para usarla. Para desarrollo:

```
npm start   # sirve la app en localhost:3000
```
