/**
 * Constantes geográficas del mapa.
 *
 * Viven aparte de `PlacesMap` a propósito: ese módulo importa Leaflet, y
 * cualquier consumidor de estas constantes (por ejemplo el selector de
 * ubicación del admin) arrastraría el visor de mapa al bundle inicial.
 */

/** Centro del casco histórico de San Lorenzo (Tarija, Bolivia). */
export const SAN_LORENZO_CENTER: [number, number] = [-21.4178, -64.7494];

/**
 * Zoom por defecto del mapa. Los tres lugares del casco están a menos de
 * 150 m entre sí: a z=16 se solapan (29 px de separación) y a z=17 quedan
 * separados (58 px), así que 17 es el mínimo usable para leer los pines.
 */
export const HISTORIC_ZOOM = 17;
