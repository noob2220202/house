import type { AssetType } from '@house/shared';
import { Avatar, CategoryIcon, Icon, Skeleton, cx, type CategoryIconName } from '@house/ui';
import Image from 'next/image';
import Link from 'next/link';
import { Suspense } from 'react';
import type { AgencyListingPage } from '@/features/w-agencies/api/schemas';
import { AgencyListings } from '@/features/w-agencies/components/AgencyListings';
import { AgencyLocationMap } from '@/features/w-agencies/components/AgencyLocationMap';
import { OpenStatus } from '@/features/w-agencies/components/OpenStatus';
import {
  SPECIALTY_LABEL,
  directionsUrl,
  displayPhone,
  fullAddress,
  telHref,
} from '@/features/w-agencies/lib/agency';
import { kstWeekdayKey, openStateAt, weeklyRows } from '@/features/w-agencies/lib/hours';
import { formatCount } from '@/lib/format';
import type { OfficeSite } from '../api/schemas';
import { officeContactAgency, officePlace } from '../lib/site';
import { OfficeContactActions } from './OfficeContactActions';
import { OfficeContours } from './OfficeContours';
import { OfficeLogo } from './OfficeSiteShell';
import styles from './OfficeSite.module.css';

export interface OfficeHomeProps {
  site: OfficeSite;
  /** Listings the office registered first, all filters off (hero count); null = unknown. */
  listingTotal: number | null;
  /** The same per 종류 (asset tabs). */
  countsByAsset: Partial<Record<AssetType, number>>;
  /** All counts are primary-only (else the tabs show no numbers). */
  countsExact: boolean;
  /** Server-rendered listing page for `initialListingsKey` (the URL's filters). */
  initialListings: AgencyListingPage | null;
  initialListingsKey: string;
}

const KIND_ORDER: readonly AssetType[] = [
  'APT',
  'OFFICETEL',
  'ONEROOM',
  'HOUSE',
  'COMMERCIAL',
  'LAND',
];
const KIND_ICON: Record<AssetType, CategoryIconName> = {
  APT: 'apt',
  OFFICETEL: 'room',
  ONEROOM: 'room',
  HOUSE: 'house',
  COMMERCIAL: 'biz',
  LAND: 'land',
};

/** Title of a member as the public page shows it. */
function memberTitle(m: OfficeSite['agency']['members'][number]): string {
  if (m.title) return m.title;
  if (m.role === 'OWNER') return '대표 공인중개사';
  return m.isLicensed ? '소속공인중개사' : '중개보조원';
}

/**
 * Home of an office's own site: brand hero (cover photo or the office's contour art, name,
 * 한 줄 소개, 대표, 영업 상태, 문의) with the 종류별 매물 panel; 매물 (only the listings the office
 * registered first); 사무소 소개 with the people; 오시는 길; a closing 문의 band. Server component;
 * the listing grid, the map, the open status and the contact buttons are islands.
 */
export function OfficeHome({
  site,
  listingTotal,
  countsByAsset,
  countsExact,
  initialListings,
  initialListingsKey,
}: OfficeHomeProps) {
  const a = site.agency;
  const contact = officeContactAgency(site);
  const now = new Date();
  const today = kstWeekdayKey(now);
  const rows = weeklyRows(a.businessHours);
  const address = fullAddress(a);
  const tel = telHref(a.phone);
  const phone = displayPhone(a.phone);
  const place = officePlace(site.agency);
  // Never the office-wide counter (it includes co-brokered listings the site does not show).
  const total = listingTotal;
  const kinds = KIND_ORDER.filter((k) => (countsByAsset[k] ?? 0) > 0);
  const licensed = a.members.filter((m) => m.isLicensed).length;
  const hasAbout = !!a.intro || a.specialties.length > 0 || a.members.length > 0;
  const openNow = openStateAt(a.businessHours, now);

  return (
    <>
      {/* ---------- hero ---------- */}
      <section
        className={cx(styles.hero, a.coverUrl && styles.heroPhoto)}
        aria-labelledby="office-name"
      >
        <div className={styles.heroBg} aria-hidden="true">
          {a.coverUrl ? (
            <Image
              src={a.coverUrl}
              alt=""
              fill
              priority
              sizes="100vw"
              unoptimized={a.coverUrl.startsWith('/mock-api/')}
            />
          ) : (
            <OfficeContours seed={a.id} className={styles.heroContours} />
          )}
        </div>
        <div className={cx('container', styles.heroInner)}>
          <div className={styles.heroCopy}>
            <div className={styles.heroKicker}>
              <OfficeLogo site={site} size={56} className={styles.heroLogo} />
              <span className={styles.heroBadge}>
                <Icon name="shield" size={14} />
                등록 중개사무소
              </span>
              {place && <span className={styles.heroPlace}>{place}</span>}
            </div>
            <h1 className={styles.heroName} id="office-name">
              {a.name}
            </h1>
            {site.tagline && <p className={styles.heroLead}>{site.tagline}</p>}
            <ul className={styles.heroFacts}>
              <li>
                대표 공인중개사 <b>{a.representativeName}</b>
              </li>
              {licensed > 1 && (
                <li>
                  공인중개사 <b className="num">{licensed}</b>명
                </li>
              )}
              {openNow && (
                <li>
                  <OpenStatus
                    hours={a.businessHours}
                    initial={openNow}
                    withHint
                    className={styles.heroOpen}
                    openClassName={styles.heroOpenLive}
                  />
                </li>
              )}
            </ul>
            <OfficeContactActions agency={contact} variant="hero" className={styles.heroActs} />
          </div>

          {total !== null && (
            <aside className={styles.stock} aria-labelledby="office-stock">
              <div className={styles.stockHd}>
                <p id="office-stock">직접 등록한 매물</p>
                <a href="#listings" className={styles.stockTotal}>
                  <b className="num">{formatCount(total)}</b>
                  <span>건</span>
                </a>
              </div>
              {total > 0 && kinds.length > 0 ? (
                <ul className={styles.stockList}>
                  {kinds.map((k) => (
                    <li key={k}>
                      <Link href={`/?type=${k}#listings`} className={styles.stockRow}>
                        <span className={styles.stockIcon}>
                          <CategoryIcon name={KIND_ICON[k]} size={22} />
                        </span>
                        <span className={styles.stockKind}>{SPECIALTY_LABEL[k]}</span>
                        {countsExact && (
                          <span className={cx('num', styles.stockNum)}>
                            {formatCount(countsByAsset[k] ?? 0)}
                          </span>
                        )}
                        <Icon name="chevron-right" size={18} />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : total === 0 ? (
                <p className={styles.stockEmpty}>
                  지금 올라온 매물이 없어요. 전화로 문의하면 등록 전 매물도 안내받을 수 있어요.
                </p>
              ) : null}
              {total > 0 && (
                <a href="#listings" className={styles.stockAll}>
                  전체 매물 보기
                  <Icon name="arrow-right" size={16} />
                </a>
              )}
            </aside>
          )}
        </div>
      </section>

      {/* ---------- 매물 ---------- */}
      <section className={styles.band} id="listings" aria-labelledby="office-listings">
        <div className="container">
          <header className={styles.secHd}>
            <p className={styles.eyebrow}>매물</p>
            <h2 id="office-listings">
              지금 볼 수 있는 매물
              {total !== null && total > 0 && (
                <span className={cx('num', styles.secCount)}>{formatCount(total)}</span>
              )}
            </h2>
            <p className={styles.secSub}>{a.name}에서 직접 등록하고 관리하는 매물이에요.</p>
          </header>
          <Suspense fallback={<Skeleton width="100%" height={320} radius={16} />}>
            <AgencyListings
              agencyId={a.id}
              agencyName={a.name}
              total={total ?? 0}
              countsByAsset={countsByAsset}
              showCounts={countsExact && total !== null}
              initialPage={initialListings}
              initialKey={initialListingsKey}
              primaryOnly
              hideSingleKindTabs
              listClassName={styles.grid}
            />
          </Suspense>
        </div>
      </section>

      {/* ---------- 사무소 소개 ---------- */}
      {hasAbout && (
        <section
          className={cx(styles.band, styles.bandTint)}
          id="about"
          aria-labelledby="office-about"
        >
          <div className={cx('container', styles.about)}>
            <div className={styles.aboutLead}>
              <p className={styles.eyebrow}>사무소 소개</p>
              <h2 id="office-about" className={styles.aboutTitle}>
                {a.name}
              </h2>
              <dl className={styles.aboutFacts}>
                <div>
                  <dt>대표 공인중개사</dt>
                  <dd>{a.representativeName}</dd>
                </div>
                <div>
                  <dt>중개사무소 등록번호</dt>
                  <dd className="num">{a.registrationNumber}</dd>
                </div>
                {a.specialties.length > 0 && (
                  <div>
                    <dt>전문 분야</dt>
                    <dd>
                      <ul className={styles.tags}>
                        {a.specialties.map((s) => (
                          <li key={s}>{SPECIALTY_LABEL[s]}</li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                )}
              </dl>
            </div>
            <div className={styles.aboutBody}>
              {a.intro ? (
                <p className={styles.intro}>{a.intro}</p>
              ) : (
                <p className={cx(styles.intro, styles.muted)}>
                  {a.name}의 소개를 준비하고 있어요. 궁금한 점은 문의하기로 남겨 주세요.
                </p>
              )}
              {a.members.length > 0 && (
                <div className={styles.team}>
                  <h3 className={styles.teamTitle}>
                    함께 일하는 사람들
                    <span className="num">{a.members.length}</span>
                  </h3>
                  <ul className={styles.people}>
                    {a.members.map((m) => (
                      <li key={`${m.displayName}-${m.title ?? ''}`} className={styles.person}>
                        <Avatar
                          name={m.displayName}
                          size={52}
                          tone={m.isLicensed ? 'ink' : 'neutral'}
                        />
                        <span className={styles.personText}>
                          <b>{m.displayName}</b>
                          <span>{memberTitle(m)}</span>
                        </span>
                        {m.isLicensed && (
                          <span className={styles.licensed}>
                            <Icon name="check-circle" size={14} />
                            자격 보유
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ---------- 오시는 길 ---------- */}
      <section className={styles.band} id="location" aria-labelledby="office-location">
        <div className="container">
          <header className={styles.secHd}>
            <p className={styles.eyebrow}>오시는 길</p>
            <h2 id="office-location">사무소로 오시는 길</h2>
          </header>
          <div className={styles.location}>
            <div className={styles.mapBox}>
              <AgencyLocationMap
                id={a.id}
                name={a.name}
                lat={a.lat}
                lng={a.lng}
                listingCount={total ?? 0}
              />
            </div>
            <div className={styles.visit}>
              <div className={styles.visitBlock}>
                <p className={styles.visitLabel}>
                  <Icon name="map-pin" size={16} />
                  주소
                </p>
                <p className={styles.visitAddr}>{address}</p>
                <a
                  className={styles.directions}
                  href={directionsUrl(a)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${a.name} 길찾기 (카카오맵, 새 창)`}
                >
                  카카오맵 길찾기
                  <Icon name="external-link" size={14} />
                </a>
              </div>
              <div className={styles.visitBlock}>
                <p className={styles.visitLabel}>
                  <Icon name="phone" size={16} />
                  대표번호
                </p>
                <p className={cx('num', styles.visitTel)}>
                  {tel ? <a href={tel}>{phone}</a> : phone}
                </p>
              </div>
              <div className={styles.visitBlock}>
                <div className={styles.visitLabelRow}>
                  <p className={styles.visitLabel}>
                    <Icon name="clock" size={16} />
                    영업시간
                  </p>
                  {rows.length > 0 && (
                    <OpenStatus hours={a.businessHours} initial={openNow} withHint />
                  )}
                </div>
                {rows.length > 0 ? (
                  <dl className={styles.hours}>
                    {rows.map((r) => (
                      <div key={r.key} className={r.key === today ? styles.today : undefined}>
                        <dt>
                          {r.label}
                          {r.key === today && <span className="sr-only"> (오늘)</span>}
                        </dt>
                        <dd className={r.closed ? styles.closed : 'num'}>{r.text}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className={styles.muted}>등록된 영업시간이 없어요. 전화로 확인해 주세요.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- 문의 band ---------- */}
      <section className={styles.ctaWrap} aria-labelledby="office-cta">
        <div className="container">
          <div className={styles.cta}>
            <OfficeContours seed={`${a.id}-cta`} className={styles.ctaContours} />
            <div className={styles.ctaCopy}>
              <h2 id="office-cta">찾는 매물이 없나요?</h2>
              <p>
                원하는 지역과 예산, 입주 시기를 남겨 주세요. {a.name}에서 남겨 주신 번호로
                연락드려요.
              </p>
            </div>
            <OfficeContactActions agency={contact} variant="hero" className={styles.ctaActs} />
          </div>
        </div>
      </section>

      {/* Phones: 전화 / 문의하기 always in reach (the header only keeps a call icon). */}
      <div className={styles.mBar} role="region" aria-label="전화·문의">
        <OfficeContactActions agency={contact} variant="bar" />
      </div>
    </>
  );
}
