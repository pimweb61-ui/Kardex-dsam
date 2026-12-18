# Kardex DSAM

[Abrir el Kardex en Firebase Hosting](https://kardex-dsam-web.web.app/)

Aplicación de inventario de materiales con acceso por DNI y contraseña, historial de movimientos y cargos de salida. La página de inicio de este repositorio dirige al sitio principal. El inventario operativo se conserva en Firestore.

## Funciones

- Registro de altas e ingresos con lote anual automático y mes de ingreso. Consulta en el inventario, el libro histórico y el CSV.
- Edición y anulación de movimientos y cargos con comprobación de saldos. Para anular un alta se deben resolver antes los movimientos relacionados.
- Lista manual de materiales DPM en el cargo y en la impresión. Se contabiliza por separado del stock DSAM.
- Roles de titular y editores con reglas de Firestore. La importación y el restablecimiento de la base quedan reservados al titular.
- Instalación como PWA. Los scripts cambian de nombre cuando cambia su contenido. Las operaciones en la nube requieren conexión.

## Probar sin datos reales

Con Python 3.10 o posterior, ejecutar `python servidor.py` o abrir `Abrir-Kardex.cmd` en Windows. La prueba en [localhost](http://localhost:8176/) usa materiales ficticios y almacenamiento del navegador.

Con Node.js 22 y Python, ejecutar `python pruebas.py` desde la raíz. Genera la versión de Firebase en una carpeta temporal con cuentas simuladas y comprueba los scripts, los roles, los formularios de cargos, la PWA y los saldos. La verificación de permisos de servidor requiere una prueba separada en un entorno autorizado.

## Preparar la versión de Firebase

El proyecto conserva la compilación web disponible y los módulos adicionales. El generador integra los formularios de sesión, las operaciones y la conexión a Firebase. Si se sustituye el archivo compilado de `web/assets`, revisar las sustituciones de `firebase/preparar.py` y repetir las pruebas.

Mantener dos archivos locales fuera de Git. En el equipo donde se preparó la publicación ya están configurados.

- `firebase/datos.private.json` contiene los parámetros web de Firebase, el catálogo inicial, el directorio autorizado, los índices de los responsables y sus UID. La estructura de ejemplo está en `pruebas.py`.
- `firebase/cuenta.private.txt` contiene en una línea el correo autorizado para ejecutar Firebase CLI.

Desde la raíz, ejecutar `python firebase/preparar.py` y después `node firebase/verificar.cjs`. El generador crea la carpeta de publicación, la vista local de solo lectura y las reglas a partir de la plantilla. Los datos privados y los resultados generados quedan excluidos del repositorio. Conservar una copia protegida de la configuración para poder reconstruir la aplicación en otro equipo.

## Publicación y control de versiones

1. Revisar los cambios en GitHub Desktop y confirmar los archivos de código en `main`. Comprobar que no se incluyan datos de usuarios, respaldos o claves.
2. Con Firebase CLI instalado, usar `firebase/01-Vista-previa.cmd` para habilitar un enlace temporal. La interfaz de revisión bloquea la escritura y consulta la base real después de iniciar sesión.
3. Exportar un respaldo desde Administración. Verificar el sitio de destino y las reglas antes de ejecutar `firebase/02-Publicar-Firebase.cmd`. El comando solicita confirmación para publicar Hosting y las reglas.
4. Al final de la publicación se ofrece sincronizar los commits locales con GitHub. También se puede usar `Sincronizar-GitHub.cmd` o **Push origin** en GitHub Desktop. Si hay cambios sin confirmar, primero hay que revisarlos y hacer el commit. Los cambios realizados directamente en la consola de Firebase se gestionan por separado.
