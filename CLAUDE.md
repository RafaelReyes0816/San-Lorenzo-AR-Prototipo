# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

**San Lorenzo AR** es un prototipo de realidad aumentada para San Lorenzo (Tarija, Bolivia): guía histórica con narración por voz, recorrido panorámico 360° en WebGL y postal AR descargable. SPA de React + Vite, **sin backend**: todo el estado vive en el navegador (IndexedDB).

**Todo el texto de interfaz y los comentarios del código están en español.** Mantén ese idioma al añadir UI o comentarios.

Stack: React 19, Vite 8, TypeScript 7, Tailwind v4 (vía `@tailwindcss/vite`, sin `tailwind.config.js`), Three.js (solo para el visor 360°), Leaflet 1.9 (solo para el mapa), Fraunces + Archivo (tipografías), `lucide-react` para iconos, `@vitejs/plugin-basic-ssl` para los lanzadores HTTPS.

## Comandos

Requiere Node.js ≥ 20.19. `.npmrc` fija `legacy-peer-deps=true` (React 19 frente a los peers de Vite), así que `npm install` ya lo aplica solo.

| Comando | Qué hace |
|---|---|
| `npm run dev` | Dev en HTTP, puerto 3000, host `0.0.0.0`. |
| `npm run dev:https` (alias `npm start`) | Dev en **HTTPS** con certificado autofirmado, puerto 3000. |
| `npm run build` | Build de producción en `dist/`. |
| `npm run preview` | Sirve `dist/` en HTTP (puerto 4173). |
| `npm run preview:https` | Sirve `dist/` en HTTPS (puerto 3443). |
| `npm run start:prod` | `build` + `preview:https`. |
| `npm run lint` | `tsc --noEmit`. Es el único typecheck del proyecto. |
| `npm run clean` | Borra `dist/` y `server.js`. |
| `./start.sh` / `./start.sh --prod` | Lanzador: detecta npm/pnpm, instala deps y arranca HTTPS. `start.bat` es el equivalente para Windows. |

**No hay framework de tests ni ESLint.** No existe comando para correr un test: la verificación es `npm run lint` + `npm run build` + prueba manual en el navegador.

`https://` no es opcional: `getUserMedia` y los sensores de orientación se bloquean en `http://` cuando la app se abre desde otro dispositivo (el móvil) en la red local, por eso existen `start.sh`/`start.bat`. Al probar en el móvil hay que aceptar el certificado autofirmado y entrar por `https://<IP-LAN>:3000`.

## Arquitectura

### Máquina de estados de pantallas

No hay router (no está `react-router`). `src/App.tsx` es el coordinator: mantiene el estado global y decide qué pantalla se renderiza. `AppScreen` (`src/types/ar.ts`) = `explore | editor | loading | camera`.

- `explore` → `ExploreView`: portada pública. Lámina de portada, tira de pasos, sello del "Pasaporte San Lorenzo", lámina del mapa e índice rayado de lugares.
- `editor` → `EditorView`: taller de administración (botón de engranaje en la cabecera de `explore`). Subir/ordenar/borrar imágenes, editarlos, ubicarlos en el mapa e importar/descargar `.mind`.
- `loading` → `LoadingView`: pipeline de compilación simulado (`prep → feat → track → done`).
- `camera` → `CameraView`: el visor AR.

`cameraOrigin` (`'explore' | 'editor'`) decide a qué pantalla se vuelve al salir de la cámara y si la cámara entra en modo admin. El estado global (`targets`, `discoveredIds`, `isCompiled`, `compiledBundle`, `compiledLabel`) vive únicamente en `App.tsx` y baja por props: no hay context, store ni reducer.

### Persistencia (IndexedDB)

`src/utils/storage.ts` guarda el estado completo en IndexedDB (`probador_ar_db` / store `state` / key `v3_san_lorenzo_real`), con fallback a `localStorage` (`probador_ar_state_v2`) y migración de esa clave legacy.

Dos guardas en `App.tsx` condicionan la persistencia:

- `userModifiedRef`: solo se escribe si el usuario modificó algo. La hidratación inicial (`loadAppState`) no pisa datos del usuario; `markDirty()` lo activa y además invalida el bundle compilado (`isCompiled = false`).
- Escritura con debounce de 250 ms (`SAVE_DEBOUNCE_MS`), más un flush en `pagehide`.

`blob:` URLs: `processImageFile` intenta exportar a data URL JPEG; si el canvas falla queda una `blob:` URL que hay que revocar. `revokeBlobUrl()` se llama al borrar, limpiar, restaurar defaults y al desmontar — cualquier camino nuevo que elimine targets debe revocarlas también.

### Compilador `.mind` (simulado)

`src/utils/mindCompiler.ts`:

- `analyzeTargetFeatures` **sí es real**: baja la imagen a 128×128 en canvas y calcula energía de bordes (gradiente de luminancia) para derivar `featurePoints` y `contrastScore`.
- `buildMindBundle` fabrica un `CompiledMindBundle` con un tamaño verosímil (~224 kB por target).
- `downloadMindFile` genera **JSON** (`format: "probador-ar-mind-v2"`) con extensión `.mind`, no un archivo MindAR real. `parseImportedMindFile` acepta ese JSON y tolera binarios reales de MindAR sin fallar.

No hay MindAR, ni WASM, ni tracking real: la "detección AR" es simulada (el usuario elige el target a mano).

### Mapa de la portada

`ExploreView` incluye una lámina con el mapa (`MapSection` → `PlacesMap`), entre el Pasaporte y el índice de lugares. Tocar un pin llama a `onStartPlaceAR(index, true)` — el mismo callback que ya usaba la cuadrícula, por lo que **no hizo falta tocar `App.tsx`** para la interacción.

`src/components/PlacesMap.tsx` envuelve **Leaflet de forma imperativa** (sin `react-leaflet`), igual que `Sphere360Viewer` envuelve Three.js:

- **Marcadores con `L.divIcon`** y HTML propio, no los iconos por defecto de Leaflet (que además se rompen al bundlear).
- **Tema oscuro por CSS**: `filter: invert(1) hue-rotate(180deg)…` aplicado **solo a `.leaflet-tile-pane`**. Los tiles de OSM son claros y así se invierten; los pines (panel de marcadores) y la atribución quedan intactos. Los basemaps oscuros de CARTO **exigen API key** y están descartados.
- **Agrupación manual por proximidad en píxeles** (radio 46 px): por debajo de z=16 los tres lugares del casco —a menos de 150 m entre sí— se funden en un marcador verde agua con la cantidad. Sin `leaflet.markercluster`: con 4 lugares no se justifica.
- **Zoom 17 por defecto**: a z=16 los pines del casco quedan a 29 px (se solapan) y a z=17 a 58 px.
- `scrollWheelZoom: false` para que la rueda siga desplazando la página; arrastre y pellizco táctiles sí funcionan.
- La **atribución `© OpenStreetMap` es obligatoria** (ODbL) y va fuera del filtro.
- Se carga diferido con `LazyPlacesMap` (mismo patrón que `Sphere360Viewer`), dejando Leaflet en su propio chunk (~45 kB gzip).

Las coordenadas viven en `TargetItem` como `lat?`/`lng?`. `storage.ts` rellena las de los lugares predefinidos en `normalizeState()` **sin cambiar la clave de IndexedDB**, para no perder los hotspots que el usuario ya creó.

El modo admin asigna la ubicación con `LocationPickerModal`, que reutiliza el patrón ya existente de colocación de hotspots 360° (tocar → modal → guardar).

### Cámara: dos modos en un solo componente

`CameraView` es el centro de la app y concentra dos experiencias que se alternan con un botón en la cabecera:

1. **Guía AR** (2D): feed de cámara o foto del lugar, guía Chapaco (`ChapacoGuide`), pines flotantes y captura de postal.
2. **360°** (`Sphere360Viewer`, Three.js): esfera WebGL con la foto del lugar mapada como panorama.

`adminMode` (derivado de `cameraOrigin === 'editor'`) habilita los controles de admin: colocar hotspots, descargar `.mind` y el switcher de estados simulados (`target` / `scan` / `err`). Dentro de `CameraView`, `simMode` modela los estados de cámara: `scan` es la pantalla "apunta a un punto" y `err` el fallo de `getUserMedia`; se fuerzan desde las pestañas del modo admin.

`shortPlaceName()` recorta nombres largos en las pestañas y tiene casos hardcodeados para "iglesia", "moto", "plaza" y "guadalquivir"/"río".

### Visor 360°: refs mutables, no estado de React

`src/components/Sphere360Viewer.tsx` — el bucle `requestAnimationFrame` corre a 60 fps y **no puede** pasar por el estado de React. El yaw/pitch viven en `yawRef` / `pitchRef`, que son refs mutables **propiedad de `CameraView`** (el padre) y se le pasan como props. El padre interpola hacia el objetivo del giroscopio (`motionTargetRef`) con un `rAF` propio.

Los hotspots son `<button>` DOM normales, posicionados a mano en cada frame proyectando el ancla 3D a 2D (`camera.project`) y escribiendo `style.transform` directamente. Cualquier elemento nuevo que dependa de la posición en la esfera debe seguir ese patrón.

La textura equirectangular se sintetiza en `createEquirectangularTexture()`:

- Panoramas 2:1 reales (ratio 1.9–2.2) se mapean 1:1.
- Una foto normal se envuelve en un canvas equirectangular de 2048×1024 con los flancos espejados (para que no haya costura al girar) y las tapas superior/inferior teñidas con el color real del cielo y del suelo, muestreado de la propia foto.

### Giroscopio

`src/hooks/useDeviceOrientation.ts` convierte los ángulos W3C (`alpha`/`beta`/`gamma`) más `screen.orientation.angle` en yaw/pitch con **cuaterniones** (Euler YXZ → quat), sin Gimbal Lock y sin depender de Three.js. Detalles que importan:

- Prefiere `deviceorientationabsolute` (Android) y descarta los `deviceorientation` relativos duplicados una vez que llegan los absolutos.
- iOS: pide permiso con `DeviceOrientationEvent.requestPermission()`.
- Si en 2400 ms no llega ningún evento, el estado pasa a `denied`/`unavailable`.
- Filtra saltos >45° (recalibración del magnetómetro) y aplica una zona muerta de 0.08°.

La app **nunca depende del giroscopio**: el arrastre con el dedo y la rotación automática siguen funcionando sin él.

### Postal AR

`src/utils/arPhotoCapture.ts` compone en un canvas 1080×1350: frame de la cámara (o la foto del lugar), degradados de legibilidad, corchetes AR, la píldora "SAN LORENZO AR · TARIJA", título/era/fecha y el sticker del Chapaco dibujado a mano con trazados de Canvas 2D (`drawChapacoSticker`). `sharePostcard` usa `navigator.share` con fallback a `downloadPostcard`.

### Narración

`ChapacoGuide.tsx` usa `speechSynthesis` con `lang = 'es-BO'` y elige voz por preferencia `es-bo → es-ar → es-419 → es`. El texto hablado es `title + story (+ funFact)`.

## Sistema visual

La identidad sale del lugar: **el ladrillo de adobe de la iglesia, la cal encalada de las casas, el agua del Guadalquivir y el oro del sol de altura, sobre la noche índigo del valle de Tarija**.

### Paleta (tokens en `src/index.css`)

| Token | Uso |
|---|---|
| `night` / `night-2` / `night-3` / `night-4` | suelo y superficies, del más profundo al más elevado |
| `ink` / `ink-dim` / `ink-faint` | texto principal, secundario y terciario |
| `rule` / `rule-soft` | filetes y separadores |
| `adobe` | **chapaco y acción principal** (identidad cultural) |
| `valley` | **tecnología, AR e interacción** (datos vivos) |
| `sun` | **lo descubierto, lo ya visitado, sellos** |
| `brick` | error y destrucción |

Cada acento tiene un significado **fijo** en toda la app. No introduzcas un color nuevo sin decidir qué significa.

Cada acento de marca trae además sus variantes: `-soft` (realce claro, para texto sobre fondo oscuro) y `-deep` (oscurecido, para bordes y fondos hundidos). La base es el color que define el significado; las variantes solo adjusts tono y contraste.

### Tipografía

- **Fraunces** (`--font-display`): titulares, nombres de lugar y cifras grandes. Es la voz editorial de la app.
- **Archivo** (`--font-body`): interfaz y texto corrido. Sin familia monoespaciada: los datos (coordenadas, contadores, porcentajes) usan cifras tabulares de Archivo.

Regla de integración: **el nombre de un lugar se renderiza siempre en Fraunces**, esté en el índice, en la guía AR, en la ficha 360° o en el visor.

### Dos registros

- **Público** (portada, mapa, cámara): editorial. Superficies de cristal sobre la noche índigo (`.sl-glass` / `.sl-glass-soft`), índice rayado, mapa como lámina con pie de foto y Pasaporte con los sellos circulares de cada lugar.
- **Administrador** (`EditorView`): **taller de prencompresión**. Superficie fría y mate (`#0f1016` / `#17181f`), filas densas tipo tabla, sin desenfoque ni sombras blandas. El rol se distingue de un vistazo.

El registro público usa desenfoque; el admin no usa ni `.sl-glass` ni `backdrop-blur`: el cristal es de la portada, no de las dos tablas.

El HUD de cámara conserva superficies flotantes con desenfoque: flotan sobre el video y eso es funcional.

### Primitivas CSS

`src/index.css` define las primitivas en `@layer components`: `.sl-btn` (+ `--primary`, `--valley`, `--quiet`, `--danger`), `.sl-chip`, `.sl-rule`, `.sl-sep`, `.sl-eyebrow`, `.sl-plate-title`, `.sl-bench` y las superficies de cristal `.sl-glass`, `.sl-glass-soft`, `.sl-glass-strong`.

Las tres `sl-glass` son el **cristal editorial oscuro**: fondo translúcido (`color-mix` sobre `night-2`/`night`), borde de tinta al 8–12 %, brillo interior de 1 px y `backdrop-filter: blur(14–18px) saturate(110–120 %)`. Un bloque `@supports not (backdrop-filter)` sube la opacidad a ~94 % donde el navegador no lo soporta. La diferencia entre las tres es la fuerza: `-soft` es el velo ligero (chips, pies de lámina, estados vacíos), la base es la superficie estándar y `-strong` el panel flotante que debe leerse por encima de un video (la guía Chapaco).

> **Ojo con las capas de CSS.** Tailwind v4 coloca las utilidades en la capa `utilities`, que va **después** de `components`. Por eso las primitivas viven en `components`: así `h-[380px]` gana sobre `height: 100%`. Pero **el CSS de Leaflet se inyecta en tiempo de ejecución y va sin capa**, así que sus overrides (`.sl-map .leaflet-control-zoom`, etc.) **tienen que quedarse sin capa** y usar `.sl-map` como calificador para subir la especificidad. Si mueves las primitivas a `@layer components` y el mapa pierde el tema oscuro, es por esto.

### Movimiento

`animate-fade-slide-up` se usa **solo** en lo que aparece en respuesta a una acción (avisos, diálogos, fichas que se abren). Las tarjetas y filas de la portada **entran fijas**: una página impresa no se anima al cargar.

## Detalles de entorno

- **Tailwind v4**: no hay `tailwind.config.js`. El tema (colores, tipografías, radios, escalas de texto) está en el bloque `@theme` de `src/index.css`. Solo se usan clases utilitarias; los colores de marca son `adobe` (chapaco) y `valley` (AR). Ver la sección **Sistema visual**.
- Tema **dark-only**: `<html class="dark">` y fondos `night` escritos a mano.
- Alias `@` → raíz del proyecto (configurado en `vite.config.ts` y en `tsconfig.json`).
- `vite.config.ts` incluye un plugin que copia `src/assets/` a `dist/src/assets/` en el build, para que rutas tipo `/src/assets/...` resuelvan en producción. Hoy `src/assets` no existe y el plugin es un no-op, pero **no lo elimines**.
- `DISABLE_HMR=true` desactiva HMR y el file watching (usado por entornos de agente).
- Despliegue: `vercel.json` (framework vite, output `dist`, rewrite de todas las rutas a `index.html`) más `.npmrc`. Vercel sirve HTTPS, necesario para cámara y sensores.
- Las fotos de los lugares están en `public/san-lorenzo/` y son reales de Wikimedia Commons (CC BY-SA); la atribución aparece en el pie de `ExploreView`.

## Convenciones

- Iconos: siempre `lucide-react` con `aria-hidden="true"`.
- Componentes: `React.FC` + props tipadas en la cabecera del archivo. Exportan named export; `Sphere360Viewer` y `PlacesMap` además exportan default porque se importan con `React.lazy` (el mapa llega diferido por `LazyPlacesMap`).
- **Anchos de pantalla**: la cámara es móvil primero (`max-w-lg md:max-w-2xl lg:max-w-3xl`) y la carga usa `max-w-lg md:max-w-2xl`. La portada usa `max-w-5xl` y el **taller de administración `max-w-6xl`** con rejilla de 12 columnas: es una vista de escritorio con filas tipo tabla, no móvil primero.
