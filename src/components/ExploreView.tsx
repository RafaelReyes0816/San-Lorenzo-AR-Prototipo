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

  return (
    <div className="min-h-screen overflow-x-hidden bg-night text-ink font-body">
      {/* ---------- Cabecera ---------- */}
      <header className="sticky top-0 z-30 bg-night/92 backdrop-blur-md">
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
            className="w-9 h-9 shrink-0 inline-flex items-center justify-center rounded-md border border-rule text-ink-dim hover:text-ink hover:border-ink-faint transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="sl-rule" />
      </header>

      <main className="max-w-5xl mx-auto px-5 py-6 pb-20 flex flex-col gap-9">
        {/* ---------- Lámina de portada ---------- */}
        <section className="relative overflow-hidden rounded-xl border border-rule bg-night-2">
          {heroImage ? (
            <img
              src={heroImage}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover object-top opacity-70"
            />
          ) : null}
          <div
            className="absolute inset-0 bg-gradient-to-t from-night via-night/82 to-night/58"
            aria-hidden="true"
          />

          <div className="relative flex min-h-[430px] sm:min-h-[490px] flex-col justify-end gap-5 p-6 sm:p-9">
            <div className="flex items-center gap-5">
              <ChapacoAvatar size="sm" />
              <span className="sl-eyebrow !text-ink-dim relative z-10">Realidad aumentada</span>
            </div>

            <h2 className="sl-plate-title text-[34px] sm:text-[48px] text-ink">
              San Lorenzo te cuenta su historia
            </h2>

            <p className="max-w-[48ch] text-[15px] leading-[1.6] text-ink-dim text-pretty">
              Cuatro lugares del casco histórico para recorrer en 360°, con la voz del
              guía chapaco contándote por qué importan.
            </p>

            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                disabled={targets.length === 0}
                onClick={() => onStartPlaceAR(0, false)}
                className="sl-btn sl-btn--primary w-full"
              >
                <Camera className="w-4 h-4" aria-hidden="true" />
                Abrir la cámara
              </button>
              <div className="flex gap-2">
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
                  className="sl-btn sl-btn--quiet flex-1"
                >
                  <Map className="w-4 h-4" aria-hidden="true" />
                  Ver el mapa
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- Cómo se usa ---------- */}
        <ol className="grid grid-cols-3 gap-3 px-1">
          {[
            { n: '01', icon: <MapPin className="w-3.5 h-3.5 text-adobe" aria-hidden="true" />, t: 'Elige un lugar' },
            { n: '02', icon: <Volume2 className="w-3.5 h-3.5 text-valley" aria-hidden="true" />, t: 'Escucha al guía' },
            { n: '03', icon: <Compass className="w-3.5 h-3.5 text-sun" aria-hidden="true" />, t: 'Recórrelo en 360°' },
          ].map((step) => (
            <li key={step.n} className="flex items-center gap-2 text-[12.5px] text-ink-dim">
              <span className="font-display text-[12.5px] font-semibold text-ink-faint tabular-nums">
                {step.n}
              </span>
              {step.icon}
              <span className="leading-tight">{step.t}</span>
            </li>
          ))}
        </ol>

        {/* ---------- Pasaporte ---------- */}
        <section
          aria-label="Pasaporte San Lorenzo"
          className="rounded-lg border border-dashed border-rule px-5 py-4 flex flex-wrap items-center gap-x-6 gap-y-3"
        >
          <div className="flex flex-col gap-1">
            <span className="sl-eyebrow">Pasaporte San Lorenzo</span>
            <span className="font-display text-[26px] leading-none text-ink tabular-nums">
              {discoveredCount}
              <span className="text-ink-faint text-[17px]"> / {targets.length}</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5" role="list" aria-label="Lugares descubiertos">
            {targets.map((place, index) => {
              const isDiscovered = discoveredIds.includes(place.id);
              return (
                <span
                  key={place.id}
                  role="listitem"
                  title={
                    isDiscovered
                      ? `${place.title}: descubierto`
                      : `${place.title}: sin descubrir`
                  }
                  className={`w-7 h-7 grid place-items-center rounded-full border text-[11px] font-semibold tabular-nums ${
                    isDiscovered
                      ? 'border-sun bg-sun/15 text-sun'
                      : 'border-rule text-ink-faint'
                  }`}
                >
                  {isDiscovered ? (
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    index + 1
                  )}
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
          <div className="flex items-end justify-between gap-4 pb-3">
            <div>
              <span className="sl-eyebrow">Índice</span>
              <h2 className="mt-2 font-display text-[26px] sm:text-[30px] font-semibold leading-none text-ink">
                Lugares del casco histórico
              </h2>
            </div>
            <span className="shrink-0 text-[12px] text-ink-faint tabular-nums">
              {targets.length} {targets.length === 1 ? 'lugar' : 'lugares'}
            </span>
          </div>

          <div className="sl-rule" />

          {targets.length === 0 ? (
            <p className="py-8 text-sm text-ink-dim text-pretty">
              Todavía no hay lugares cargados. Abre el taller de administración para
              empezar.
            </p>
          ) : (
            <ol>
              {targets.map((place, index) => {
                const isDiscovered = discoveredIds.includes(place.id);
                const eraParts = (place.era ?? '')
                  .split('·')
                  .map((part) => part.trim())
                  .filter(Boolean);
                return (
                  <li key={place.id} className="border-b border-rule-soft last:border-b-0">
                    <article className="grid grid-cols-[84px_1fr] sm:grid-cols-[120px_1fr] gap-4 sm:gap-6 py-5">
                      <div className="relative">
                        <ResilientImage
                          src={place.imageUrl}
                          alt={place.title}
                          fallbackLabel={place.title}
                          className="w-full aspect-square object-cover rounded-md border border-rule"
                        />
                        {isDiscovered && (
                          <span className="absolute -top-1.5 -right-1.5 w-5 h-5 grid place-items-center rounded-full bg-sun text-night border border-night">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col gap-2 min-w-0">
                        <div className="flex items-baseline gap-3">
                          <span className="font-display text-[13px] font-semibold text-ink-faint tabular-nums">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <h3 className="font-display text-[20px] sm:text-[23px] font-semibold leading-tight text-ink text-balance">
                            {place.title}
                          </h3>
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
                          <p className="max-w-[62ch] text-[14px] leading-[1.6] text-ink-dim text-pretty line-clamp-3">
                            {place.story || place.subtitle}
                          </p>
                        )}

                        <div className="flex flex-wrap gap-2 pt-1">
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
