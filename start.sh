#!/usr/bin/env bash
# Inicia Probador AR sobre HTTPS con un certificado autofirmado.
#
#   ./start.sh           Servidor de desarrollo con HMR en https://localhost:3000
#   ./start.sh --prod    Compila y sirve la versión de producción en https://localhost:3443
#
# El certificado es autofirmado: el navegador mostrará una advertencia la
# primera vez. Acéptala para que la cámara funcione en otros dispositivos.
set -euo pipefail

cd "$(dirname "$0")"

MODE="dev"
for arg in "$@"; do
  case "$arg" in
    --prod|prod|--preview|preview) MODE="prod" ;;
    --dev|dev) MODE="dev" ;;
    -h|--help)
      sed -n '2,8p' "$0"
      exit 0
      ;;
    *)
      echo "Opción desconocida: $arg" >&2
      echo "Usa --dev (por defecto) o --prod." >&2
      exit 1
      ;;
  esac
done

if ! command -v node >/dev/null 2>&1; then
  echo "Error: se requiere Node.js 20 o superior (https://nodejs.org)." >&2
  exit 1
fi

NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "Error: Node.js 20 o superior es obligatorio (tienes $(node -v))." >&2
  exit 1
fi

# Elige el gestor de paquetes según el lockfile presente para no mezclar
# resoluciones de dependencias.
if [ -f pnpm-lock.yaml ] && command -v pnpm >/dev/null 2>&1; then
  PM="pnpm"
elif command -v pnpm >/dev/null 2>&1 && [ ! -f package-lock.json ]; then
  PM="pnpm"
else
  PM="npm"
fi

if [ ! -d node_modules ]; then
  echo "Instalando dependencias con $PM..."
  if [ "$PM" = "npm" ]; then
    npm install --legacy-peer-deps
  else
    pnpm install
  fi
fi

run_script() {
  if [ "$PM" = "npm" ]; then
    npm run "$1"
  else
    pnpm run "$1"
  fi
}

if [ "$MODE" = "prod" ]; then
  echo "Compilando la aplicación..."
  run_script build
  echo "Iniciando HTTPS de producción en https://localhost:3443"
  run_script preview:https
else
  echo "Iniciando HTTPS de desarrollo en https://localhost:3000"
  run_script dev:https
fi
