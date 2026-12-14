import React, { useCallback, useEffect, useRef } from 'react';
import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { HISTORIC_ZOOM, SAN_LORENZO_CENTER } from '../data/mapConstants';
import { TargetItem } from '../types/ar';

export { HISTORIC_ZOOM, SAN_LORENZO_CENTER };

const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/** Dos pines más próximos que esto (en píxeles) se agrupan en uno. */
const CLUSTER_RADIUS_PX = 46;

/** Distancia en metros para decidir qué lugares forman el casco histórico. */
const TOWN_RADIUS_M = 500;

const MIN_ZOOM = 11;
const MAX_ZOOM = 19;

export interface MapPlace {
  target: TargetItem;
  /** Índice dentro del array `targets` de la app, para abrir la escena correcta. */
  index: number;
}

export interface PlacesMapActions {
  /** Encuadra todos los lugares con coordenadas. */
  fitAll: () => void;
  /** Encuadra únicamente el casco histórico (el grupo de lugares más cercano). */
  focusTown: () => void;
}

interface PlacesMapProps {
  places: MapPlace[];
  discoveredIds?: string[];
  center?: L.LatLngExpression;
  zoom?: number;
  /** Modo explorador: los pines abren la vista 360° del lugar. */
  variant?: 'explore' | 'picker';
  onSelectPlace?: (place: MapPlace) => void;
  onMapReady?: (actions: PlacesMapActions) => void;
  /** Modo admin: posición elegida actualmente. */
  pickedLocation?: { lat: number; lng: number } | null;
  onPickLocation?: (lat: number, lng: number) => void;
  ariaLabel?: string;
  className?: string;
}

function hasCoords(target: TargetItem): boolean {
  return typeof target.lat === 'number' && typeof target.lng === 'number';
}

function placeLabel(place: MapPlace): string {
  return place.target.title || place.target.fileName || `Lugar ${place.index + 1}`;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });
}

function placeIcon(index: number, discovered: boolean): L.DivIcon {
  const variant = discovered ? 'sl-map-pin sl-map-pin--discovered' : 'sl-map-pin';
  return L.divIcon({
    className: 'sl-map-icon',
    html: `<span class="${variant}">${discovered ? '✓' : index + 1}</span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

function clusterIcon(count: number): L.DivIcon {
  return L.divIcon({
    className: 'sl-map-icon',
    html: `<span class="sl-map-pin sl-map-pin--cluster">${count}</span>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });
}

function ghostIcon(): L.DivIcon {
  return L.divIcon({
    className: 'sl-map-icon',
    html: '<span class="sl-map-ghost"></span>',
    iconSize: [12, 12],
    iconAnchor: [6, 6],
  });
}

function pickedIcon(): L.DivIcon {
  return L.divIcon({
    className: 'sl-map-icon',
    html: '<span class="sl-map-pin sl-map-pin--picked"></span>',
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

function distanceMeters(a: L.LatLngTuple, b: L.LatLngTuple): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.sin(dLng / 2) ** 2 * Math.cos(toRad(a[0])) * Math.cos(toRad(b[0]));
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Agrupa por proximidad en píxeles. Al alejar el mapa, los lugares del casco
 * histórico (a menos de 150 m uno del otro) se funden en un único marcador.
 */
function groupByProximity<T>(items: T[], getPoint: (item: T) => L.Point): T[][] {
  const groups: T[][] = [];
  const used = new Set<number>();

  for (let i = 0; i < items.length; i += 1) {
    if (used.has(i)) continue;
    const group = [items[i]];
    used.add(i);
    const anchor = getPoint(items[i]);
    for (let j = i + 1; j < items.length; j += 1) {
      if (used.has(j)) continue;
      if (anchor.distanceTo(getPoint(items[j])) <= CLUSTER_RADIUS_PX) {
        group.push(items[j]);
        used.add(j);
      }
    }
    groups.push(group);
  }

  return groups;
}

/** Mayor grupo de lugares cuyos miembros están a menos de `radiusM` entre sí. */
function largestTownGroup(places: MapPlace[], radiusM: number): MapPlace[] {
  let best: MapPlace[] = [];
  const used = new Set<number>();

  for (let i = 0; i < places.length; i += 1) {
    if (used.has(i)) continue;
    const anchor: L.LatLngTuple = [places[i].target.lat!, places[i].target.lng!];
    const group = [places[i]];
    used.add(i);
    for (let j = i + 1; j < places.length; j += 1) {
      if (used.has(j)) continue;
      const other: L.LatLngTuple = [places[j].target.lat!, places[j].target.lng!];
      if (distanceMeters(anchor, other) <= radiusM) {
        group.push(places[j]);
        used.add(j);
      }
    }
    if (group.length > best.length) best = group;
  }

  return best.length > 0 ? best : places;
}

export const PlacesMap: React.FC<PlacesMapProps> = ({
  places,
  discoveredIds = [],
  center = SAN_LORENZO_CENTER,
  zoom = HISTORIC_ZOOM,
  variant = 'explore',
  onSelectPlace,
  onMapReady,
  pickedLocation = null,
  onPickLocation,
  ariaLabel = 'Mapa de los lugares de San Lorenzo',
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const placesLayerRef = useRef<L.LayerGroup | null>(null);
  const pickerLayerRef = useRef<L.LayerGroup | null>(null);
  const pickedMarkerRef = useRef<L.Marker | null>(null);

  // Ref con los props más recientes: el bucle de Leaflet corre fuera de React
  // y no debe releer props closures obsoletas.
  const propsRef = useRef({
    places,
    discoveredIds,
    variant,
    pickedLocation,
    onSelectPlace,
    onPickLocation,
    onMapReady,
  });
  propsRef.current = {
    places,
    discoveredIds,
    variant,
    pickedLocation,
    onSelectPlace,
    onPickLocation,
    onMapReady,
  };

  const rebuildMarkers = useCallback(() => {
    const map = mapRef.current;
    const layer = placesLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    const current = propsRef.current;
    const located = current.places.filter((place) => hasCoords(place.target));

    // En modo admin los demás lugares son solo contexto, sin interacción.
    if (current.variant === 'picker') {
      located.forEach((place) => {
        L.marker([place.target.lat!, place.target.lng!], {
          icon: ghostIcon(),
          interactive: false,
          keyboard: false,
        }).addTo(layer);
      });
      return;
    }

    const projected = located.map((place) => ({
      place,
      point: map.latLngToContainerPoint([place.target.lat!, place.target.lng!]),
    }));

    groupByProximity(projected, (entry) => entry.point).forEach((group) => {
      if (group.length === 1) {
        const { place } = group[0];
        const discovered = current.discoveredIds.includes(place.target.id);
        const label = placeLabel(place);
        const marker = L.marker([place.target.lat!, place.target.lng!], {
          icon: placeIcon(place.index, discovered),
          keyboard: true,
          riseOnHover: true,
        });
        marker.bindTooltip(escapeHtml(label), { direction: 'top', offset: [0, -18] });
        marker.on('click', () => {
          propsRef.current.onSelectPlace?.(place);
        });
        marker.addTo(layer);
        const element = marker.getElement();
        if (element) {
          element.setAttribute('role', 'button');
          element.setAttribute('aria-label', `Abrir vista 360° de ${label}`);
        }
        return;
      }

      // Varios lugares juntos: un único marcador con el contador.
      const lat = group.reduce((sum, entry) => sum + entry.place.target.lat!, 0) / group.length;
      const lng = group.reduce((sum, entry) => sum + entry.place.target.lng!, 0) / group.length;
      const marker = L.marker([lat, lng], {
        icon: clusterIcon(group.length),
        keyboard: true,
      });
      marker.bindTooltip(`${group.length} lugares — acércate para verlos`, {
        direction: 'top',
        offset: [0, -20],
      });
      marker.on('click', () => {
        map.flyTo([lat, lng], HISTORIC_ZOOM, { duration: 0.6 });
      });
      marker.addTo(layer);
    });
  }, []);

  // Creación del mapa (una sola vez).
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const map = L.map(container, {
      center,
      zoom,
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      scrollWheelZoom: false,
      zoomControl: true,
      // La atribución va abajo a la izquierda: abajo a la derecha tapaba el
      // pin del lugar más cercano al borde inferior.
      attributionControl: false,
    });
    mapRef.current = map;

    L.control.attribution({ position: 'bottomleft' }).addTo(map);

    L.tileLayer(TILE_URL, {
      attribution: TILE_ATTRIBUTION,
      maxZoom: MAX_ZOOM,
      crossOrigin: true,
    }).addTo(map);

    placesLayerRef.current = L.layerGroup().addTo(map);
    pickerLayerRef.current = L.layerGroup().addTo(map);

    const located = () => propsRef.current.places.filter((place) => hasCoords(place.target));

    const actions: PlacesMapActions = {
      fitAll: () => {
        const current = located();
        if (current.length === 0) return;
        map.fitBounds(
          L.latLngBounds(current.map((place) => [place.target.lat!, place.target.lng!] as L.LatLngTuple)),
          { padding: [48, 48], maxZoom: HISTORIC_ZOOM }
        );
      },
      focusTown: () => {
        const current = located();
        if (current.length === 0) return;
        const town = largestTownGroup(current, TOWN_RADIUS_M);
        map.flyToBounds(
          L.latLngBounds(town.map((place) => [place.target.lat!, place.target.lng!] as L.LatLngTuple)),
          { padding: [56, 56], maxZoom: HISTORIC_ZOOM, duration: 0.6 }
        );
      },
    };
    propsRef.current.onMapReady?.(actions);

    map.on('zoomend', rebuildMarkers);
    map.on('click', (event: L.LeafletMouseEvent) => {
      if (propsRef.current.variant !== 'picker') return;
      propsRef.current.onPickLocation?.(event.latlng.lat, event.latlng.lng);
    });

    map.invalidateSize();
    const frame = requestAnimationFrame(() => map.invalidateSize());
    rebuildMarkers();

    return () => {
      cancelAnimationFrame(frame);
      map.remove();
      mapRef.current = null;
      placesLayerRef.current = null;
      pickerLayerRef.current = null;
      pickedMarkerRef.current = null;
    };
    // El mapa se crea una vez; los cambios de props se resuelven en otros efectos.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reconstruye los pines cuando cambian los lugares o su estado.
  useEffect(() => {
    rebuildMarkers();
  }, [rebuildMarkers, places, discoveredIds, variant]);

  // Marcador arrastrable del selector de ubicación (modo admin).
  useEffect(() => {
    const layer = pickerLayerRef.current;
    if (!layer) return;

    if (variant !== 'picker') {
      pickedMarkerRef.current = null;
      layer.clearLayers();
      return;
    }

    const picked = pickedLocation;
    if (!picked) {
      pickedMarkerRef.current = null;
      layer.clearLayers();
      return;
    }

    if (pickedMarkerRef.current) {
      pickedMarkerRef.current.setLatLng([picked.lat, picked.lng]);
      return;
    }

    const marker = L.marker([picked.lat, picked.lng], {
      icon: pickedIcon(),
      draggable: true,
      keyboard: true,
    });
    marker.on('dragend', () => {
      const position = marker.getLatLng();
      propsRef.current.onPickLocation?.(position.lat, position.lng);
    });
    marker.addTo(layer);
    pickedMarkerRef.current = marker;
  }, [variant, pickedLocation?.lat, pickedLocation?.lng]);

  return (
    <div
      ref={containerRef}
      className={`sl-map ${className}`}
      role="application"
      aria-label={ariaLabel}
    />
  );
};

export default PlacesMap;
