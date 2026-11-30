import { AGENCY_SITE_COLORS } from '@house/shared';
import { agencyInitials } from '@house/ui';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { findAgencyDetail, toAgencyProfileWire } from '@/app/mock-api/v1/agencies/_fixtures';
import {
  findServableSite,
  liveSiteUrlOf,
  mockSiteUrl,
  officeAgencyId,
  resetSiteState,
  siteState,
} from '@/app/mock-api/v1/sites/_state';
import { agencyDetailSchema } from '@/features/w-agencies/api/schemas';
import { agencyListingsQuery } from '@/features/w-agencies/api/queries';
import * as inquiryApi from '@/features/w-inquiry/api';
import { officeSiteSchema } from './api/schemas';
import { OfficeContactActions } from './components/OfficeContactActions';
import { OfficeContours } from './components/OfficeContours';
import { OfficeNotFound } from './components/OfficeNotFound';
import { officeSlugFromHost, publicHostOf } from './lib/host';
import {
  kakaoDirectionsUrl,
  kakaoPlaceUrl,
  officeBrandCss,
  officeContactAgency,
  officeHomeTitle,
  officeHomeUrl,
  officeLogoName,
  officePlace,
} from './lib/site';

vi.mock('@/features/w-inquiry/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/w-inquiry/api')>()),
  logContactEvent: vi.fn(),
}));
const logContactEvent = vi.mocked(inquiryApi.logContactEvent);

/** `GET /sites/:slug` of the mock, built from the fixtures (the handler needs mock mode on). */
function publicSite(slug: string) {
  const row = findServableSite(slug);
  if (!row?.slug) return null;
  const agency = findAgencyDetail(officeAgencyId(row.officeKey));
  if (!agency) return null;
  return {
    slug: row.slug,
    color: row.color,
    tagline: row.tagline,
    url: mockSiteUrl(row.slug),
    agency: toAgencyProfileWire(agency),
  };
}

beforeEach(() => {
  resetSiteState();
  logContactEvent.mockClear();
});

describe('office host routing helpers', () => {
  it('reads the office slug of a host under the root domain', () => {
    expect(officeSlugFromHost('sindae.suncheonmap.kr', 'suncheonmap.kr')).toBe('sindae');
    expect(officeSlugFromHost('sindae.localhost:3143', 'localhost')).toBe('sindae');
    expect(officeSlugFromHost('Hosu.SuncheonMap.kr.', 'suncheonmap.kr')).toBe('hosu');
  });

  it('treats the main host, reserved / malformed / nested labels and foreign hosts as the main site', () => {
    for (const host of [
      'suncheonmap.kr',
      'www.suncheonmap.kr',
      'api.suncheonmap.kr',
      'demo.suncheonmap.kr',
      'xn--h32b.suncheonmap.kr',
      'a--b.suncheonmap.kr',
      'x.y.suncheonmap.kr',
      'sindae.suncheonmap.kr.evil.com',
      'sindae.evil.kr',
      'sindae.suncheonmap.kr/path',
      '',
    ]) {
      expect(officeSlugFromHost(host, 'suncheonmap.kr'), host).toBeNull();
    }
    expect(officeSlugFromHost('sindae.suncheonmap.kr', '')).toBeNull();
  });

  it('takes the first X-Forwarded-Host value, else Host, and refuses anything but host[:port]', () => {
    const h = (init: Record<string, string>) => new Headers(init);
    expect(publicHostOf(h({ 'x-forwarded-host': 'a.kr, b.kr', host: 'c.kr' }))).toBe('a.kr');
    expect(publicHostOf(h({ host: 'c.kr:3000' }))).toBe('c.kr:3000');
    expect(publicHostOf(h({ host: 'c.kr/x' }))).toBeNull();
    expect(publicHostOf(h({}))).toBeNull();
  });
});

describe('office site helpers', () => {
  it('puts the brand palette on :root and falls back to BLUE for unknown colours', () => {
    expect(officeBrandCss('GREEN')).toContain(`--brand:${AGENCY_SITE_COLORS.GREEN.brand}`);
    expect(officeBrandCss('GREEN')).toMatch(/^:root\{[^<>{}]+\}$/);
    expect(officeBrandCss('NO_SUCH')).toContain(`--brand:${AGENCY_SITE_COLORS.BLUE.brand}`);
  });

  it('titles the home with the office name and canonicalises its URL with one slash', () => {
    expect(officeHomeTitle('신대중앙 공인중개사사무소')).toBe(
      '신대중앙 공인중개사사무소 | 순천 부동산',
    );
    expect(officeHomeUrl({ url: 'https://sindae.suncheonmap.kr' })).toBe(
      'https://sindae.suncheonmap.kr/',
    );
    expect(officeHomeUrl({ url: 'https://sindae.suncheonmap.kr//' })).toBe(
      'https://sindae.suncheonmap.kr/',
    );
  });

  it('names the place from the 읍면동, else from the road address, and never guesses', () => {
    expect(officePlace({ emdName: '조례동', roadAddress: '전라남도 순천시 호수공원길 24' })).toBe(
      '순천 조례동',
    );
    expect(officePlace({ emdName: null, roadAddress: '전라남도 순천시 해룡면 신대1로 18' })).toBe(
      '순천 해룡면',
    );
    expect(officePlace({ roadAddress: '전남광주통합특별시 순천시 해룡면 신대1로 18' })).toBe(
      '순천 해룡면',
    );
    // 동 areas: the road address names no 동, and 시 / 도 words are never taken for one.
    expect(officePlace({ emdName: ' ', roadAddress: '전라남도 순천시 연향번영길 12' })).toBeNull();
    // …but the 지번 address does.
    expect(
      officePlace({
        emdName: null,
        roadAddress: '전남광주통합특별시 순천시 지봉로 485',
        jibunAddress: '전남광주통합특별시 순천시 조례동 1608',
      }),
    ).toBe('순천 조례동');
  });

  it('takes the logo initials without the city every office here shares', () => {
    expect(agencyInitials(officeLogoName('순천조례부동산'))).toBe('조례');
    expect(agencyInitials(officeLogoName('순천시 연향 공인중개사사무소'))).toBe('연향');
    expect(agencyInitials(officeLogoName('신대중앙 공인중개사사무소'))).toBe('신대');
    // Nothing (or one letter) would be left: the name stays as it is.
    expect(officeLogoName('순천역 공인중개사사무소')).toBe('순천역 공인중개사사무소');
    expect(officeLogoName('순천부동산')).toBe('순천부동산');
  });

  it('links the office spot and 길찾기 on 카카오맵 by coordinates', () => {
    expect(kakaoPlaceUrl('순천조례부동산', 34.9562, 127.5289)).toBe(
      `https://map.kakao.com/link/map/${encodeURIComponent('순천조례부동산')},34.9562,127.5289`,
    );
    // Commas would split Kakao's "name,lat,lng" format.
    expect(kakaoDirectionsUrl('가,나', 34.9, 127.5)).toBe(
      `https://map.kakao.com/link/to/${encodeURIComponent('가 나')},34.9,127.5`,
    );
  });

  it('draws the same contour art for an office every time, and different art per office', () => {
    const a1 = render(<OfficeContours seed="office-a" />).container.innerHTML;
    const a2 = render(<OfficeContours seed="office-a" />).container.innerHTML;
    const b = render(<OfficeContours seed="office-b" />).container.innerHTML;
    expect(a1).toBe(a2);
    expect(a1).not.toBe(b);
    expect(a1).toContain('aria-hidden="true"');
  });

  it('queries only the listings the office registered first', () => {
    const q = agencyListingsQuery('a1', { page: 2 }, { primaryOnly: true });
    expect(q).toMatchObject({ primaryAgencyId: 'a1', page: 2 });
    expect(q).not.toHaveProperty('agencyId');
    expect(agencyListingsQuery('a1', {})).toMatchObject({ agencyId: 'a1' });
  });
});

describe('mock ↔ schema', () => {
  it('parses the fixture sites like GET /sites/:slug answers them', () => {
    const site = officeSiteSchema.parse(publicSite('sindae'));
    expect(site).toMatchObject({ slug: 'sindae', color: 'GREEN' });
    expect(site.agency.name).toBe('신대중앙 공인중개사사무소');
    expect(site.agency.site?.url).toBe(site.url);
    expect(officeSiteSchema.parse(publicSite('hosu')).color).toBe('NAVY');
  });

  it('serves only ACTIVE sites (requested / suspended / unknown → 404)', () => {
    expect(publicSite('yeonhyang-central')).toBeNull();
    expect(publicSite('seonwol')).toBeNull();
    expect(publicSite('nope')).toBeNull();
  });

  it('links the profile to the site only while it is live, and honours the subscription gate', () => {
    const b01 = officeAgencyId('B01');
    expect(liveSiteUrlOf(b01)).toBe(mockSiteUrl('sindae'));
    const parsed = agencyDetailSchema.parse(toAgencyProfileWire(findAgencyDetail(b01)!));
    expect(parsed.site?.url).toBe(mockSiteUrl('sindae'));

    siteState().subscriptionRequired = true;
    expect(liveSiteUrlOf(b01)).toBeNull();
    expect(publicSite('sindae')).toBeNull();
    siteState().subscriptionActive = true;
    expect(publicSite('sindae')).not.toBeNull();
    // B02 holds no subscription in the mocks.
    expect(publicSite('hosu')).toBeNull();
  });

  it('keeps an unknown colour readable and ignores a malformed site link', () => {
    const raw = publicSite('sindae')!;
    expect(officeSiteSchema.parse({ ...raw, color: 42 }).color).toBe('BLUE');
    const agency = agencyDetailSchema.parse({
      ...raw.agency,
      site: { url: 'javascript:alert(1)' },
    });
    expect(agency.site ?? null).toBeNull();
  });
});

describe('<OfficeContactActions>', () => {
  const site = officeSiteSchema.parse(publicSite('sindae'));
  const agency = officeContactAgency(site);

  it('shows the number and 문의하기 in the header; the call link dials the office', () => {
    render(<OfficeContactActions agency={agency} variant="header" />);
    const call = screen.getByRole('link', { name: /신대중앙 공인중개사사무소에 전화하기/ });
    expect(call).toHaveAttribute('href', 'tel:0610000000');
    expect(call).toHaveTextContent('061-000-0000');
    expect(screen.getByRole('button', { name: '문의하기' })).toHaveAttribute(
      'aria-haspopup',
      'dialog',
    );
  });

  it('leads with 문의하기 and shows the number on brand surfaces; the phone bar says 전화하기', () => {
    const { unmount } = render(<OfficeContactActions agency={agency} variant="hero" />);
    expect(screen.getByRole('link', { name: /전화하기/ })).toHaveTextContent('061-000-0000');
    expect(screen.getByRole('button', { name: '문의하기' })).toBeInTheDocument();
    unmount();
    render(<OfficeContactActions agency={agency} variant="bar" />);
    expect(screen.getByRole('link', { name: /전화하기/ })).toHaveTextContent('전화하기');
  });

  it('logs a CALL from the office site when a phone dials', async () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as never;
    render(<OfficeContactActions agency={agency} variant="icon" />);
    const call = screen.getByRole('link', { name: /전화하기/ });
    call.addEventListener('click', (e) => e.preventDefault()); // jsdom cannot open tel:
    await userEvent.click(call);
    expect(logContactEvent).toHaveBeenCalledWith({
      agencyId: site.agency.id,
      listingId: null,
      channel: 'CALL',
      source: 'SITE',
    });
    expect(screen.queryByRole('button', { name: '문의하기' })).toBeNull();
  });
});

describe('<OfficeNotFound>', () => {
  it('sends visitors of an unknown site to the main site', () => {
    render(<OfficeNotFound kind="site" />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      '홈페이지를 찾을 수 없어요',
    );
    expect(screen.getByRole('link', { name: /중개사무소 찾기/ }).getAttribute('href')).toMatch(
      /^https?:\/\/[^/]+\/agencies$/,
    );
  });

  it('the [slug] boundary (missing page or no live site) never links back into the office host', () => {
    render(<OfficeNotFound kind="missing" />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('페이지를 찾을 수 없어요');
    // A dead site would loop on an office-home link: both actions go to the main site.
    for (const name of [/매물 찾기/, /중개사무소 찾기/]) {
      expect(screen.getByRole('link', { name }).getAttribute('href')).toMatch(
        /^https?:\/\/[^/]+\//,
      );
    }
  });
});
