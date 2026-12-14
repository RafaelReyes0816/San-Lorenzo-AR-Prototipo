# Probador AR

Prototipo de realidad aumentada en el navegador: **mapa de los lugares** → guía histórica con narración por voz → recorrido **360°** en WebGL → postal AR descargable. Incluye un **taller de administración** para subir imágenes, ubicarlas en el mapa y compilar un archivo `.mind`. Es una SPA de React + Vite, sin backend.

> La compilación y la detección AR están simuladas. El análisis de características de las imágenes sí es real (canvas), pero no se usa MindAR ni WASM. El recorrido 360° sí usa WebGL (Three.js) para dibujar la esfera panorámica.

## Inicio rápido (HTTPS)

La cámara del navegador (`getUserMedia`) requiere un contexto seguro cuando la app se abre desde otro dispositivo. Por eso los scripts arrancan con un certificado autofirmado.

**Linux / macOS**

```bash
./start.sh          # desarrollo con HMR en https://localhost:3000
./start.sh --prod   # compila y sirve la versión de producción en https://localhost:3443
```

**Windows**

```bat
start.bat           :: desarrollo con HMR en https://localhost:3000
start.bat --prod    :: compila y sirve la versión de producción en https://localhost:3443
```

La primera vez el navegador mostrará una advertencia por el certificado autofirmado. Acéptala para continuar (es un certificado local, no se envía a ningún servidor).

## Requisitos

- Node.js 20.19 o superior.
- `npm` (incluido con Node.js). El proyecto usa `package-lock.json`; `start.sh` detecta el gestor disponible y aplica `--legacy-peer-deps` para evitar el conflicto de peers.

## Despliegue en Vercel

El proyecto ya está desplegado en **https://san-lorenzo-ar-prototipo.vercel.app** (proyecto `san-lorenzo-ar-prototipo`, cuenta `rafael-reyes-projects`). Cada `push` a `main` dispara un despliegue de producción.

El repositorio incluye `vercel.json` y `.npmrc` para que el despliegue funcione sin configuración manual:

- **Framework:** Vite (detectado automáticamente).
- **Build:** `npm run build` → carpeta `dist/`.
- **Dependencias:** `.npmrc` activa `legacy-peer-deps` para evitar el conflicto de peers entre React 19 y las dependencias de Vite.
- **Navegación:** `vercel.json` reescribe cualquier ruta a `index.html`, de modo que recargar o entrar por enlace directo nunca devuelve 404.

Pasos:

1. Importa el repositorio en [vercel.com/new](https://vercel.com/new).
2. Deja la configuración detectada (Vite, `npm run build`, salida `dist`).
3. Despliega. Vercel entrega HTTPS, necesario para que la cámara y el giroscopio funcionen.

También puedes desplegar desde la terminal:

```bash
npx vercel          # preview
npx vercel --prod   # producción
```

## Scripts

| Comando | Descripción |
|---|---|
| `npm install` | Instala dependencias aplicando `--legacy-peer-deps` desde `.npmrc`. |
| `npm run dev` / `npm run dev:https` | Servidor de desarrollo en el puerto 3000 (HTTP / HTTPS). |
| `npm run build` | Genera la build de producción en `dist/`. |
| `npm run preview` / `npm run preview:https` | Sirve `dist/` en el puerto 4173 (HTTP) o 3443 (HTTPS). |
| `npm start` | Alias de `dev:https`. |
| `npm run start:prod` | Compila y sirve la build por HTTPS en el puerto 3443. |
| `npm run lint` | Verificación de TypeScript (`tsc --noEmit`). No hay tests ni ESLint. |
| `npm run clean` | Borra `dist/` y `server.js`. |

## Acceso desde un móvil

1. Ejecuta `./start.sh` o `start.bat` en la computadora.
2. En el móvil, abre `https://<IP-LAN-de-la-computadora>:3000`.
3. Acepta la advertencia del certificado autofirmado.
4. Entra a la cámara y pulsa **Cámara** para usar la cámara real del celular (pestaña **Guía AR**).
5. En la vista **360°** pulsa **Mover celular** y mueve el teléfono para mirar alrededor. En iPhone/iPad Safari aparecerá un permiso de movimiento que debes aceptar. Si no hay sensor o lo deniegas, sigue funcionando el arrastre con el dedo.

## Solución de problemas con el movimiento

- **Android Chrome:** si al pulsar **Activar movimiento** sale «Permiso de movimiento denegado», toca el candado de la barra de direcciones → **Permisos** → **Sensores de movimiento** → **Permitir**, y vuelve a intentarlo. También revisa que no tengas activado el modo **Sensores desactivados** en los ajustes rápidos de Android.
- **Safari en iOS:** acepta el diálogo de movimiento. Si lo rechazaste, ve a **Ajustes → Safari → Acceso a movimiento y orientación** y actívalo.
- Debe abrirse con `https://`. En `http://` el navegador bloquea los sensores.
- La app no requiere el giroscopio para funcionar: si no está disponible, el arrastre táctil sigue activo.

## Mapa de los lugares

La portada incluye un **mapa de San Lorenzo** (OpenStreetMap, sin clave de API) con un pin por cada lugar que tenga ubicación asignada.

- **Toca un pin** → se abre la vista 360° de ese lugar.
- **Casco histórico** → vuelve al centro (Iglesia, Casa Museo y Plaza).
- **Ver todo** → muestra también el Río Guadalquivir, que está a 9 km del centro.
- Los pines numerados siguen el mismo orden que el índice de lugares.
- Los lugares ya descubiertos se muestran en **dorado**.

Los cuatro lugares predefinidos ya traen su ubicación real. Para ubicar una imagen que sube el administrador: abre el **taller de administración** (el engranaje de arriba a la derecha), pulsa **«Ubicar en el mapa»** en la fila de la imagen, toca el mapa (o arrastra el marcador) y guarda.

> El mapa necesita internet para descargar los mosaicos. El resto de la app funciona sin conexión.

## Identidad visual

La app está planteada como **una guía de viaje impresa leída de noche**. La paleta sale del lugar: el ladrillo de adobe de la iglesia, la cal encalada de las casas, el verde del Guadalquivir y el oro del sol de altura, sobre la noche índigo del valle de Tarija.

- Los titulares y los nombres de lugar usan **Fraunces**; la interfaz usa **Archivo**.
- El color marca el significado: **naranja adobe** para lo chapaco y la acción principal, **verde agua** para la tecnología y el 360°, **oro** para lo que ya descubriste, **rojo** para los errores.
- La portada es una **lámina**; los lugares forman un **índice** rayado; el mapa es una lámina con pie de foto; el **Pasaporte** lleva los sellos circulares de cada lugar.
- La app pública usa **cristal editorial oscuro**: superficies translúcidas con desenfoque (`sl-glass`, `sl-glass-soft`, `sl-glass-strong`) sobre la noche índigo.
- El **taller de administración** es frío, mate y denso, para que se distinga de un vistazo de la app pública.

## Estructura

- `src/App.tsx`: estado global y máquina de pantallas (`explore | editor | loading | camera`).
- `src/main.tsx`: punto de entrada; monta `App` en `#root`.
- `src/types/ar.ts`: tipos compartidos (`TargetItem`, `AppScreen`, `CompiledMindBundle`…).
- `src/components/`: `ExploreView`, `EditorView`, `LoadingView`, `CameraView`, `ChapacoGuide`, `Sphere360Viewer`, `MapSection`, `PlacesMap`, `LazyPlacesMap`, `LocationPickerModal`, `SanLorenzoLogo` y `ResilientImage`.
- `src/components/PlacesMap.tsx`: visor de mapa (Leaflet + OpenStreetMap) con pines propios y agrupación por proximidad.
- `src/components/LazyPlacesMap.tsx`: carga diferida del mapa, para que Leaflet vaya en su propio chunk.
- `src/components/MapSection.tsx`: la lámina del mapa en la portada.
- `src/components/LocationPickerModal.tsx`: selector de ubicación del modo administrador.
- `src/components/ResilientImage.tsx`: imagen con respaldo si el recurso falla.
- `src/components/SanLorenzoLogo.tsx`: el logo de la app (campanario colonial enmarcado por las esquinas de enfoque AR).
- `src/data/defaultTargets.ts`: los lugares predefinidos con su ubicación real.
- `src/data/mapConstants.ts`: centro del casco y zoom por defecto del mapa.
- `src/hooks/useDeviceOrientation.ts`: permiso iOS y deltas del giroscopio para la Vista 360°.
- `src/utils/mindCompiler.ts`: análisis de imágenes y compilador `.mind` simulado.
- `src/utils/storage.ts`: persistencia en IndexedDB (incluye la ubicación de cada lugar).
- `src/utils/arPhotoCapture.ts`: composición de la postal AR en canvas y su descarga o compartición.
- `src/index.css`: tema Tailwind v4 (dark-only), primitivas de cristal, efectos 360° y estilos del mapa.
- `start.sh` / `start.bat`: lanzadores HTTPS para Linux/macOS y Windows.

## Documentación para agentes

`CLAUDE.md` contiene los comandos, la arquitectura y las convenciones que debe seguir un agente que trabaje en este repositorio.
