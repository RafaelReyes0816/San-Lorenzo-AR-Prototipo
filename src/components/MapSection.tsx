import React, { useMemo, useRef } from 'react';
import { Compass, Crosshair, MapPin } from 'lucide-react';
import { TargetItem } from '../types/ar';
import { LazyPlacesMap } from './LazyPlacesMap';
import type { MapPlace, PlacesMapActions } from './PlacesMap';

interface MapSectionProps {
  targets: TargetItem[];
  discoveredIds: string[];
  onStartPlaceAR: (index: number, startIn360?: boolean) => void;
}

/**
 * Lámina del mapa en la portada. Tocar un pin abre la vista 360° del lugar.
 */
export const MapSection: React.FC<MapSectionProps> = ({
  targets,
  discoveredIds,
  onStartPlaceAR,
}) => {
  const actionsRef = useRef<PlacesMapActions | null>(null);

  const places = useMemo<MapPlace[]>(
    () =>
      targets
        .map((target, index) => ({ target, index }))
        .filter(
          (place) =>
            typeof place.target.lat === 'number' && typeof place.target.lng === 'number'
        ),
    [targets]
  );

  const mappedCount = places.length;

  return (
    <section
      id="mapa-san-lorenzo"
      aria-label="Mapa de los lugares de San Lorenzo"
      className="flex flex-col scroll-mt-20"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4">
        <div>
          <span className="sl-eyebrow">Plano</span>
          <h2 className="mt-2 font-display text-[26px] sm:text-[30px] font-semibold leading-none text-ink">
            Mapa de San Lorenzo
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => actionsRef.current?.focusTown()}
            disabled={mappedCount === 0}
            className="sl-btn sl-btn--quiet !min-h-9 !px-3 !py-1.5 !text-[12px] bg-night-2/30 backdrop-blur-sm"
          >
            <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
            Casco histórico
          </button>
          <button
            type="button"
            onClick={() => actionsRef.current?.fitAll()}
            disabled={mappedCount === 0}
            className="sl-btn sl-btn--quiet !min-h-9 !px-3 !py-1.5 !text-[12px] bg-night-2/30 backdrop-blur-sm"
          >
            <Compass className="w-3.5 h-3.5" aria-hidden="true" />
            Ver todo
          </button>
        </div>
      </div>

      {mappedCount === 0 ? (
        <div className="sl-glass-soft rounded-xl flex flex-col items-center justify-center gap-2 px-6 py-16 text-center border-dashed">
          <MapPin className="w-6 h-6 text-ink-faint" aria-hidden="true" />
          <p className="text-sm text-ink-dim text-pretty">
            Ningún lugar tiene ubicación asignada todavía. Abre el taller de
            administración para ubicarlos en el plano.
          </p>
        </div>
      ) : (
        <figure className="m-0 flex flex-col">
          <div className="relative rounded-xl overflow-hidden border border-ink/10 bg-night shadow-[0_16px_40px_rgba(0,0,0,0.32)]">
            <LazyPlacesMap
              className="h-[380px] w-full sm:h-[440px]"
              places={places}
              discoveredIds={discoveredIds}
              onMapReady={(actions) => {
                actionsRef.current = actions;
              }}
              onSelectPlace={(place) => onStartPlaceAR(place.index, true)}
            />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-night/35 to-transparent" aria-hidden="true" />
          </div>
          <figcaption className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-3 text-[12px] text-ink-faint">
            <span className="inline-flex items-center gap-2 sl-glass-soft px-2.5 py-1.5 rounded-md">
              <span className="w-1.5 h-1.5 rounded-full bg-valley-soft" aria-hidden="true" />
              {mappedCount} {mappedCount === 1 ? 'lugar con ubicación' : 'lugares con ubicación'}
              {mappedCount < targets.length ? ` · ${targets.length - mappedCount} en el índice` : ''}
            </span>
            <span>Toca un lugar para abrir su recorrido 360°</span>
          </figcaption>
        </figure>
      )}
    </section>
  );
};
