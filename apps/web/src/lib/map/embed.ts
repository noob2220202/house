import type { LatLng } from './types';

/**
 * The map frame of the office sites (`<slug>.<root>`). Kakao serves its Maps SDK only to the site
 * domains registered in Kakao Developers, and office hosts are not registered (one host per office,
 * no wildcard), so the SDK refuses them. An office page therefore shows its map through
 * `/embed/map` on the main site, whose domain is registered: a bare, non-interactive Kakao map in
 * an iframe, with the pins drawn by the office page on top.
 */
export const EMBED_MAP_PATH = '/embed/map';

/** postMessage types between the office page (parent) and the frame. */
export const EMBED_MSG = {
  /** parent → frame: show this view. */
  view: 'house:map-view',
  /** frame → parent: the Kakao map is drawn. */
  ready: 'house:map-ready',
  /** frame → parent: the map cannot be drawn (SDK refused / failed). */
  error: 'house:map-error',
} as const;

export interface EmbedMapView {
  center: LatLng;
  zoom: number;
}

// Generous bounds of Korea; anything else is not a map this site shows.
const LAT_RANGE = [32, 39.5] as const;
const LNG_RANGE = [123.5, 132.5] as const;
const ZOOM_RANGE = [6, 19] as const;

const within = (v: number, [min, max]: readonly [number, number]) =>
  Number.isFinite(v) && v >= min && v <= max;

/** A view the frame accepts (from the query string or a message), else null. */
export function toEmbedView(lat: unknown, lng: unknown, zoom: unknown): EmbedMapView | null {
  const la = typeof lat === 'string' ? Number(lat) : lat;
  const ln = typeof lng === 'string' ? Number(lng) : lng;
  const z = typeof zoom === 'string' ? Number(zoom) : zoom;
  if (typeof la !== 'number' || typeof ln !== 'number' || typeof z !== 'number') return null;
  if (!within(la, LAT_RANGE) || !within(ln, LNG_RANGE) || !within(z, ZOOM_RANGE)) return null;
  return { center: { lat: la, lng: ln }, zoom: z };
}

/** `?lat&lng&z` of the frame URL. */
export function parseEmbedView(params: URLSearchParams): EmbedMapView | null {
  return toEmbedView(params.get('lat'), params.get('lng'), params.get('z'));
}

/** The view carried by a `house:map-view` message, else null. */
export function embedViewOfMessage(data: unknown): EmbedMapView | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as {
    type?: unknown;
    view?: { center?: { lat?: unknown; lng?: unknown }; zoom?: unknown };
  };
  if (d.type !== EMBED_MSG.view || !d.view?.center) return null;
  return toEmbedView(d.view.center.lat, d.view.center.lng, d.view.zoom);
}

/** Absolute URL of the frame on the main site (`siteUrl` = its origin). */
export function embedMapSrc(siteUrl: string, view: EmbedMapView): string {
  const u = new URL(EMBED_MAP_PATH, `${siteUrl.replace(/\/$/, '')}/`);
  u.searchParams.set('lat', view.center.lat.toFixed(6));
  u.searchParams.set('lng', view.center.lng.toFixed(6));
  u.searchParams.set('z', String(view.zoom));
  return u.toString();
}
