'use client';

import { createElement, useEffect, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Heart } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { stripStega } from 'react-datocms/stega';
import 'maplibre-gl/dist/maplibre-gl.css';
import { getAmenityIcon } from '@/lib/amenity-icons';

export type MapPlace = {
  id: string;
  name: string;
  category?: string | null;
  /** Lucide name from the place's category (poi_category.icon); a heart without one. */
  icon?: string | null;
  latitude: number;
  longitude: number;
};

type Props = {
  /** The apartment: the map centres on it and gives it the larger marker. */
  home: { latitude: number; longitude: number; label: string };
  /** POIs of the apartment's district, each with its own smaller marker. */
  places?: MapPlace[];
  /** Left inset (px) kept clear from md up, where a card overlays the map. */
  overlayInset?: number;
  className?: string;
};

// Vector tiles and style from OpenFreeMap: free, no key, OSM data.
const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';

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

// Radius of the dashed ring around the home (metres).
const WALK_RADIUS_M = 500;

// The tiles only carry these places from zoom 14.
const LANDMARK_MIN_ZOOM = 14;

// Lucide "house" path, inlined: the home marker is a plain DOM node.
const HOUSE_SVG =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';

/**
 * Interactive map of the apartment and the POIs of its district (MapLibre on
 * OpenFreeMap tiles). The library loads only when the map nears the viewport.
 * Scroll-zoom needs Ctrl/⌘ (two fingers on touch) so the page keeps scrolling.
 */
export default function PoiMap({ home, places = [], overlayInset = 0, className }: Props) {
  const t = useTranslations('map');
  const locale = useLocale();
  const containerRef = useRef<HTMLDivElement>(null);

  // Strings and data are read once per mount; plain values keep the effect stable.
  const homeKey = `${home.latitude},${home.longitude}`;
  const placesKey = places.map((p) => p.id).join(',');

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let map: import('maplibre-gl').Map | null = null;
    let cancelled = false;
    // React roots inside the marker nodes, unmounted with the map.
    const roots: Root[] = [];

    const build = async () => {
      const maplibregl = await import('maplibre-gl');
      if (cancelled) return;
      // The library looks for its worker next to its own file, which the
      // bundler moves: point it at the worker emitted as a same-origin asset.
      maplibregl.setWorkerUrl(
        new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).href,
      );

      const wide = window.matchMedia('(min-width: 720px)').matches;
      const m = new maplibregl.Map({
        container,
        style: STYLE_URL,
        center: [home.longitude, home.latitude],
        zoom: 15,
        cooperativeGestures: true,
        attributionControl: false,
        locale: {
          'NavigationControl.ZoomIn': t('zoomIn'),
          'NavigationControl.ZoomOut': t('zoomOut'),
          'Popup.Close': t('close'),
          'Map.Title': t('title'),
          'CooperativeGesturesHandler.WindowsHelpText': t('helpWindows'),
          'CooperativeGesturesHandler.MacHelpText': t('helpMac'),
          'CooperativeGesturesHandler.MobileHelpText': t('helpMobile'),
        },
      });
      map = m;
      m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
      // Credits stay one tap away (an "i" button) instead of a bar over the map.
      m.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');
      m.once('load', () => {
        // A dashed 500 m ring around the home: a few minutes' walk at a glance.
        m.addSource('acacia-walk-ring', {
          type: 'geojson',
          data: circlePolygon(home.longitude, home.latitude, WALK_RADIUS_M),
        });
        m.addLayer({
          id: 'acacia-walk-ring-fill',
          type: 'fill',
          source: 'acacia-walk-ring',
          paint: { 'fill-color': '#48182f', 'fill-opacity': 0.04 },
        });
        m.addLayer({
          id: 'acacia-walk-ring',
          type: 'line',
          source: 'acacia-walk-ring',
          paint: {
            'line-color': '#48182f',
            'line-width': 1.5,
            'line-opacity': 0.55,
            'line-dasharray': [3, 2.5],
          },
        });

        // City landmarks from the OSM data already in the tiles (Positron hides
        // them): quiet grey labels with their icon, under our own markers.
        // Names in the page language when OSM has one.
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
            'icon-image': ['concat', ['get', 'class'], '_11'],
            'icon-size': 1,
            'text-field': ['coalesce', ['get', `name:${locale}`], ['get', 'name']],
            'text-font': ['Noto Sans Regular'],
            'text-size': 11.5,
            'text-anchor': 'top',
            'text-offset': [0, 0.7],
            'text-max-width': 8,
            'symbol-sort-key': ['index-of', ['get', 'class'], ['literal', LANDMARK_CLASSES]],
          },
          paint: {
            'text-color': '#4c5168',
            'text-halo-color': '#ffffff',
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
            'text-field': ['coalesce', ['get', `name:${locale}`], ['get', 'name']],
            'text-font': ['Noto Sans Bold'],
            'text-size': 13,
            'text-anchor': 'top',
            'text-offset': [0, 0.8],
            'text-max-width': 9,
            // List order: the Duomo wins over the Baptistery and the Campanile.
            'symbol-sort-key': ['index-of', ['get', 'name'], ['literal', MAJOR_LANDMARKS]],
          },
          paint: {
            'text-color': '#00012a',
            'text-halo-color': '#ffffff',
            'text-halo-width': 1.6,
          },
        });
        container
          .querySelector('.maplibregl-ctrl-attrib.maplibregl-compact-show')
          ?.classList.remove('maplibregl-compact-show');
      });

      // POIs first, so the home marker paints on top where they overlap.
      for (const place of places) {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'poi-map-marker';
        const root = createRoot(el);
        root.render(<PlaceGlyph icon={place.icon} />);
        roots.push(root);
        el.setAttribute('aria-label', stripStega(place.name));
        const popup = new maplibregl.Popup({ offset: 16, closeButton: false }).setDOMContent(
          popupContent(place),
        );
        new maplibregl.Marker({ element: el })
          .setLngLat([place.longitude, place.latitude])
          .setPopup(popup)
          .addTo(m);
      }

      const homeEl = document.createElement('div');
      homeEl.className = 'poi-map-home';
      homeEl.innerHTML = HOUSE_SVG;
      homeEl.setAttribute('role', 'img');
      homeEl.setAttribute('aria-label', home.label);
      new maplibregl.Marker({ element: homeEl, anchor: 'bottom', offset: [0, 0] })
        .setLngLat([home.longitude, home.latitude])
        .addTo(m);

      // Frame the home and its district's places; never closer than street
      // level, and clear of the overlay card on wider screens.
      if (places.length > 0) {
        const bounds = new maplibregl.LngLatBounds(
          [home.longitude, home.latitude],
          [home.longitude, home.latitude],
        );
        // Each place is mirrored through the home too, so the home stays in
        // the middle of the frame rather than at one edge of it.
        places.forEach((p) => {
          bounds.extend([p.longitude, p.latitude]);
          bounds.extend([2 * home.longitude - p.longitude, 2 * home.latitude - p.latitude]);
        });
        m.fitBounds(bounds, {
          padding: { top: 56, bottom: 40, right: 56, left: wide ? overlayInset + 40 : 40 },
          maxZoom: 16,
          animate: false,
        });
        // Never wider than the zoom where the landmarks appear.
        if (m.getZoom() < LANDMARK_MIN_ZOOM) m.setZoom(LANDMARK_MIN_ZOOM);
      }
    };

    // Load the library (≈200 KB) only when the map is about to be seen.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          observer.disconnect();
          void build();
        }
      },
      { rootMargin: '400px' },
    );
    observer.observe(container);

    return () => {
      cancelled = true;
      observer.disconnect();
      map?.remove();
      // Unmount after this commit: React warns on a synchronous unmount here.
      setTimeout(() => roots.forEach((r) => r.unmount()));
    };
    // homeKey / placesKey stand for home and places; t is stable per locale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [homeKey, placesKey, overlayInset, locale]);

  return <div ref={containerRef} className={className} aria-label={t('title')} />;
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

function popupContent(place: MapPlace): HTMLElement {
  const box = document.createElement('div');
  const name = document.createElement('p');
  name.className = 'poi-map-popup-name';
  name.textContent = stripStega(place.name);
  box.appendChild(name);
  if (place.category) {
    const category = document.createElement('p');
    category.className = 'poi-map-popup-category';
    category.textContent = stripStega(place.category);
    box.appendChild(category);
  }
  return box;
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
