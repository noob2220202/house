'use client';
import { Icon } from '@house/ui';
import { useMemo } from 'react';
import { MapView } from '@/components/map';
import { shortAgencyName } from '@/features/w-agencies/lib/agency';
import { kakaoPlaceUrl } from '../lib/site';
import styles from './OfficeSite.module.css';

export interface OfficeLocationMapProps {
  name: string;
  lat: number;
  lng: number;
}

/**
 * 오시는 길 map of an office site: the real map around the office (through the main site's frame
 * on office hosts, see lib/map/embed) with the office's own pin in the brand colour, and a link to
 * the same spot on 카카오맵.
 */
export function OfficeLocationMap({ name, lat, lng }: OfficeLocationMapProps) {
  const center = useMemo(() => ({ lat, lng }), [lat, lng]);
  return (
    <MapView
      center={center}
      zoom={16}
      markers={[]}
      interactive={false}
      ariaLabel={`${name} 위치 지도`}
    >
      <span className={styles.mapPin} aria-hidden="true">
        <span className={styles.mapPinIcon}>
          <Icon name="building" size={16} />
        </span>
        {shortAgencyName(name)}
      </span>
      <a
        className={styles.mapOpen}
        href={kakaoPlaceUrl(name, lat, lng)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${name} 위치를 카카오맵에서 크게 보기 (새 창)`}
      >
        <Icon name="expand" size={16} />
        카카오맵에서 보기
      </a>
    </MapView>
  );
}
