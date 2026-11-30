import { agencySiteCssVars } from '@house/shared';
import { BRAND } from '@/config/brand';
import type { OfficeContactAgency } from '../components/OfficeContactActions';
import type { OfficeSite } from '../api/schemas';

/**
 * Paths of an office's own site as the visitor sees them (`https://<slug>.<root>/…`; the middleware
 * rewrites them to app/office-site/[slug]/**). Relative on purpose: they stay on the office host.
 */
export const OFFICE_ROUTES = {
  home: '/',
  listings: '/#listings',
  about: '/#about',
  location: '/#location',
  listing: (id: string) => `/listing/${encodeURIComponent(id)}`,
} as const;

/** Header anchors of the office home. */
export const OFFICE_NAV = [
  { label: '매물', href: OFFICE_ROUTES.listings },
  { label: '사무소 소개', href: OFFICE_ROUTES.about },
  { label: '오시는 길', href: OFFICE_ROUTES.location },
] as const;

/** Canonical origin of the office home with a trailing slash ("https://sindae.suncheonmap.kr/"). */
export function officeHomeUrl(site: Pick<OfficeSite, 'url'>): string {
  return `${site.url.replace(/\/+$/, '')}/`;
}

/** "신대중앙 공인중개사사무소 | 순천 부동산" — the office's own brand first, no platform suffix. */
export function officeHomeTitle(name: string): string {
  return `${name} | ${BRAND.region.replace(/시$/, '')} 부동산`;
}

/**
 * `:root { --brand: …; … }` of the office's brand colour. Set on :root (not only on the shell) so
 * portalled layers — the 문의 dialog, toasts — wear the office colour too.
 */
export function officeBrandCss(color: string | null | undefined): string {
  const vars = Object.entries(agencySiteCssVars(color))
    .map(([k, v]) => `${k}:${v}`)
    .join(';');
  return `:root{${vars}}`;
}

/** The fields of the office the client contact island needs (nothing else crosses over). */
export function officeContactAgency(site: OfficeSite): OfficeContactAgency {
  const a = site.agency;
  return {
    id: a.id,
    name: a.name,
    phone: a.phone,
    logoUrl: a.logoUrl,
    representativeName: a.representativeName,
    registrationNumber: a.registrationNumber,
    roadAddress: a.roadAddress,
    addressDetail: a.addressDetail,
  };
}

/** The 읍/면/동 word of an address after its 시/군 ("… 순천시 조례동 1608" → "조례동"). */
function emdWord(address: string | null | undefined): string | undefined {
  if (!address) return undefined;
  return / (\S+[읍면동]) /.exec(` ${address.replace(/^.*?[시군] /, '')} `)?.[1];
}

/**
 * "순천 해룡면" — where the office is, for the brand lockup: the 읍면동 name when the profile has
 * one, else the 읍/면/동 word of the road address ("… 순천시 해룡면 신대1로 18"), else of the 지번
 * address ("… 순천시 조례동 1608"); null when none says it (nothing is guessed).
 */
export function officePlace(
  agency: Pick<OfficeSite['agency'], 'emdName' | 'roadAddress'> & {
    jibunAddress?: string | null;
  },
): string | null {
  const emd = agency.emdName?.trim() || emdWord(agency.roadAddress) || emdWord(agency.jibunAddress);
  return emd ? `${BRAND.region.replace(/시$/, '')} ${emd}` : null;
}

/**
 * The name the logo initials are taken from: without the city in front ("순천조례부동산" →
 * "조례부동산", so the tile reads "조례", not "순천" — the city of every office here). Kept when
 * less than two letters would be left ("순천역 공인중개사사무소").
 */
export function officeLogoName(name: string): string {
  const city = BRAND.region.replace(/시$/, '');
  const rest = name.trim().replace(new RegExp(`^${city}(시)?\\s*`), '');
  const core = rest.replace(/\s*(공인중개사\s*사무소|공인중개사|중개사무소|부동산)\s*$/, '').trim();
  return Array.from(core).length >= 2 ? rest : name;
}

/** Kakao's own names may not hold the commas of its link format. */
const kakaoName = (name: string) => name.replace(/,/g, ' ').trim();

/** The office's spot on 카카오맵 (a pin with its name). */
export function kakaoPlaceUrl(name: string, lat: number, lng: number): string {
  return `https://map.kakao.com/link/map/${encodeURIComponent(kakaoName(name))},${lat},${lng}`;
}

/** 카카오맵 길찾기 with the office as the destination. */
export function kakaoDirectionsUrl(name: string, lat: number, lng: number): string {
  return `https://map.kakao.com/link/to/${encodeURIComponent(kakaoName(name))},${lat},${lng}`;
}
