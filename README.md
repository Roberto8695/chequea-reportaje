# Reportaje multimedia de ChequeaBolivia

Sitio estático con cinco páginas. La carpeta **public** contiene el sitio listo para servir. El proyecto usa HTML, CSS y JavaScript y no requiere instalar paquetes.

## Probar en el equipo

Desde la carpeta del proyecto, ejecuta:

~~~powershell
python -m http.server 8000 --bind 127.0.0.1 --directory public
~~~

Abre [http://127.0.0.1:8000/](http://127.0.0.1:8000/) en el navegador. Los videos se sirven desde el propio sitio. El clip en malayo permite activar el audio. Las visualizaciones de Flourish requieren conexión a internet. Pulsa Ctrl+C en la terminal para detener el servidor.

## Subir a GitHub

1. Descomprime `reportaje-multimedia.zip` y abre PowerShell o Git Bash en la carpeta `reportaje-multimedia`, donde están `build.mjs` y `vercel.json`.
2. Crea un repositorio vacío en GitHub. Copia su URL HTTPS y úsala en lugar de `TU_USUARIO/TU_REPOSITORIO`.
3. Ejecuta los comandos a continuación. Git sube toda la carpeta con sus recursos multimedia en un solo envío.

~~~powershell
git init -b main
git add .
git commit -m "Añadir reportaje multimedia"
git remote add origin https://github.com/TU_USUARIO/TU_REPOSITORIO.git
git push -u origin main
~~~

[Guía de GitHub para subir un proyecto local](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github)

## Desplegar en Vercel

1. En Vercel, abre **New Project** e importa tu repositorio de GitHub.
2. Usa la carpeta que contiene `vercel.json` como **Root Directory**. Con los comandos anteriores, es la raíz del repositorio.
3. Elige **Other** como preset. `vercel.json` configura el comando `node build.mjs`, la salida `public` y las rutas con barra final. El proyecto funciona sin variables de entorno.
4. Pulsa **Deploy** y abre la URL **.vercel.app**. Comprueba la portada, los enlaces de navegación y la reproducción de un clip desde ese dominio.

Para usar un dominio propio con Vercel, agrégalo en **Settings → Domains** y configura los registros DNS que indique el panel. Para migrar a otro proveedor, publica el contenido de **public** como raíz del dominio. Las rutas interiores usan un archivo **index.html** por carpeta.

- [Importar un repositorio en Vercel](https://vercel.com/docs/git#deploying-a-git-repository)
- [Configuración de builds de Vercel](https://vercel.com/docs/builds/configure-a-build)
- [Guía de dominios propios de Vercel](https://vercel.com/docs/domains/working-with-domains/add-a-domain)

## Editar contenido y portadas

- Cada página tiene un archivo JSON en **contenido**. Cambia el título en **title** o el texto en **blocks**.
- Para colocar una portada, guarda la imagen en **public/assets**, ajusta **cover** y añade una descripción en **coverAlt**. Los reportajes usan **coverStyle: "network"** para compartir la portada animada de Inicio.
- Si tienes el archivo web de **Publico Banner Black**, guárdalo como **public/assets/fonts/publico-banner-black.woff2** y vuelve a generar el sitio. La portada principal cargará esa fuente para el titular. Si falta el archivo, el navegador buscará la fuente instalada y usará Fraunces como respaldo.
- Cada bloque **scrolly** contiene escenas con su propio **media**, sus párrafos en **text** y su separación en **gap**, medida como porcentaje del alto de la ventana. Mantén juntos los párrafos en **text** para que compartan el mismo video o imagen. Si **text** está vacío, el recurso se centra y aprovecha todo el ancho disponible. Para un video vertical, usa **portrait** en **media**.
- Para agregar un video con el reproductor del sitio, guarda el MP4 o WebM en **public/assets/video** y coloca su ruta en **src**. Conserva el enlace a Drive en **url**, si está disponible. Puedes asignar una imagen inicial con **poster**. Si solo tienes un enlace de Drive, usa la URL de vista previa **https://drive.google.com/file/d/ID/preview** en **embed**. Indica un fragmento con **times**, por ejemplo **00:42–01:10**.
- Para una captura, usa **type: "image"** y guarda las rutas y dimensiones en **images**. Si agregas varias a la misma escena, se verán en una galería.
- Para sustituir un gráfico pendiente, cambia **type** a **chart** y coloca la ruta HTML local o el enlace de inserción externo en **embed**.
- Para un gráfico HTML local largo que deba verse completo y sin marco, agrega **fitContent: true** en **media**; el sitio ajustará la altura del iframe a su contenido.
- Para una visualización de Flourish, usa su URL de inserción `https://flo.uri.sh/visualisation/ID/embed`; el sitio la muestra con el embed responsive de script. Si el tipo es scatter, agrega **flourishType: "scatter"**.

Después de un cambio editorial, ejecuta **node build.mjs** con Node.js. Esto regenera el HTML dentro de **public**. Los estilos y la interacción están en **public/assets**.

Consulta [Revisión de multimedia](Multimedia.md) para ver el inventario de clips y los materiales pendientes.
