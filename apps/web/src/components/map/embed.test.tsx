import { act, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  EMBED_MSG,
  embedMapSrc,
  embedViewOfMessage,
  parseEmbedView,
  toEmbedView,
} from '@/lib/map/embed';
import EmbeddedMapView from './EmbeddedMapView';

const MAIN = 'http://localhost:3000';

describe('map frame protocol (lib/map/embed)', () => {
  it('builds the frame URL on the main site and reads it back', () => {
    const src = embedMapSrc(`${MAIN}/`, {
      center: { lat: 34.9562171, lng: 127.5289317 },
      zoom: 16,
    });
    expect(src).toBe(`${MAIN}/embed/map?lat=34.956217&lng=127.528932&z=16`);
    expect(parseEmbedView(new URL(src).searchParams)).toEqual({
      center: { lat: 34.956217, lng: 127.528932 },
      zoom: 16,
    });
  });

  it('accepts only views in Korea at a sane zoom', () => {
    expect(toEmbedView('34.95', '127.5', '16')).not.toBeNull();
    expect(toEmbedView('0', '0', '16')).toBeNull();
    expect(toEmbedView('34.95', '127.5', '40')).toBeNull();
    expect(toEmbedView('34.95', 'abc', '16')).toBeNull();
    expect(toEmbedView(null, null, null)).toBeNull();
    expect(parseEmbedView(new URLSearchParams(''))).toBeNull();
  });

  it('takes a view only from a well-formed view message', () => {
    const view = { center: { lat: 34.9, lng: 127.5 }, zoom: 15 };
    expect(embedViewOfMessage({ type: EMBED_MSG.view, view })).toEqual(view);
    expect(embedViewOfMessage({ type: 'other', view })).toBeNull();
    expect(
      embedViewOfMessage({ type: EMBED_MSG.view, view: { center: { lat: 1, lng: 2 }, zoom: 15 } }),
    ).toBeNull();
    expect(embedViewOfMessage('house:map-view')).toBeNull();
  });
});

describe('<EmbeddedMapView>', () => {
  const center = { lat: 34.9562, lng: 127.5289 };

  function setup(onError = vi.fn()) {
    const r = render(
      <div style={{ width: 600, height: 400 }}>
        <EmbeddedMapView
          center={center}
          zoom={16}
          markers={[]}
          interactive={false}
          ariaLabel="순천조례부동산 위치 지도"
          onError={onError}
        >
          <span>핀</span>
        </EmbeddedMapView>
      </div>,
    );
    const box = r.container.querySelector('[data-map-impl="embed"]') as HTMLElement;
    const frame = () => r.container.querySelector('iframe');
    const send = (
      data: unknown,
      origin = MAIN,
      source: Window | null = frame()?.contentWindow ?? null,
    ) =>
      act(() => {
        window.dispatchEvent(new MessageEvent('message', { data, origin, source }));
      });
    return { ...r, box, frame, send, onError };
  }

  it('frames the main site map with the view and draws the page overlay on top', () => {
    const { box, frame, getByText, getByRole } = setup();
    expect(frame()?.getAttribute('src')).toBe(
      `${MAIN}/embed/map?lat=34.956200&lng=127.528900&z=16`,
    );
    expect(box).toHaveAttribute('data-map-state', 'loading');
    expect(getByRole('img', { name: '순천조례부동산 위치 지도' })).toBeInTheDocument();
    expect(getByText('핀')).toBeInTheDocument();
  });

  it('shows the map once the frame is ready, and tells it later views', () => {
    const { box, frame, send } = setup();
    const post = vi.spyOn(frame()!.contentWindow!, 'postMessage');
    send({ type: EMBED_MSG.ready });
    expect(box).toHaveAttribute('data-map-state', 'ready');
    expect(post).toHaveBeenCalledWith({ type: EMBED_MSG.view, view: { center, zoom: 16 } }, MAIN);
  });

  it('ignores messages from other origins or windows', () => {
    const { box, send } = setup();
    send({ type: EMBED_MSG.ready }, 'https://evil.example');
    send({ type: EMBED_MSG.ready }, MAIN, window);
    expect(box).toHaveAttribute('data-map-state', 'loading');
  });

  it('drops the frame and reports when the map cannot be drawn (no fake streets)', () => {
    const { box, frame, send, onError, getByText } = setup();
    send({ type: EMBED_MSG.error });
    expect(box).toHaveAttribute('data-map-state', 'failed');
    expect(frame()).toBeNull();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(getByText('핀')).toBeInTheDocument();
  });
});
