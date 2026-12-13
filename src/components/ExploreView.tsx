import React from 'react';
import {
  Award,
  Camera,
  CheckCircle2,
  Compass,
  MapPin,
  Settings,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { TargetItem } from '../types/ar';
import { ChapacoAvatar } from './ChapacoGuide';
import { ResilientImage } from './ResilientImage';
import { SanLorenzoLogo } from './SanLorenzoLogo';

interface ExploreViewProps {
  targets: TargetItem[];
  discoveredIds: string[];
  onStartPlaceAR: (index: number, startIn360?: boolean) => void;
  onOpenAdminEditor: () => void;
}

export const ExploreView: React.FC<ExploreViewProps> = ({
  targets,
  discoveredIds,
  onStartPlaceAR,
  onOpenAdminEditor,
}) => {
  const discoveredCount = targets.filter((t) => discoveredIds.includes(t.id)).length;
  const progressPct = targets.length > 0 ? Math.round((discoveredCount / targets.length) * 100) : 0;
  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-950 text-slate-200 font-body">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 bg-slate-950/85 backdrop-blur-xl border-b border-slate-800/60">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <SanLorenzoLogo />
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-white font-bold text-lg leading-tight truncate">
                  San Lorenzo AR
                </h1>
                <span className="rounded-full bg-orange-500/15 border border-orange-500/35 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-orange-300 shrink-0">
                  Beta
                </span>
              </div>
              <span className="text-orange-400 text-xs font-medium truncate">
                Guía Histórica y Turística · Tarija
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenAdminEditor}
            aria-label="Abrir modo administrador para gestionar imágenes"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2 text-xs font-medium text-slate-400 hover:border-slate-700 hover:text-slate-200 transition-colors cursor-pointer shrink-0"
          >
            <Settings className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Modo Admin</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 py-6 pb-16 flex flex-col gap-8">
        {/* Hero Welcome Banner */}
        <section className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900/95 to-slate-950 p-5 sm:p-7 shadow-2xl shadow-black/40">
          {/* Subtle ambient radial accents */}
          <div
            className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-orange-500/12 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-sky-500/10 blur-3xl"
            aria-hidden="true"
          />

          <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex flex-col gap-4 max-w-xl">
              <div className="flex items-center gap-3">
                <ChapacoAvatar size="sm" />
                <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/10 border border-sky-500/30 px-3 py-1 text-xs font-medium text-sky-300">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  Experiencia interactiva de Realidad Aumentada
                </span>
              </div>

              <div className="flex flex-col gap-2">
                <h2 className="text-2xl sm:text-3xl font-bold text-white leading-tight text-balance">
                  Apunta tu cámara y escucha la historia de{' '}
                  <span className="text-orange-400">San Lorenzo</span>
                </h2>
                <p className="text-sm sm:text-base text-slate-300 text-pretty">
                  Elige uno de los puntos emblemáticos o abre la cámara para que nuestro guía
                  chapaco te cuente su historia con voz y vista panorámica 360°.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={targets.length === 0}
                  onClick={() => onStartPlaceAR(0, false)}
                  className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 disabled:opacity-40 text-white font-semibold shadow-lg shadow-orange-500/25 inline-flex items-center justify-center gap-2 active:scale-[0.99] transition cursor-pointer"
                >
                  <Camera className="w-5 h-5" aria-hidden="true" />
                  <span>Probar Cámara AR</span>
                </button>
                <button
                  type="button"
                  disabled={targets.length === 0}
                  onClick={() => onStartPlaceAR(0, true)}
                  className="w-full sm:w-auto px-5 py-3.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-sky-500/35 text-sky-300 font-medium inline-flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Compass className="w-5 h-5" aria-hidden="true" />
                  <span>Recorrido 360°</span>
                </button>
              </div>

              {/* Pasaporte Turístico San Lorenzo Progress */}
              <div className="rounded-2xl border border-slate-800/90 bg-slate-950/70 px-4 py-3 flex flex-col gap-2 max-w-md">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
                    <Award className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                    Pasaporte San Lorenzo
                  </span>
                  <span className="font-mono text-amber-300 tabular-nums">
                    {discoveredCount}/{targets.length} descubiertos
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-orange-500 via-amber-400 to-emerald-400 transition-all duration-500"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Simple 3-step visual explainer */}
            <ol className="grid grid-cols-3 lg:grid-cols-1 gap-2.5 lg:w-64 shrink-0">
              <StepPill
                num="1"
                icon={<Camera className="w-4 h-4 text-orange-400" />}
                text="Apunta o elige un lugar"
              />
              <StepPill
                num="2"
                icon={<Volume2 className="w-4 h-4 text-sky-400" />}
                text="Escucha al guía chapaco"
              />
              <StepPill
                num="3"
                icon={<Compass className="w-4 h-4 text-emerald-400" />}
                text="Explora en 360°"
              />
            </ol>
          </div>
        </section>

        {/* Popular Landmarks Grid */}
        <section aria-label="Puntos populares de San Lorenzo" className="flex flex-col gap-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-white">
                Puntos populares de San Lorenzo
              </h2>
              <p className="text-xs sm:text-sm text-slate-400">
                Toca cualquier lugar para demostrar la experiencia AR al instante
              </p>
            </div>
            <span className="rounded-full bg-slate-900 border border-slate-800 px-3 py-1 font-mono text-xs text-slate-400 tabular-nums shrink-0">
              {targets.length} {targets.length === 1 ? 'lugar' : 'lugares'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {targets.map((place, index) => {
              const isDiscovered = discoveredIds.includes(place.id);
              return (
              <article
                key={place.id}
                className="group animate-fade-slide-up overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/75 backdrop-blur-md flex flex-col transition-colors hover:border-orange-500/40"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-950">
                  <ResilientImage
                    src={place.imageUrl}
                    alt={place.title}
                    fallbackLabel={place.title}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />

                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                    {place.era && (
                      <span className="rounded-full bg-slate-950/80 backdrop-blur-md border border-slate-700/80 px-2.5 py-1 text-[11px] font-medium text-orange-300">
                        {place.era}
                      </span>
                    )}
                    {isDiscovered ? (
                      <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-emerald-500/20 backdrop-blur-md border border-emerald-400/50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Descubierto
                      </span>
                    ) : (
                      <span className="ml-auto rounded-full bg-slate-950/80 backdrop-blur-md border border-slate-700/80 px-2 py-0.5 font-mono text-[11px] text-slate-300 tabular-nums">
                        #{index + 1}
                      </span>
                    )}
                  </div>

                  <div className="absolute bottom-3 left-3.5 right-3.5 flex flex-col gap-0.5">
                    <h3 className="text-lg font-bold text-white leading-tight drop-shadow">
                      {place.title}
                    </h3>
                    {place.locationTag && (
                      <span className="inline-flex items-center gap-1 text-xs text-slate-300">
                        <MapPin className="w-3.5 h-3.5 text-orange-400 shrink-0" aria-hidden="true" />
                        {place.locationTag}
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <p className="text-sm text-slate-300 line-clamp-2 leading-relaxed">
                    {place.story || place.subtitle || 'Descubre la historia de este lugar en Realidad Aumentada.'}
                  </p>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onStartPlaceAR(index, false)}
                      className="flex-1 min-h-11 px-3.5 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 text-white text-sm font-semibold shadow-md shadow-orange-500/20 inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Ver en AR</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartPlaceAR(index, true)}
                      aria-label={`Explorar ${place.title} en 360 grados`}
                      className="min-h-11 px-3.5 py-2 rounded-xl bg-slate-950/80 hover:bg-slate-800 border border-sky-500/35 text-sky-300 text-sm font-medium inline-flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0"
                    >
                      <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>360°</span>
                    </button>
                  </div>
                </div>
              </article>
              );
            })}
          </div>
        </section>

        {/* Footer Demo Credit */}
        <footer className="pt-4 border-t border-slate-800/70 text-center text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>Prototipo Beta · Turismo Inteligente San Lorenzo, Tarija</span>
          <span>Fotografías reales de San Lorenzo vía Wikimedia Commons (CC BY-SA)</span>
        </footer>
      </main>
    </div>
  );
};

const StepPill: React.FC<{ num: string; icon: React.ReactNode; text: string }> = ({
  num,
  icon,
  text,
}) => (
  <li className="rounded-2xl border border-slate-800/80 bg-slate-950/70 px-3 py-2.5 flex flex-col lg:flex-row items-center lg:items-center gap-2 text-center lg:text-left">
    <span className="w-7 h-7 rounded-lg bg-slate-900 border border-slate-800 inline-flex items-center justify-center shrink-0">
      {icon}
    </span>
    <span className="text-xs text-slate-300 leading-snug">
      <strong className="text-white mr-1">{num}.</strong>
      {text}
    </span>
  </li>
);
