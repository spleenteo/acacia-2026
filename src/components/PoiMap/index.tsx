'use client';

import { useEffect, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useLocale, useTranslations } from 'next-intl';
import { stripStega } from 'react-datocms/stega';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  addLandmarkLayers,
  collapseAttribution,
  LANDMARK_MIN_ZOOM,
  loadMapLibre,
  mapLocale,
  PlaceGlyph,
  popupContent,
  STYLE_URLS,
  tintMap,
} from './core';

export { PlaceGlyph };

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

// Radius of the dashed ring around the home (metres).
const WALK_RADIUS_M = 500;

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
      const maplibregl = await loadMapLibre();
      if (cancelled) return;

      const wide = window.matchMedia('(min-width: 720px)').matches;
      const m = new maplibregl.Map({
        container,
        style: STYLE_URLS.day,
        center: [home.longitude, home.latitude],
        zoom: 15,
        cooperativeGestures: true,
        attributionControl: false,
        locale: mapLocale(t),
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
        tintMap(m, 'day');
        addLandmarkLayers(m, locale, 'day');
        collapseAttribution(container);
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
