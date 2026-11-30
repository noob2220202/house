'use client';
import { Skeleton } from '@house/ui';
import dynamic from 'next/dynamic';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { env } from '@/config/env';
import type { LatLng, MapImpl, MapMarker, MapViewChange } from '@/lib/map/types';

export interface MapViewProps {
  /** Controlled view (keep it in the URL with `useMapUrlState`). */
  center: LatLng;
  zoom: number;
  markers: readonly MapMarker[];
  selectedId?: string | null;
  onMarkerClick?: (marker: MapMarker) => void;
  /** Fired (debounced) after pan/zoom and once on mount, with the visible bounds → refetch markers. */
  onViewChange?: (change: MapViewChange) => void;
  /** Click on empty map (deselect). */
  onMapClick?: (position: LatLng) => void;
  /** Kakao SDK failed (bad key / unregistered domain / network). MapView falls back to the static map automatically. */
  onError?: (error: Error) => void;
  /** Debounce of `onViewChange` in ms (default 200–250). */
  debounceMs?: number;
  /** Set false to disable pan/zoom (hero preview, mini maps). */
  interactive?: boolean;
  ariaLabel?: string;
  /** Overlay chrome (breadcrumb, summary, zoom, selected card…) — position absolutely inside. */
  children?: ReactNode;
  className?: string;
  /** Force an implementation (tests, mini maps). Default: Kakao when a key is configured, else static. */
  impl?: MapImpl;
}

const loading = () => <Skeleton width="100%" height="100%" radius={0} style={{ minHeight: 240 }} />;
// Both implementations are heavy (SDK / large SVG) → code-split and client-only.
const KakaoMapView = dynamic(() => import('./KakaoMapView'), { ssr: false, loading });
const StaticMapView = dynamic(() => import('./StaticMapView'), { ssr: false, loading });
const EmbeddedMapView = dynamic(() => import('./EmbeddedMapView'), { ssr: false, loading });

const MapFrameContext = createContext(false);

/**
 * Below it (the office sites, `<slug>.<root>`), non-interactive Kakao maps are drawn through the
 * main site's `/embed/map` frame: Kakao refuses its SDK to the unregistered office hosts
 * (lib/map/embed).
 */
export function MapFrameProvider({ children }: { children: ReactNode }) {
  return <MapFrameContext.Provider value>{children}</MapFrameContext.Provider>;
}

/**
 * The map abstraction. Same props for both implementations:
 * - KakaoMapView (Kakao Maps JS SDK) when NEXT_PUBLIC_KAKAO_MAP_KEY (JavaScript 키) is set
 * - StaticMapView (stylized Suncheon SVG) otherwise, and as a runtime fallback if the SDK fails.
 * Under `MapFrameProvider`, a non-interactive Kakao map is EmbeddedMapView instead (no static
 * fallback there: it keeps a plain surface when the frame cannot draw).
 * Give the parent an explicit height; the map fills it.
 */
export function MapView({ impl, onError, ...props }: MapViewProps) {
  const [failed, setFailed] = useState(false);
  const framed = useContext(MapFrameContext);
  const kakao = (impl ?? defaultMapImpl()) === 'kakao';
  if (kakao && framed && props.interactive === false) {
    return <EmbeddedMapView {...props} onError={onError} />;
  }
  const useKakao = kakao && !failed;
  if (useKakao) {
    return (
      <KakaoMapView
        {...props}
        onError={(error) => {
          console.warn('[map] falling back to the static map:', error.message);
          setFailed(true);
          onError?.(error);
        }}
      />
    );
  }
  return <StaticMapView {...props} />;
}

/** The implementation `MapView` starts with: Kakao when a JavaScript key is configured. */
function defaultMapImpl(): MapImpl {
  return env.kakaoMapKey ? 'kakao' : 'static';
}
