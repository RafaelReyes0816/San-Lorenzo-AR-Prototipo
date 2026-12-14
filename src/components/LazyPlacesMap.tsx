import { lazy } from 'react';

/**
 * Carga diferida de Leaflet: mantiene el visor de mapa fuera del bundle
 * inicial (mismo patrón que `Sphere360Viewer` dentro de `CameraView`).
 */
export const LazyPlacesMap = lazy(() => import('./PlacesMap'));
