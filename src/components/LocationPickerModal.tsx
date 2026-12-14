import React, { useMemo, useState } from 'react';
import { MapPin, Navigation, Trash2, X } from 'lucide-react';
import { SAN_LORENZO_CENTER } from '../data/mapConstants';
import { TargetItem } from '../types/ar';
import { LazyPlacesMap } from './LazyPlacesMap';
import type { MapPlace } from './PlacesMap';

interface LocationPickerModalProps {
  target: TargetItem;
  /** Lugares con coordenadas, para usarlos de contexto en el mapa. */
  places: MapPlace[];
  onClose: () => void;
  onSave: (lat: number, lng: number) => void;
  onClear: () => void;
}

/**
 * Selector de ubicación del modo administrador. Reutiliza el mismo patrón
 * que la colocación de hotspots 360°: tocar la escena abre el diálogo de
 * confirmación y se guarda al cerrar.
 */
export const LocationPickerModal: React.FC<LocationPickerModalProps> = ({
  target,
  places,
  onClose,
  onSave,
  onClear,
}) => {
  const hasExisting =
    typeof target.lat === 'number' && typeof target.lng === 'number';

  const [picked, setPicked] = useState<{ lat: number; lng: number }>(() =>
    hasExisting
      ? { lat: target.lat!, lng: target.lng! }
      : { lat: SAN_LORENZO_CENTER[0], lng: SAN_LORENZO_CENTER[1] }
  );

  const contextPlaces = useMemo(
    () => places.filter((place) => place.target.id !== target.id),
    [places, target.id]
  );

  const title = target.title || target.fileName || 'Lugar';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Ubicación de ${title}`}
      onClick={onClose}
      className="animate-fade-slide-up fixed inset-0 z-50 flex items-center justify-center bg-night/88 p-4"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-md rounded-lg border border-rule bg-[#17181f] p-5 flex flex-col gap-4 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-md bg-adobe/12 border border-adobe/30 text-adobe-soft inline-flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="font-display text-[17px] font-semibold text-ink truncate">
                Ubicación del lugar
              </h3>
              <p className="mt-0.5 text-[11px] text-ink-faint truncate">{title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar selector de ubicación"
            className="w-9 h-9 rounded-md border border-rule bg-night-2 text-ink-dim hover:text-ink inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="relative h-[320px] rounded-md overflow-hidden border border-rule bg-night">
          <React.Suspense
            fallback={
              <div className="absolute inset-0 flex items-center justify-center bg-night">
                <span className="sl-eyebrow">Cargando mapa…</span>
              </div>
            }
          >
            <LazyPlacesMap
              className="h-full w-full"
              variant="picker"
              places={contextPlaces}
              center={[picked.lat, picked.lng]}
              zoom={16}
              pickedLocation={picked}
              onPickLocation={(lat, lng) => setPicked({ lat, lng })}
              ariaLabel="Toca el mapa para ubicar el lugar"
            />
          </React.Suspense>
        </div>

        <div className="flex flex-col gap-2">
          <p className="flex items-center gap-1.5 text-[12px] text-ink-dim">
            <Navigation className="w-3.5 h-3.5 shrink-0 text-valley-soft" aria-hidden="true" />
            Toca el mapa para mover el punto, o arrastra el marcador para ajustarlo.
          </p>
          <span className="sl-chip !text-valley-soft !text-[12px] self-start">
            {picked.lat.toFixed(6)}, {picked.lng.toFixed(6)}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {hasExisting && (
            <button type="button" onClick={onClear} className="sl-btn sl-btn--danger">
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              Quitar ubicación
            </button>
          )}
          <div className="flex flex-1 gap-2 min-w-[220px]">
            <button type="button" onClick={onClose} className="sl-btn sl-btn--quiet flex-1">
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => onSave(picked.lat, picked.lng)}
              className="sl-btn sl-btn--primary flex-1"
            >
              Guardar ubicación
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
