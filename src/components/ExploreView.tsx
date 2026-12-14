import React from 'react';
import { Camera, CheckCircle2, Compass, Map, MapPin, Settings, Volume2 } from 'lucide-react';
import { TargetItem } from '../types/ar';
import { ChapacoAvatar } from './ChapacoGuide';
import { MapSection } from './MapSection';
import { ResilientImage } from './ResilientImage';
import { SanLorenzoLogo } from './SanLorenzoLogo';

interface ExploreViewProps {
  targets: TargetItem[];
  discoveredIds: string[];
  onStartPlaceAR: (index: number, startIn360?: boolean) => void;
  onOpenAdminEditor: () => void;
}

/** Regla vertical fina: separa datos relacionados sin recurrir al punto medio. */
const Sep: React.FC = () => <span className="sl-sep" aria-hidden="true" />;

export const ExploreView: React.FC<ExploreViewProps> = ({
  targets,
  discoveredIds,
  onStartPlaceAR,
  onOpenAdminEditor,
}) => {
  const discoveredCount = targets.filter((t) => discoveredIds.includes(t.id)).length;
  const heroImage = targets[0]?.imageUrl;
  const progressPct = targets.length > 0 ? Math.round((discoveredCount / targets.length) * 100) : 0;

  return (
    <div className="min-h-screen overflow-x-hidden bg-night text-ink font-body">
      {/* ---------- Cabecera ---------- */}
      <header className="sticky top-0 z-30 border-b border-ink/10 bg-night/70 backdrop-blur-xl backdrop-saturate-125">
        <div className="max-w-5xl mx-auto px-5 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <SanLorenzoLogo />
            <div className="min-w-0">
              <h1 className="font-display text-[17px] font-semibold leading-none text-ink">
                San Lorenzo AR
              </h1>
              <p className="mt-1.5 text-[11px] leading-none text-ink-faint">
                Guía histórica de Tarija
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenAdminEditor}
            aria-label="Abrir el taller de administración"
            title="Taller de administración"
            className="w-9 h-9 shrink-0 inline-flex items-center justify-center rounded-md border border-ink/10 bg-night-2/40 text-ink-dim hover:text-ink hover:bg-night-2/70 hover:border-ink/20 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-adobe-soft"
          >
            <Settings className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-5 py-6 pb-20 flex flex-col gap-8">
        {/* ---------- Lámina de portada ---------- */}
        <section className="relative overflow-hidden rounded-2xl border border-ink/10 bg-night-2 shadow-[0_20px_60px_rgba(0,0,0,0.35)]">
          {heroImage ? (
            <img
              src={heroImage}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover object-top opacity-60 saturate-[0.82]"
            />
          ) : null}
          <div
            className="absolute inset-0 bg-gradient-to-t from-night via-night/82 to-night/45"
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(78,142,140,0.16),transparent_55%)]"
            aria-hidden="true"
          />

          <div className="relative flex min-h-[440px] sm:min-h-[500px] flex-col justify-end p-5 sm:p-8">
            <div className="sl-glass max-w-2xl rounded-xl p-5 sm:p-7 flex flex-col gap-5">
              <div className="flex items-center gap-4">
                <ChapacoAvatar size="sm" />
                <div className="flex items-center gap-3 min-w-0">
                  <span className="sl-eyebrow !text-adobe-soft">Realidad aumentada</span>
                  <span className="hidden sm:inline-block h-px w-10 bg-ink/15 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline text-[11px] text-ink-faint tracking-[0.04em] truncate">
                    San Lorenzo, Tarija
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <h2 className="sl-plate-title text-[34px] sm:text-[48px] text-ink">
                  San Lorenzo te cuenta su historia
                </h2>
                <p className="max-w-[48ch] text-[15px] leading-[1.65] text-ink-dim text-pretty">
                  Cuatro lugares del casco histórico para recorrer en 360°, con la voz del
                  guía chapaco contándote por qué importan.
                </p>
              </div>

              <div className="flex flex-col gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={targets.length === 0}
                  onClick={() => onStartPlaceAR(0, false)}
                  className="sl-btn sl-btn--primary w-full shadow-[0_8px_20px_rgba(194,94,56,0.25)]"
                >
                  <Camera className="w-4 h-4" aria-hidden="true" />
                  Abrir la cámara
                </button>
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    disabled={targets.length === 0}
                    onClick={() => onStartPlaceAR(0, true)}
                    className="sl-btn sl-btn--valley flex-1"
                  >
                    <Compass className="w-4 h-4" aria-hidden="true" />
                    Recorrido 360°
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      document
                        .getElementById('mapa-san-lorenzo')
                        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                    }
                    className="sl-btn sl-btn--quiet flex-1 bg-night/20"
                  >
                    <Map className="w-4 h-4" aria-hidden="true" />
                    Ver el mapa
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- Cómo se usa ---------- */}
        <ol className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            {
              n: '01',
              icon: <MapPin className="w-4 h-4 text-adobe" aria-hidden="true" />,
              t: 'Elige un lugar',
              d: 'Ubícalo en el mapa o en el índice.',
            },
            {
              n: '02',
              icon: <Volume2 className="w-4 h-4 text-valley-soft" aria-hidden="true" />,
              t: 'Escucha al guía',
              d: 'Conoce su historia con la voz chapaca.',
            },
            {
              n: '03',
              icon: <Compass className="w-4 h-4 text-sun" aria-hidden="true" />,
              t: 'Recórrelo en 360°',
              d: 'Mira el lugar y descubre sus puntos.',
            },
          ].map((step) => (
            <li
              key={step.n}
              className="sl-glass-soft rounded-lg px-4 py-3.5 flex items-start gap-3"
            >
              <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-night/35 border border-ink/8">
                {step.icon}
              </span>
              <div className="min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-[12px] font-semibold text-ink-faint tabular-nums">
                    {step.n}
                  </span>
                  <p className="text-[13px] font-semibold text-ink leading-tight">{step.t}</p>
                </div>
                <p className="mt-1 text-[12px] leading-relaxed text-ink-dim">{step.d}</p>
              </div>
            </li>
          ))}
        </ol>

        {/* ---------- Pasaporte ---------- */}
        <section
          aria-label="Pasaporte San Lorenzo"
          className="sl-glass-soft rounded-xl px-5 py-5 flex flex-col gap-4"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1.5">
              <span className="sl-eyebrow">Pasaporte San Lorenzo</span>
              <p className="text-[13px] text-ink-dim">Tu progreso por el casco histórico.</p>
            </div>
            <div className="text-right">
              <span className="font-display text-[28px] leading-none text-ink tabular-nums">
                {discoveredCount}
                <span className="text-ink-faint text-[17px]"> / {targets.length}</span>
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="h-1.5 w-full rounded-full bg-night/50 border border-ink/6 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sun-deep via-sun to-sun-soft transition-[width] duration-300 ease-out"
                style={{ width: `${progressPct}%` }}
                aria-hidden="true"
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] text-ink-faint tabular-nums">{progressPct}% completado</span>
              <span className="text-[11px] text-ink-faint">
                {discoveredCount === targets.length && targets.length > 0
                  ? '¡Recorrido completo!'
                  : `${Math.max(targets.length - discoveredCount, 0)} por descubrir`}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap" role="list" aria-label="Lugares descubiertos">
            {targets.map((place, index) => {
              const isDiscovered = discoveredIds.includes(place.id);
              return (
                <span
                  key={place.id}
                  role="listitem"
                  title={isDiscovered ? `${place.title}: descubierto` : `${place.title}: sin descubrir`}
                  className={`w-8 h-8 grid place-items-center rounded-full border text-[11px] font-semibold tabular-nums transition-colors ${
                    isDiscovered
                      ? 'border-sun/70 bg-sun/15 text-sun shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                      : 'border-ink/10 bg-night/30 text-ink-faint'
                  }`}
                >
                  {isDiscovered ? <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> : index + 1}
                </span>
              );
            })}
          </div>
        </section>

        {/* ---------- Lámina del mapa ---------- */}
        <MapSection
          targets={targets}
          discoveredIds={discoveredIds}
          onStartPlaceAR={onStartPlaceAR}
        />

        {/* ---------- Índice de lugares ---------- */}
        <section aria-label="Índice de lugares de San Lorenzo" className="flex flex-col">
          <div className="flex items-end justify-between gap-4 pb-4">
            <div>
              <span className="sl-eyebrow">Índice</span>
              <h2 className="mt-2 font-display text-[26px] sm:text-[30px] font-semibold leading-none text-ink">
                Lugares del casco histórico
              </h2>
            </div>
            <span className="shrink-0 text-[12px] text-ink-faint tabular-nums sl-glass-soft px-2.5 py-1 rounded-md">
              {targets.length} {targets.length === 1 ? 'lugar' : 'lugares'}
            </span>
          </div>

          <div className="sl-rule" />

          {targets.length === 0 ? (
            <div className="sl-glass-soft rounded-xl mt-4 px-6 py-10 text-center">
              <p className="text-sm text-ink-dim text-pretty">
                Todavía no hay lugares cargados. Abre el taller de administración para empezar.
              </p>
            </div>
          ) : (
            <ol className="flex flex-col">
              {targets.map((place, index) => {
                const isDiscovered = discoveredIds.includes(place.id);
                const eraParts = (place.era ?? '')
                  .split('·')
                  .map((part) => part.trim())
                  .filter(Boolean);
                return (
                  <li key={place.id} className="border-b border-rule-soft last:border-b-0">
                    <article className="group grid grid-cols-[88px_1fr] sm:grid-cols-[132px_1fr] gap-4 sm:gap-6 py-5">
                      <div className="relative">
                        <ResilientImage
                          src={place.imageUrl}
                          alt={place.title}
                          fallbackLabel={place.title}
                          className="w-full aspect-square object-cover rounded-lg border border-ink/10 bg-night-2"
                        />
                        {isDiscovered && (
                          <span className="absolute -top-1.5 -right-1.5 w-6 h-6 grid place-items-center rounded-full bg-sun text-night border border-night shadow-md">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col gap-2 min-w-0">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-baseline gap-3 min-w-0">
                            <span className="font-display text-[13px] font-semibold text-adobe-soft/80 tabular-nums shrink-0">
                              {String(index + 1).padStart(2, '0')}
                            </span>
                            <h3 className="font-display text-[20px] sm:text-[23px] font-semibold leading-tight text-ink text-balance">
                              {place.title}
                            </h3>
                          </div>
                          {isDiscovered && (
                            <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium text-sun/90 bg-sun/10 border border-sun/20 px-2 py-1 rounded-md shrink-0">
                              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                              Descubierto
                            </span>
                          )}
                        </div>

                        {eraParts.length > 0 && (
                          <p className="flex flex-wrap items-center gap-2 text-[11px] font-semibold tracking-[0.08em] uppercase text-ink-faint">
                            {eraParts.map((part, partIndex) => (
                              <React.Fragment key={part}>
                                {partIndex > 0 && <Sep />}
                                <span>{part}</span>
                              </React.Fragment>
                            ))}
                          </p>
                        )}

                        {place.locationTag && (
                          <p className="flex items-center gap-1.5 text-[13px] text-ink-dim">
                            <MapPin className="w-3.5 h-3.5 shrink-0 text-adobe" aria-hidden="true" />
                            {place.locationTag}
                          </p>
                        )}

                        {(place.story || place.subtitle) && (
                          <p className="max-w-[62ch] text-[14px] leading-[1.65] text-ink-dim text-pretty line-clamp-3">
                            {place.story || place.subtitle}
                          </p>
                        )}

                        <div className="flex flex-wrap gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => onStartPlaceAR(index, false)}
                            className="sl-btn sl-btn--primary"
                          >
                            <Camera className="w-4 h-4" aria-hidden="true" />
                            Ver en AR
                          </button>
                          <button
                            type="button"
                            onClick={() => onStartPlaceAR(index, true)}
                            className="sl-btn sl-btn--quiet"
                          >
                            <Compass className="w-4 h-4" aria-hidden="true" />
                            360°
                          </button>
                        </div>
                      </div>
                    </article>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {/* ---------- Pie ---------- */}
        <footer className="pt-6 border-t border-rule text-[11.5px] leading-relaxed text-ink-faint flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <span>Prototipo beta. Turismo inteligente de San Lorenzo, Tarija.</span>
          <span>Fotografías de San Lorenzo vía Wikimedia Commons (CC BY-SA).</span>
        </footer>
      </main>
    </div>
  );
};
