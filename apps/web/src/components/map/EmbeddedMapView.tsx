'use client';
import { cx } from '@house/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { env } from '@/config/env';
import { EMBED_MSG, embedMapSrc } from '@/lib/map/embed';
import { kakaoPixelOffset } from '@/lib/map/kakao-level';
import styles from './EmbeddedMap.module.css';
import type { MapViewProps } from './MapView';
import { MarkerView } from './markers';
import markerStyles from './markers.module.css';
import mapStyles from './StaticMapView.module.css';

/** After the frame document loaded: how long the Kakao map may take before we give up. */
const READY_TIMEOUT_MS = 10_000;

type FrameState = 'loading' | 'ready' | 'failed';

/**
 * Non-interactive Kakao map of an office site, drawn by the main site's `/embed/map` frame (see
 * lib/map/embed). The frame is told the view (centre, zoom); the markers and `children` are drawn
 * here on top, at the same pixel offsets the Kakao map uses. When the frame cannot draw the map,
 * a plain surface stays (never the stylized static map, which would pass for real streets).
 */
export default function EmbeddedMapView({
  center,
  zoom,
  markers,
  selectedId,
  onMarkerClick,
  onError,
  ariaLabel = '지도',
  children,
  className,
}: MapViewProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<FrameState>('loading');
  const [loaded, setLoaded] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const origin = useMemo(() => new URL(env.siteUrl).origin, []);
  // The frame URL is fixed at mount; later views go in by message (no reload, no history entry).
  const [src] = useState(() => embedMapSrc(env.siteUrl, { center, zoom }));
  const errorRef = useRef(onError);
  errorRef.current = onError;

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== origin || e.source !== frameRef.current?.contentWindow) return;
      const type = (e.data as { type?: unknown } | null)?.type;
      if (type === EMBED_MSG.ready) setState((s) => (s === 'loading' ? 'ready' : s));
      if (type === EMBED_MSG.error) setState('failed');
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [origin]);

  // A frame that loaded but never reports (blocked, SDK hanging) counts as failed.
  useEffect(() => {
    if (!loaded || state !== 'loading') return;
    const t = setTimeout(() => setState((s) => (s === 'loading' ? 'failed' : s)), READY_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [loaded, state]);

  useEffect(() => {
    if (state === 'failed') errorRef.current?.(new Error('The embedded map could not be drawn'));
  }, [state]);

  useEffect(() => {
    if (state !== 'ready') return;
    frameRef.current?.contentWindow?.postMessage(
      { type: EMBED_MSG.view, view: { center: { lat: center.lat, lng: center.lng }, zoom } },
      origin,
    );
  }, [state, center.lat, center.lng, zoom, origin]);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const apply = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    apply();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={boxRef}
      className={cx(mapStyles.map, styles.box, className)}
      data-map-impl="embed"
      data-map-state={state}
      style={{ touchAction: 'auto' }}
    >
      <div className={styles.frameWrap} role="img" aria-label={ariaLabel}>
        {state !== 'failed' && (
          <iframe
            ref={frameRef}
            src={src}
            title={ariaLabel}
            className={styles.frame}
            loading="lazy"
            tabIndex={-1}
            aria-hidden="true"
            onLoad={() => setLoaded(true)}
          />
        )}
      </div>
      {size.width > 0 &&
        markers.map((m) => {
          const o = kakaoPixelOffset(m.position, center, zoom);
          return (
            <span
              key={m.id}
              className={cx(markerStyles.anchor, m.id === selectedId && markerStyles.selected)}
              style={{ left: size.width / 2 + o.x, top: size.height / 2 + o.y }}
            >
              <MarkerView
                marker={m}
                selected={m.id === selectedId}
                onClick={() => onMarkerClick?.(m)}
              />
            </span>
          );
        })}
      {children && <div className={mapStyles.overlay}>{children}</div>}
    </div>
  );
}
