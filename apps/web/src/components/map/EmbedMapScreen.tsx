'use client';
import { useEffect, useRef, useState } from 'react';
import { env } from '@/config/env';
import { EMBED_MSG, embedViewOfMessage, parseEmbedView, type EmbedMapView } from '@/lib/map/embed';
import styles from './EmbeddedMap.module.css';
import { MapView } from './MapView';

/** Tells the office page (the parent) how the map is doing. Carries no data, so any origin may read it. */
function tellParent(type: (typeof EMBED_MSG)['ready' | 'error']) {
  if (window.parent !== window) window.parent.postMessage({ type }, '*');
}

/**
 * `/embed/map` on the main site: a bare, non-interactive Kakao map that fills the frame, for the
 * office sites (see lib/map/embed). The view comes from `?lat&lng&z` and later from the parent's
 * `house:map-view` messages; pins are drawn by the parent. Never the static fallback map: when
 * Kakao refuses, the frame says so and the parent shows its own fallback.
 */
export function EmbedMapScreen() {
  const [view, setView] = useState<EmbedMapView | null>(null);
  const [failed, setFailed] = useState(false);
  const told = useRef(false);

  useEffect(() => {
    const initial = parseEmbedView(new URLSearchParams(window.location.search));
    if (!initial || !env.kakaoMapKey) {
      setFailed(true);
      tellParent(EMBED_MSG.error);
      return;
    }
    setView(initial);
    const onMessage = (e: MessageEvent) => {
      if (e.source !== window.parent) return;
      const next = embedViewOfMessage(e.data);
      if (next) setView(next);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return (
    <div className={styles.screen}>
      {view && !failed && (
        <MapView
          impl="kakao"
          center={view.center}
          zoom={view.zoom}
          markers={[]}
          interactive={false}
          ariaLabel="지도"
          onViewChange={() => {
            if (told.current) return;
            told.current = true;
            tellParent(EMBED_MSG.ready);
          }}
          onError={() => {
            setFailed(true);
            tellParent(EMBED_MSG.error);
          }}
        />
      )}
    </div>
  );
}
