# Probador AR

Prototipo de realidad aumentada en el navegador: editor de imágenes objetivo → compilador `.mind` → visor de cámara **360°** y **Portal AR**. Es una SPA de React + Vite, sin backend.

> La compilación y la detección AR están simuladas. El análisis de características de las imágenes sí es real (canvas), pero no se usa MindAR, WebGL ni WASM.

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

El proyecto ya incluye `vercel.json` y `.npmrc` para que el despliegue funcione sin configuración manual:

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

## Acceso desde un móvil

1. Ejecuta `./start.sh` o `start.bat` en la computadora.
2. En el móvil, abre `https://<IP-LAN-de-la-computadora>:3000`.
3. Acepta la advertencia del certificado autofirmado.
4. Entra a la cámara y pulsa **Activar cámara real** (pestaña **Guía**).
5. En **Vista 360°** pulsa **Activar movimiento** y mueve el celular para mirar alrededor. En iPhone/iPad Safari aparecerá un permiso de movimiento que debes aceptar. Si no hay sensor o lo deniegas, sigue funcionando el arrastre con el dedo.

## Solución de problemas con el movimiento

- **Android Chrome:** si al pulsar **Activar movimiento** sale «Permiso de movimiento denegado», toca el candado de la barra de direcciones → **Permisos** → **Sensores de movimiento** → **Permitir**, y vuelve a intentarlo. También revisa que no tengas activado el modo **Sensores desactivados** en los ajustes rápidos de Android.
- **Safari en iOS:** acepta el diálogo de movimiento. Si lo rechazaste, ve a **Ajustes → Safari → Acceso a movimiento y orientación** y actívalo.
- Debe abrirse con `https://`. En `http://` el navegador bloquea los sensores.
- La app no requiere el giroscopio para funcionar: si no está disponible, el arrastre táctil sigue activo.

## Estructura

- `src/App.tsx`: estado global y máquina de pantallas (`editor | loading | camera`).
- `src/components/`: `EditorView`, `LoadingView`, `CameraView` y `ResilientImage`.
- `src/hooks/useDeviceOrientation.ts`: permiso iOS y deltas del giroscopio para la Vista 360°.
- `src/utils/mindCompiler.ts`: análisis de imágenes y compilador `.mind` simulado.
- `src/index.css`: tema Tailwind v4 (dark-only) y efectos 360°.
- `design/*.html`: mockups visuales de referencia por pantalla.
- `start.sh` / `start.bat`: lanzadores HTTPS para Linux/macOS y Windows.

## Documentación para agentes

`AGENTS.md` contiene los comandos, la arquitectura y las convenciones que debe seguir un agente que trabaje en este repositorio.
