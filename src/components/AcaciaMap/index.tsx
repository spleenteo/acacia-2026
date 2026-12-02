'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  House,
  Landmark,
  MapPinned,
  Moon,
  Sun,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { stripStega } from 'react-datocms/stega';
import 'maplibre-gl/dist/maplibre-gl.css';
import HomeCard from './HomeCard';
import PlaceCard from './PlaceCard';
import type { Map as MapLibreMap, Marker } from 'maplibre-gl';
import {
  addLandmarkLayers,
  collapseAttribution,
  loadMapLibre,
  mapLocale,
  type MapTheme,
  PlaceGlyph,
  setMinorLandmarks,
  setWalkRing,
  STYLE_URLS,
  tintMap,
} from '@/components/PoiMap/core';

export type AcaciaMapCategory = {
  id: string;
  name: string;
  icon: string | null;
  /** Marker and legend colour, see ./colors. */
  color: string;
};

export type AcaciaMapPlace = {
  id: string;
  name: string;
  description: string | null;
  instagram: string | null;
  image: { url: string; alt: string | null } | null;
  /** `day`, `night` or `anytime` (both), from the POI's night_day field. */
  moment: string;
  categories: AcaciaMapCategory[];
  latitude: number;
  longitude: number;
};

export type AcaciaMapHome = {
  id: string;
  name: string;
  /** Localized URL of the apartment page. */
  href: string;
  /** The apartment category (its type: studio, apartment, …). */
  type: string | null;
  district: string | null;
  sleeps: number | null;
  bedrooms: number | null;
  image: { url: string } | null;
  latitude: number;
  longitude: number;
};

export type AcaciaMapDistrict = {
  id: string;
  name: string;
  /** Localized URL of the district page. */
  href: string;
  latitude: number;
  longitude: number;
};

type Props = {
  places: AcaciaMapPlace[];
  categories: AcaciaMapCategory[];
  homes: AcaciaMapHome[];
  districts: AcaciaMapDistrict[];
};

// Lucide "house", inlined: the apartment pin is a plain DOM node.
const HOUSE_SVG =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';

/**
 * Pans the map by the least amount that brings `card` fully inside the map
 * frame and clear of the filter panel (left of it from md up, below it on
 * phones). No move when it already fits.
 */
function nudgeIntoView(m: MapLibreMap, card: HTMLElement | undefined) {
  if (!card) return;
  const frame = m.getContainer().getBoundingClientRect();
  const panel = m.getContainer().parentElement?.querySelector('.acacia-map-panel');
  const p = panel?.getBoundingClientRect();
  const wide = window.matchMedia('(min-width: 768px)').matches;
  const gap = 12;
  const box = {
    top: frame.top + gap + (p && !wide ? p.bottom - frame.top : 0),
    bottom: frame.bottom - gap,
    left: frame.left + gap + (p && wide ? p.right - frame.left : 0),
    right: frame.right - gap,
  };
  const c = card.getBoundingClientRect();
  // Positive panBy moves the view right/down, so the card moves left/up.
  const dx = c.left < box.left ? c.left - box.left : c.right > box.right ? c.right - box.right : 0;
  const dy = c.top < box.top ? c.top - box.top : c.bottom > box.bottom ? c.bottom - box.bottom : 0;
  if (dx || dy) m.panBy([dx, dy], { duration: 300 });
}

/**
 * Hides any district name that overlaps one shown before it (the list comes
 * most-apartments first), so names never pile up at city zoom; zooming in
 * brings them back.
 */
function hideCollidingLabels(markers: Marker[]) {
  const shown: DOMRect[] = [];
  for (const marker of markers) {
    const el = marker.getElement();
    el.style.visibility = 'visible';
    const r = el.getBoundingClientRect();
    const hit = shown.some(
      (s) =>
        r.left < s.right + 4 &&
        r.right > s.left - 4 &&
        r.top < s.bottom + 2 &&
        r.bottom > s.top - 2,
    );
    if (hit) el.style.visibility = 'hidden';
    else shown.push(r);
  }
}

/** Room kept clear of the panel: on the left from md up, across the top below. */
function framePadding(wide: boolean) {
  return wide
    ? { top: 64, right: 72, bottom: 48, left: 28 * 16 }
    : { top: 200, right: 32, bottom: 48, left: 32 };
}

/** A place belongs to the day map, the night map, or both when it is `anytime`. */
function fitsMoment(place: AcaciaMapPlace, mode: MapTheme) {
  return place.moment === mode || (place.moment !== 'day' && place.moment !== 'night');
}

/**
 * Full-screen map of every POI the Acacia crew recommends. A panel over the map
 * switches between the day map (day + anytime places, light tiles) and the night
 * map (night + anytime places, dark tiles) and filters by category; with no
 * category picked every category shows.
 */
export default function AcaciaMap({ places, categories, homes, districts }: Props) {
  const t = useTranslations('acaciaMap');
  const tMap = useTranslations('map');
  const locale = useLocale();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<{ place: AcaciaMapPlace; marker: Marker; root: Root }[]>([]);
  const homeMarkersRef = useRef<{ home: AcaciaMapHome; marker: Marker }[]>([]);
  const districtMarkersRef = useRef<Marker[]>([]);
  const modeRef = useRef<MapTheme>('day');
  // The apartment whose card is open: its walking ring is drawn.
  const ringHomeRef = useRef<AcaciaMapHome | null>(null);
  // OpenStreetMap's own landmarks (museums, churches…) beside the famous
  // ones, which always show: off until the visitor asks for them.
  const osmRef = useRef(false);
  // False until the markers have been shown once in the initial frame.
  const refitRef = useRef(false);
  const libRef = useRef<typeof import('maplibre-gl') | null>(null);

  const [mode, setMode] = useState<MapTheme>('day');
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [ready, setReady] = useState(false);
  // Apartments shown: all of them, none, or one by id (the picker and arrows).
  const [homeSel, setHomeSel] = useState<string>('all');
  // "All apartments" and "All places" are on/off toggles.
  const [homesOn, setHomesOn] = useState(true);
  const [placesOn, setPlacesOn] = useState(true);
  const showHomes = homesOn;
  const [showOsm, setShowOsm] = useState(false);
  const [showDistricts, setShowDistricts] = useState(true);

  const visible = (place: AcaciaMapPlace) =>
    placesOn &&
    fitsMoment(place, mode) &&
    (picked.size === 0 || place.categories.some((c) => picked.has(c.id)));

  // Places per category at the current time of day: categories with none are
  // left out of the filter.
  const counts = useMemo(() => {
    const byCategory = new Map<string, number>();
    for (const place of places) {
      if (!fitsMoment(place, mode)) continue;
      for (const c of place.categories) byCategory.set(c.id, (byCategory.get(c.id) ?? 0) + 1);
    }
    return byCategory;
  }, [places, mode]);
  const shownCategories = categories.filter((c) => counts.has(c.id));
  const shownCount = places.filter(visible).length;

  // Build the map and one marker per place, once.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;
    const roots: Root[] = [];

    const build = async () => {
      const maplibregl = await loadMapLibre();
      if (cancelled) return;
      libRef.current = maplibregl;
      const wide = window.matchMedia('(min-width: 768px)').matches;
      const m = new maplibregl.Map({
        container,
        style: STYLE_URLS[modeRef.current],
        center: [11.2558, 43.7696],
        zoom: 14,
        attributionControl: false,
        locale: mapLocale(tMap),
      });
      mapRef.current = m;
      if (wide) m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
      m.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');
      // Fires for the first style and after every day/night switch, which
      // drops the layers we added.
      // The first style can finish loading before this listener is attached,
      // so `load` applies it too; the landmark layer's presence marks a style
      // that has been dressed already.
      const dress = () => {
        if (m.getLayer('acacia-landmarks')) return;
        tintMap(m, modeRef.current);
        addLandmarkLayers(m, locale, modeRef.current, { minor: osmRef.current });
        setWalkRing(m, ringHomeRef.current, modeRef.current);
      };
      m.on('style.load', dress);
      m.once('load', () => {
        dress();
        collapseAttribution(container);
      });

      const cardLabels = {
        day: t('dayTime'),
        night: t('nightTime'),
        dayAndNight: t('dayAndNight'),
        maps: t('openInMaps'),
      };
      const popupOptions = {
        offset: 22,
        maxWidth: 'none',
        className: 'acacia-place-popup',
        closeButton: true,
        focusAfterOpen: false,
      } as const;
      const bounds = new maplibregl.LngLatBounds();
      markersRef.current = places.map((place) => {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'poi-map-marker poi-map-marker--color';
        el.setAttribute('aria-label', stripStega(place.name));
        const root = createRoot(el);
        roots.push(root);
        const card = document.createElement('div');
        const cardRoot = createRoot(card);
        cardRoot.render(<PlaceCard place={place} labels={cardLabels} />);
        roots.push(cardRoot);
        // No focus jump into the card (focusAfterOpen): it ringed the
        // Instagram link on every click.
        const popup = new maplibregl.Popup(popupOptions).setDOMContent(card);
        // MapLibre picks the side with room; when the card still spills out
        // of the map or under the panel, nudge the map by just that much.
        popup.on('open', () => requestAnimationFrame(() => nudgeIntoView(m, popup.getElement())));
        bounds.extend([place.longitude, place.latitude]);
        const marker = new maplibregl.Marker({ element: el })
          .setLngLat([place.longitude, place.latitude])
          .setPopup(popup);
        return { place, marker, root };
      });
      const homeLabels = {
        guests: (count: number) => t('guests', { count }),
        bedrooms: (count: number) => t('bedrooms', { count }),
        view: t('viewApartment'),
      };
      // District names: pill labels linking to the district page (stacked in CSS).
      districtMarkersRef.current = districts.map((d) => {
        const el = document.createElement('a');
        el.href = d.href;
        el.className = 'acacia-map-district';
        el.textContent = stripStega(d.name);
        return new maplibregl.Marker({ element: el }).setLngLat([d.longitude, d.latitude]);
      });
      // Apartments: a blackberry pin with a house, above the places.
      homeMarkersRef.current = homes.map((home) => {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'poi-map-home acacia-map-home';
        el.innerHTML = HOUSE_SVG;
        el.setAttribute('aria-label', stripStega(home.name));
        const card = document.createElement('div');
        const cardRoot = createRoot(card);
        cardRoot.render(<HomeCard home={home} labels={homeLabels} />);
        roots.push(cardRoot);
        const popup = new maplibregl.Popup({ ...popupOptions, offset: 44 }).setDOMContent(card);
        popup.on('open', () => {
          // The 500 m walking ring of the apartment page, while its card is open.
          ringHomeRef.current = home;
          setWalkRing(m, home, modeRef.current);
          requestAnimationFrame(() => nudgeIntoView(m, popup.getElement()));
        });
        popup.on('close', () => {
          if (ringHomeRef.current?.id !== home.id) return;
          ringHomeRef.current = null;
          setWalkRing(m, null, modeRef.current);
        });
        bounds.extend([home.longitude, home.latitude]);
        const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
          .setLngLat([home.longitude, home.latitude])
          .setPopup(popup);
        return { home, marker };
      });
      if (places.length + homes.length > 0) {
        m.fitBounds(bounds, { padding: framePadding(wide), maxZoom: 16, animate: false });
      }
      // The marker effect's first run shows them in this frame, no refit.
      refitRef.current = false;
      setReady(true);
    };
    void build();

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markersRef.current = [];
      homeMarkersRef.current = [];
      districtMarkersRef.current = [];
      // The next build must flip `ready` again, or the marker effect never
      // reruns for the new map (a remount, a hot reload): no markers, dead filters.
      setReady(false);
      setTimeout(() => roots.forEach((r) => r.unmount()));
    };
    // places and strings are fixed for the page's life; locale remounts it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale]);

  // District labels on/off.
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    for (const marker of districtMarkersRef.current) {
      if (showDistricts) marker.addTo(m);
      else marker.remove();
    }
    if (!showDistricts) return;
    const declutter = () => hideCollidingLabels(districtMarkersRef.current);
    declutter();
    m.on('moveend', declutter);
    return () => {
      m.off('moveend', declutter);
    };
  }, [showDistricts, ready]);

  // OpenStreetMap landmarks on/off; the ref carries it across style switches.
  useEffect(() => {
    osmRef.current = showOsm;
    const m = mapRef.current;
    if (ready && m) setMinorLandmarks(m, showOsm);
  }, [showOsm, ready]);

  // Day/night: swap the tiles and the marker palette.
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m || modeRef.current === mode) return;
    modeRef.current = mode;
    m.setStyle(STYLE_URLS[mode], { diff: false });
  }, [mode, ready]);

  // Show the markers that pass both filters.
  useEffect(() => {
    const m = mapRef.current;
    if (!ready || !m) return;
    const lib = libRef.current;
    if (!lib) return;
    const bounds = new lib.LngLatBounds();
    for (const { place, marker, root } of markersRef.current) {
      // An open card would be left floating over the new frame.
      if (marker.getPopup()?.isOpen()) marker.togglePopup();
      const show =
        placesOn &&
        fitsMoment(place, mode) &&
        (picked.size === 0 || place.categories.some((c) => picked.has(c.id)));
      if (!show) {
        marker.remove();
        continue;
      }
      // A place in several categories wears the icon of the one being filtered.
      const shown = place.categories.find((c) => picked.has(c.id)) ?? place.categories[0];
      root.render(<PlaceGlyph icon={shown?.icon} size={19} />);
      if (shown) marker.getElement().style.setProperty('--poi-color', shown.color);
      marker.addTo(m);
      bounds.extend([place.longitude, place.latitude]);
    }
    for (const { home, marker } of homeMarkersRef.current) {
      if (marker.getPopup()?.isOpen()) marker.togglePopup();
      if (!homesOn || (homeSel !== 'all' && homeSel !== home.id)) {
        marker.remove();
        continue;
      }
      // Added after the places, so the pins sit on top of them.
      marker.remove().addTo(m);
      bounds.extend([home.longitude, home.latitude]);
    }
    // Reframe on the places now shown: after a card has panned the map, or
    // with a category spread out of view, a filter would otherwise seem to do
    // nothing.
    // One apartment picked: fly to it and open its card (with its 500 m ring)
    // instead of reframing on everything.
    const single = homesOn
      ? homeMarkersRef.current.find(({ home }) => home.id === homeSel)
      : undefined;
    if (single) {
      m.flyTo({
        center: [single.home.longitude, single.home.latitude],
        zoom: Math.max(m.getZoom(), 15),
        duration: 700,
      });
      m.once('moveend', () => {
        if (!single.marker.getPopup()?.isOpen()) single.marker.togglePopup();
      });
    } else if (refitRef.current && !bounds.isEmpty()) {
      const wide = window.matchMedia('(min-width: 768px)').matches;
      m.fitBounds(bounds, { padding: framePadding(wide), maxZoom: 16, duration: 600 });
    }
    refitRef.current = true;
  }, [mode, picked, homeSel, homesOn, placesOn, ready]);

  const toggleCategory = (id: string) => {
    // A category always shows its places, even with "All places" switched off.
    if (!placesOn) {
      setPlacesOn(true);
      setPicked(new Set([id]));
      return;
    }
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  // "All places": on with no category → off; otherwise → every place.
  const allPlacesActive = placesOn && picked.size === 0;
  const toggleAllPlaces = () => {
    if (allPlacesActive) setPlacesOn(false);
    else {
      setPicked(new Set());
      setPlacesOn(true);
    }
  };

  const night = mode === 'night';
  const osmToggle = (
    <FilterButton
      active={showOsm}
      onClick={() => setShowOsm((v) => !v)}
      label={t('osmPlaces')}
      glyph={<Landmark size={14} strokeWidth={2.25} aria-hidden />}
      color="var(--color-muted)"
    />
  );
  const districtsToggle = (
    <FilterButton
      active={showDistricts}
      onClick={() => setShowDistricts((v) => !v)}
      label={t('districts')}
      glyph={<MapPinned size={14} strokeWidth={2.25} aria-hidden />}
      color="var(--color-slate)"
      count={districts.length}
    />
  );
  // "All apartments": on with none picked → off; otherwise → all of them.
  const allHomesActive = homesOn && homeSel === 'all';
  const homesToggle = (
    <FilterButton
      active={allHomesActive}
      onClick={() => {
        if (allHomesActive) setHomesOn(false);
        else {
          setHomeSel('all');
          setHomesOn(true);
        }
      }}
      label={t('allApartments')}
      glyph={<House size={14} strokeWidth={2.25} aria-hidden />}
      color="var(--color-primary)"
      count={homes.length}
    />
  );
  const pickHome = (id: string) => {
    setHomeSel(id);
    setHomesOn(true);
  };
  // Arrows step through the apartments one by one (from "all" they start at
  // either end) and wrap around.
  const stepHome = (dir: 1 | -1) => {
    const i = homes.findIndex((h) => h.id === homeSel);
    const next =
      i === -1 ? (dir === 1 ? 0 : homes.length - 1) : (i + dir + homes.length) % homes.length;
    pickHome(homes[next].id);
  };
  const singleHome = homesOn && homeSel !== 'all';
  const homePicker = (
    <div
      className={`flex items-center gap-1 rounded-pill p-1 md:rounded-card ${
        singleHome ? 'bg-primary text-white' : 'bg-surface-alt text-body'
      }`}
    >
      <ArrowButton label={t('prevApartment')} onClick={() => stepHome(-1)}>
        <ChevronLeft size={16} strokeWidth={2.25} aria-hidden />
      </ArrowButton>
      <label className="relative flex min-w-0 flex-1 items-center gap-2">
        <span className="sr-only">{t('apartments')}</span>
        <House size={14} strokeWidth={2.25} className="shrink-0 opacity-80" aria-hidden />
        <select
          value={singleHome ? homeSel : 'all'}
          onChange={(e) => {
            if (e.target.value === 'all') setHomeSel('all');
            else pickHome(e.target.value);
          }}
          className="w-full min-w-0 cursor-pointer appearance-none truncate bg-transparent py-1 pr-5 text-caption outline-offset-2"
        >
          <option value="all" className="text-dark">
            {t('pickApartment')}
          </option>
          {homes.map((h) => (
            <option key={h.id} value={h.id} className="text-dark">
              {stripStega(h.name)}
            </option>
          ))}
        </select>
        <ChevronDown
          size={14}
          strokeWidth={2.25}
          className="pointer-events-none absolute right-0 opacity-80"
          aria-hidden
        />
      </label>
      <ArrowButton label={t('nextApartment')} onClick={() => stepHome(1)}>
        <ChevronRight size={16} strokeWidth={2.25} aria-hidden />
      </ArrowButton>
    </div>
  );

  return (
    <div className={`acacia-map-frame relative ${night ? 'acacia-map--night' : ''}`}>
      {/* h-full, not inset-0: MapLibre's unlayered CSS makes the container
          position: relative, which beats the absolute utility. */}
      <div ref={containerRef} className="h-full w-full" aria-label={t('title')} />

      <div className="acacia-map-panel absolute inset-x-3 top-3 z-10 rounded-card bg-card px-4 py-3.5 shadow-card-hover md:inset-x-auto md:left-6 md:top-6 md:max-h-[calc(100%-3rem)] md:w-[22rem] md:overflow-y-auto md:px-6 md:py-6">
        <div className="flex items-center justify-between gap-4 md:block">
          <div>
            <h1 className="font-heading text-h4 leading-tight text-dark md:text-h3">
              {t('title')}
            </h1>
            <p className="mt-1.5 hidden text-caption leading-snug text-muted md:block">
              {t('intro')}
            </p>
          </div>

          <div
            role="group"
            aria-label={t('momentGroup')}
            className="flex shrink-0 rounded-pill bg-surface-alt p-1 md:mt-5"
          >
            {(['day', 'night'] as const).map((m) => {
              const Icon = m === 'day' ? Sun : Moon;
              const active = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMode(m)}
                  className={`flex items-center gap-1.5 rounded-pill px-3.5 py-1.5 text-caption font-semibold transition-colors md:flex-1 md:justify-center ${
                    active
                      ? m === 'night'
                        ? 'bg-navy text-gold-soft'
                        : 'bg-card text-dark shadow-card-hover'
                      : 'text-muted hover:text-dark'
                  }`}
                >
                  <Icon size={15} strokeWidth={2} aria-hidden />
                  {t(m)}
                </button>
              );
            })}
          </div>
        </div>

        {homes.length > 0 && (
          // From md up a row of its own; on phones the first chip of the row below.
          <div className="mt-5 hidden md:block">
            {homesToggle}
            <div className="mt-1.5">{homePicker}</div>
            {/* Legend for the walking ring an apartment's card draws. */}
            {showHomes && (
              <p className="mt-2 flex items-center gap-2.5 pl-1.5 text-caption leading-snug text-muted">
                <svg viewBox="0 0 20 20" className="size-7 shrink-0 p-1" aria-hidden>
                  <circle
                    cx="10"
                    cy="10"
                    r="8"
                    fill="rgb(72 24 47 / 0.06)"
                    stroke="rgb(72 24 47 / 0.6)"
                    strokeWidth="1.5"
                    strokeDasharray="3 2.5"
                  />
                </svg>
                {t('walkRingLegend')}
              </p>
            )}
          </div>
        )}

        <p className="mt-5 hidden text-caption font-semibold text-dark md:block">
          {t('categoriesLabel')}
        </p>
        <ul
          className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-0.5 md:mx-0 md:mt-2 md:flex-col md:gap-0.5 md:overflow-visible md:px-0"
          aria-label={t('categoriesLabel')}
        >
          {homes.length > 0 && <li className="shrink-0 md:hidden">{homesToggle}</li>}
          {homes.length > 0 && <li className="w-64 shrink-0 md:hidden">{homePicker}</li>}
          <li className="shrink-0">
            <FilterButton
              active={allPlacesActive}
              onClick={toggleAllPlaces}
              label={t('all')}
              count={places.filter((p) => fitsMoment(p, mode)).length}
            />
          </li>
          {shownCategories.map((c) => (
            <li key={c.id} className="shrink-0">
              <FilterButton
                active={placesOn && picked.has(c.id)}
                onClick={() => toggleCategory(c.id)}
                label={c.name}
                icon={c.icon}
                color={c.color}
                count={counts.get(c.id) ?? 0}
              />
            </li>
          ))}
          {districts.length > 0 && <li className="shrink-0 md:hidden">{districtsToggle}</li>}
          <li className="shrink-0 md:hidden">{osmToggle}</li>
        </ul>

        <div className="mt-3 hidden space-y-0.5 border-t border-border-light pt-3 md:block">
          {districts.length > 0 && districtsToggle}
          {osmToggle}
          <p className="mt-1 pl-1.5 text-caption leading-snug text-light">{t('osmHint')}</p>
        </div>

        <p className="mt-3 hidden text-caption text-muted md:block" aria-live="polite">
          {shownCount === 0 ? t('empty') : t('count', { count: shownCount })}
        </p>
      </div>
    </div>
  );
}

function ArrowButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid size-7 shrink-0 place-items-center rounded-full transition-colors hover:bg-white/15"
    >
      {children}
    </button>
  );
}

function FilterButton({
  active,
  onClick,
  label,
  icon,
  glyph,
  color,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  icon?: string | null;
  /** Replaces the category icon (used by the apartments toggle). */
  glyph?: React.ReactNode;
  color?: string;
  count?: number;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 whitespace-nowrap rounded-pill py-1.5 pl-1.5 pr-3.5 text-left text-caption transition-colors md:rounded-card ${
        active
          ? 'bg-primary text-white'
          : 'bg-surface-alt text-body hover:bg-primary-pale md:bg-transparent'
      }`}
    >
      <span
        className={`grid size-7 shrink-0 place-items-center rounded-full ${
          color
            ? 'text-white'
            : active
              ? 'bg-white/15 text-white'
              : 'bg-card text-rust shadow-card-hover'
        } ${color && active ? 'ring-2 ring-white/70' : ''}`}
        style={color ? { backgroundColor: color } : undefined}
        aria-hidden
      >
        {glyph ?? (icon !== undefined ? <PlaceGlyph icon={icon} size={14} /> : <AllGlyph />)}
      </span>
      <span className="flex-1">{label}</span>
      {count !== undefined && (
        <span className={`tabular-nums ${active ? 'text-white/75' : 'text-light'}`}>{count}</span>
      )}
    </button>
  );
}

/** Four dots: "every category". */
function AllGlyph() {
  return (
    <svg viewBox="0 0 12 12" width="12" height="12" fill="currentColor" aria-hidden>
      <circle cx="3" cy="3" r="1.6" />
      <circle cx="9" cy="3" r="1.6" />
      <circle cx="3" cy="9" r="1.6" />
      <circle cx="9" cy="9" r="1.6" />
    </svg>
  );
}
