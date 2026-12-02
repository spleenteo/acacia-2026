import { createElement } from 'react';
import { Heart } from 'lucide-react';
import { stripStega } from 'react-datocms/stega';
import type {
  ExpressionSpecification,
  GeoJSONSource,
  Map as MapLibreMap,
  MapOptions,
} from 'maplibre-gl';
import { getAmenityIcon } from '@/lib/amenity-icons';

/**
 * What the apartment map (`PoiMap`) and the Acacia Map page share: the tile
 * styles, the city landmarks layered over them, the translated controls, the
 * place glyph and the popup.
 */

export type MapTheme = 'day' | 'night';

// Vector tiles and styles from OpenFreeMap: free, no key, OSM data. Both styles
// use the same `openmaptiles` source, sprite and fonts, so the landmark layers
// below work on either.
export const STYLE_URLS: Record<MapTheme, string> = {
  day: 'https://tiles.openfreemap.org/styles/positron',
  night: 'https://tiles.openfreemap.org/styles/dark',
};

// OpenMapTiles `poi` classes shown as city landmarks, in display priority:
// where labels collide the earlier class wins. OSM carries no notion of how
// famous a place is (its `rank` is only an order within a tile), so every
// landmark of these kinds is a candidate and collisions thin them out.
const LANDMARK_CLASSES = ['attraction', 'museum', 'monument', 'castle', 'place_of_worship'];
// The landmarks every guest looks for, by their exact OSM `name` (checked in
// the OpenFreeMap tiles): OSM has no notion of fame, so they are named here.
// They get a stronger label and win over every other landmark.
const MAJOR_LANDMARKS = [
  'Cattedrale di Santa Maria del Fiore',
  'Battistero di San Giovanni',
  'Campanile di Giotto',
  "Galleria dell'Accademia",
  'Galleria degli Uffizi',
  'Ponte Vecchio',
  'Palazzo Vecchio',
  'Piazza della Signoria',
  'Palazzo Pitti',
  'Basilica di Santa Croce',
  'Basilica di Santa Maria Novella',
  'Basilica di San Lorenzo',
  'Palazzo del Bargello',
  'Chiesa di Orsanmichele',
  'Basilica di Santa Maria del Santo Spirito',
  'Basilica della Santissima Annunziata',
  'Piazzale Michelangiolo',
];

/** Shows or hides the OSM landmarks besides the famous ones. */
export function setMinorLandmarks(m: MapLibreMap, visible: boolean) {
  if (m.getLayer('acacia-landmarks')) {
    m.setLayoutProperty('acacia-landmarks', 'visibility', visible ? 'visible' : 'none');
  }
}

/** The tiles only carry landmarks (the `poi` layer) from this zoom. */
export const LANDMARK_MIN_ZOOM = 14;

const LANDMARK_INK: Record<MapTheme, { minor: string; major: string; halo: string }> = {
  day: { minor: '#4c5168', major: '#00012a', halo: '#fbf6ec' },
  night: { minor: '#a9adc0', major: '#ffffff', halo: '#2b3568' },
};

/**
 * City landmarks from the OSM data already in the tiles (the styles hide them):
 * quiet labels with their icon, and a bolder layer for the famous ones. Names in
 * the page language when OSM has one. Call again after every `setStyle`.
 */
export function addLandmarkLayers(
  m: MapLibreMap,
  locale: string,
  theme: MapTheme,
  { minor = true }: { minor?: boolean } = {},
) {
  const ink = LANDMARK_INK[theme];
  const name: ExpressionSpecification = ['coalesce', ['get', `name:${locale}`], ['get', 'name']];
  m.addLayer({
    id: 'acacia-landmarks',
    type: 'symbol',
    source: 'openmaptiles',
    'source-layer': 'poi',
    minzoom: LANDMARK_MIN_ZOOM,
    filter: [
      'all',
      ['in', ['get', 'class'], ['literal', LANDMARK_CLASSES]],
      ['!', ['in', ['get', 'name'], ['literal', MAJOR_LANDMARKS]]],
    ],
    layout: {
      // The OSM landmarks besides the famous ones: the Acacia Map can hide them.
      visibility: minor ? 'visible' : 'none',
      'icon-image': ['concat', ['get', 'class'], '_11'],
      'icon-size': 1,
      'text-field': name,
      'text-font': ['Noto Sans Regular'],
      'text-size': 11.5,
      'text-anchor': 'top',
      'text-offset': [0, 0.7],
      'text-max-width': 8,
      'symbol-sort-key': ['index-of', ['get', 'class'], ['literal', LANDMARK_CLASSES]],
    },
    paint: {
      'text-color': ink.minor,
      'text-halo-color': ink.halo,
      'text-halo-width': 1.2,
      'icon-opacity': 0.75,
    },
  });
  // Added last, so its labels are placed first and win any collision.
  m.addLayer({
    id: 'acacia-major-landmarks',
    type: 'symbol',
    source: 'openmaptiles',
    'source-layer': 'poi',
    // Class too: OSM also has a hotel and a town-hall entry named
    // "Palazzo Vecchio".
    filter: [
      'all',
      ['in', ['get', 'class'], ['literal', LANDMARK_CLASSES]],
      ['in', ['get', 'name'], ['literal', MAJOR_LANDMARKS]],
    ],
    layout: {
      'icon-image': ['concat', ['get', 'class'], '_11'],
      'icon-size': 1.25,
      'icon-allow-overlap': true,
      'text-field': name,
      'text-font': ['Noto Sans Bold'],
      'text-size': 13,
      'text-anchor': 'top',
      'text-offset': [0, 0.8],
      'text-max-width': 9,
      // List order: the Duomo wins over the Baptistery and the Campanile.
      'symbol-sort-key': ['index-of', ['get', 'name'], ['literal', MAJOR_LANDMARKS]],
    },
    paint: {
      'text-color': ink.major,
      'text-halo-color': ink.halo,
      'text-halo-width': 1.6,
    },
  });
}

// Both OpenFreeMap styles are neutral (grey by day, black by night): their
// ground, water, parks and buildings are retinted so the map belongs to Acacia,
// warm beige by day and the site's navy by night. Roads and labels stay as
// the styles draw them.
type TintProp = 'background-color' | 'fill-color' | 'fill-outline-color';
const TINTS: Record<MapTheme, [layer: string, prop: TintProp, value: string][]> = {
  day: [
    ['background', 'background-color', '#f6eedf'],
    ['road_area_pier', 'fill-color', '#f6eedf'],
    ['landuse_residential', 'fill-color', '#f1e7d5'],
    ['building', 'fill-color', '#ebdfc8'],
    ['building', 'fill-outline-color', '#e0d2b8'],
    ['park', 'fill-color', '#e6e7cf'],
    ['landcover_wood', 'fill-color', '#dfe2c6'],
    ['water', 'fill-color', '#c6d6d3'],
  ],
  night: [
    ['background', 'background-color', '#2b3568'],
    ['landuse_residential', 'fill-color', '#2e396d'],
    ['landcover_wood', 'fill-color', '#31406c'],
    ['landuse_park', 'fill-color', '#31406c'],
    ['water', 'fill-color', '#7690cc'],
    ['building', 'fill-color', '#252e5e'],
    ['building', 'fill-outline-color', '#3a4577'],
  ],
};

/** Retints the style of `theme` in the site palette. Call after every `setStyle`. */
export function tintMap(m: MapLibreMap, theme: MapTheme) {
  for (const [layer, prop, value] of TINTS[theme]) {
    if (m.getLayer(layer)) m.setPaintProperty(layer, prop, value);
  }
  if (theme !== 'night') return;
  // The dark style draws streets near-black, heavy on the blue: lighten them
  // to a step above the ground, main roads a little more.
  for (const layer of m.getStyle().layers) {
    // Street and place labels carry a near-black halo: match it to the blue.
    if (layer.type === 'symbol' && layer.layout?.['text-field']) {
      m.setPaintProperty(layer.id, 'text-halo-color', '#2b3568');
      continue;
    }
    if (layer.type !== 'line' || !('source-layer' in layer)) continue;
    if (layer['source-layer'] !== 'transportation') continue;
    const major = /motorway|trunk|primary|secondary/.test(layer.id);
    m.setPaintProperty(layer.id, 'line-color', major ? '#5f6aa6' : '#46518c');
  }
}

/** Radius of the dashed walking ring around a home (metres). */
export const WALK_RADIUS_M = 500;

const RING_INK: Record<MapTheme, string> = { day: '#48182f', night: '#ffc680' };

/**
 * Draws the dashed 500 m ring (a few minutes' walk) around `at`, or removes it
 * when `at` is null. Under the landmark labels when they are there. Call again
 * after every `setStyle`, which drops it.
 */
export function setWalkRing(
  m: MapLibreMap,
  at: { latitude: number; longitude: number } | null,
  theme: MapTheme,
) {
  const source = m.getSource('acacia-walk-ring');
  if (!at) {
    if (m.getLayer('acacia-walk-ring')) m.removeLayer('acacia-walk-ring');
    if (m.getLayer('acacia-walk-ring-fill')) m.removeLayer('acacia-walk-ring-fill');
    if (source) m.removeSource('acacia-walk-ring');
    return;
  }
  const data = circlePolygon(at.longitude, at.latitude, WALK_RADIUS_M);
  if (source && 'setData' in source) {
    (source as GeoJSONSource).setData(data);
    return;
  }
  const before = m.getLayer('acacia-landmarks') ? 'acacia-landmarks' : undefined;
  m.addSource('acacia-walk-ring', { type: 'geojson', data });
  m.addLayer(
    {
      id: 'acacia-walk-ring-fill',
      type: 'fill',
      source: 'acacia-walk-ring',
      paint: { 'fill-color': RING_INK[theme], 'fill-opacity': theme === 'day' ? 0.04 : 0.06 },
    },
    before,
  );
  m.addLayer(
    {
      id: 'acacia-walk-ring',
      type: 'line',
      source: 'acacia-walk-ring',
      paint: {
        'line-color': RING_INK[theme],
        'line-width': 1.5,
        'line-opacity': theme === 'day' ? 0.55 : 0.7,
        'line-dasharray': [3, 2.5],
      },
    },
    before,
  );
}

/** A circle of `radius` metres around a point, as a GeoJSON polygon. */
function circlePolygon(lng: number, lat: number, radius: number, steps = 96) {
  const earth = 6371008.8;
  const dLat = (radius / earth) * (180 / Math.PI);
  const dLng = dLat / Math.cos((lat * Math.PI) / 180);
  const ring: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 2 * Math.PI;
    ring.push([lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)]);
  }
  return {
    type: 'Feature' as const,
    properties: {},
    geometry: { type: 'Polygon' as const, coordinates: [ring] },
  };
}

/**
 * Loads MapLibre (≈200 KB) on demand. The library looks for its worker next to
 * its own file, which the bundler moves: point it at the worker emitted as a
 * same-origin asset.
 */
export async function loadMapLibre() {
  const maplibregl = await import('maplibre-gl');
  maplibregl.setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).href);
  return maplibregl;
}

/** MapLibre's control strings, from the `map` messages. */
export function mapLocale(t: (key: MapMessageKey) => string): MapOptions['locale'] {
  return {
    'NavigationControl.ZoomIn': t('zoomIn'),
    'NavigationControl.ZoomOut': t('zoomOut'),
    'Popup.Close': t('close'),
    'Map.Title': t('title'),
    'CooperativeGesturesHandler.WindowsHelpText': t('helpWindows'),
    'CooperativeGesturesHandler.MacHelpText': t('helpMac'),
    'CooperativeGesturesHandler.MobileHelpText': t('helpMobile'),
  };
}
type MapMessageKey =
  'zoomIn' | 'zoomOut' | 'close' | 'title' | 'helpWindows' | 'helpMac' | 'helpMobile';

/** Collapses the compact attribution on load: credits stay one tap away. */
export function collapseAttribution(container: HTMLElement) {
  container
    .querySelector('.maplibregl-ctrl-attrib.maplibregl-compact-show')
    ?.classList.remove('maplibregl-compact-show');
}

/** A place's category icon (Lucide), or a heart when the category has none. */
export function PlaceGlyph({ icon, size = 14 }: { icon?: string | null; size?: number }) {
  // createElement: the icon is looked up from data, not declared in render.
  return createElement(icon ? getAmenityIcon(icon) : Heart, {
    size,
    strokeWidth: 2.25,
    'aria-hidden': true,
  });
}

/** Popup body: the place's name, its category and, when given, a short note. */
export function popupContent(place: {
  name: string;
  category?: string | null;
  description?: string | null;
}): HTMLElement {
  const box = document.createElement('div');
  const add = (className: string, text: string) => {
    const p = document.createElement('p');
    p.className = className;
    p.textContent = stripStega(text);
    box.appendChild(p);
  };
  add('poi-map-popup-name', place.name);
  if (place.category) add('poi-map-popup-category', place.category);
  if (place.description) add('poi-map-popup-description', place.description);
  return box;
}
