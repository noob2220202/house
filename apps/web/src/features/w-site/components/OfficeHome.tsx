import type { AssetType } from '@house/shared';
import {
  Avatar,
  CategoryIcon,
  DEAL_KIND_LABEL,
  Icon,
  PhotoPlaceholder,
  Skeleton,
  cx,
  type CategoryIconName,
} from '@house/ui';
import Image from 'next/image';
import Link from 'next/link';
import { Suspense } from 'react';
import type { AgencyListing, AgencyListingPage } from '@/features/w-agencies/api/schemas';
import { AgencyListings } from '@/features/w-agencies/components/AgencyListings';
import { OpenStatus } from '@/features/w-agencies/components/OpenStatus';
import {
  SPECIALTY_LABEL,
  displayPhone,
  fullAddress,
  specialtyLabel,
  telHref,
  toListingCard,
} from '@/features/w-agencies/lib/agency';
import { kstWeekdayKey, openStateAt, weeklyRows } from '@/features/w-agencies/lib/hours';
import { formatCount } from '@/lib/format';
import type { OfficeSite } from '../api/schemas';
import { OFFICE_ROUTES, kakaoDirectionsUrl, officeContactAgency, officePlace } from '../lib/site';
import { OfficeContactActions, type OfficeContactAgency } from './OfficeContactActions';
import { OfficeContours } from './OfficeContours';
import { OfficeLocationMap } from './OfficeLocationMap';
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
  /** The newest listings the office registered first (hero photos), at most three. */
  recentListings?: readonly AgencyListing[];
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

/** Below this many listings the grid shows no filters (tabs, 거래 chips, sort). */
const MIN_LISTINGS_FOR_FILTERS = 5;

type Member = OfficeSite['agency']['members'][number];

/** Title of a member as the public page shows it. */
function memberTitle(m: Member): string {
  if (m.title) return m.title;
  if (m.role === 'OWNER') return '대표 공인중개사';
  return m.isLicensed ? '소속공인중개사' : '중개보조원';
}

/**
 * Home of an office's own site: brand hero (cover photo or the office's contour art, name,
 * 한 줄 소개, 대표, 전문 분야, 영업 상태, 문의) with the 직접 등록한 매물 panel and its newest photos;
 * 매물 (only the listings the office registered first, closed by a 매물 문의 tile); 사무소 소개 with
 * the 대표 공인중개사 and the people; 오시는 길 on the real map; a closing 문의 band. Server
 * component; the listing grid, the map, the open status and the contact buttons are islands.
 * Every block reads well with a bare profile (no cover, logo, 소개, 영업시간): nothing is filled in
 * with made-up text.
 */
export function OfficeHome({
  site,
  listingTotal,
  countsByAsset,
  countsExact,
  initialListings,
  initialListingsKey,
  recentListings = [],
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
  const specialty = specialtyLabel(a.specialties);
  // Never the office-wide counter (it includes co-brokered listings the site does not show).
  const total = listingTotal;
  const kinds = KIND_ORDER.filter((k) => (countsByAsset[k] ?? 0) > 0);
  const licensed = a.members.filter((m) => m.isLicensed).length;
  const openNow = openStateAt(a.businessHours, now);
  const rep: Member = a.members.find((m) => m.role === 'OWNER') ?? {
    displayName: a.representativeName,
    title: null,
    role: 'OWNER',
    isLicensed: false,
  };
  const others = a.members.filter((m) => m !== rep);
  const shots = recentListings.slice(0, 3);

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
              {specialty && (
                <li>
                  <b>{specialty}</b>
                </li>
              )}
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
            <p className={styles.heroAddr}>
              <Icon name="map-pin" size={16} />
              {address}
            </p>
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
              {total > 0 && shots.length > 0 && (
                <ul className={styles.shots} aria-label="최근 올린 매물">
                  {shots.map((l) => (
                    <li key={l.id}>
                      <RecentShot listing={l} />
                    </li>
                  ))}
                </ul>
              )}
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
              minTotalForTools={MIN_LISTINGS_FOR_FILTERS}
              listClassName={styles.grid}
              trailing={<AskTile contact={contact} />}
            />
          </Suspense>
        </div>
      </section>

      {/* ---------- 사무소 소개 ---------- */}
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
              <div>
                <dt>소재지</dt>
                <dd>{address}</dd>
              </div>
            </dl>
          </div>
          <div className={styles.aboutBody}>
            {a.intro && <p className={styles.intro}>{a.intro}</p>}
            <div className={styles.rep}>
              <div className={styles.repWho}>
                <Avatar name={rep.displayName} size={72} tone="ink" />
                <div className={styles.repText}>
                  <span className={styles.repRole}>{memberTitle(rep)}</span>
                  <b className={styles.repName}>{rep.displayName}</b>
                  {rep.isLicensed && (
                    <span className={styles.licensed}>
                      <Icon name="check-circle" size={14} />
                      공인중개사 자격 보유
                    </span>
                  )}
                </div>
              </div>
              <OfficeContactActions agency={contact} variant="card" className={styles.repActs} />
            </div>
            {others.length > 0 && (
              <div className={styles.team}>
                <h3 className={styles.teamTitle}>
                  함께 일하는 사람들
                  <span className="num">{others.length}</span>
                </h3>
                <ul className={styles.people}>
                  {others.map((m) => (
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

      {/* ---------- 오시는 길 ---------- */}
      <section className={styles.band} id="location" aria-labelledby="office-location">
        <div className="container">
          <header className={styles.secHd}>
            <p className={styles.eyebrow}>오시는 길</p>
            <h2 id="office-location">사무소로 오시는 길</h2>
          </header>
          <div className={styles.location}>
            <div className={styles.mapBox}>
              <OfficeLocationMap name={a.name} lat={a.lat} lng={a.lng} />
            </div>
            <div className={styles.visit}>
              <div className={styles.visitBlock}>
                <p className={styles.visitLabel}>
                  <Icon name="map-pin" size={16} />
                  주소
                </p>
                <p className={styles.visitAddr}>{address}</p>
                {a.jibunAddress && <p className={styles.visitSub}>지번 {a.jibunAddress}</p>}
                <a
                  className={styles.directions}
                  href={kakaoDirectionsUrl(a.name, a.lat, a.lng)}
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
                  <p className={styles.visitNote}>
                    영업시간은 전화로 확인해 주세요. 문의는 언제든 남길 수 있어요.
                  </p>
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
              <h2 id="office-cta">궁금한 점을 남겨 주세요</h2>
              <p>
                매물, 시세, 계약 일정 무엇이든 물어보세요. {a.name}에서 남겨 주신 번호로 연락드려요.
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

/** One newest listing in the hero panel: photo + 거래 · price, linking to its page. */
function RecentShot({ listing }: { listing: AgencyListing }) {
  const card = toListingCard(listing);
  const deal = DEAL_KIND_LABEL[card.deal];
  return (
    <Link
      href={OFFICE_ROUTES.listing(listing.id)}
      className={styles.shot}
      aria-label={`${card.title} ${deal} ${card.price}`}
    >
      <span className={styles.shotPhoto}>
        {listing.coverPhotoUrl ? (
          <Image src={listing.coverPhotoUrl} alt="" fill sizes="140px" />
        ) : (
          <PhotoPlaceholder kind={card.placeholder} />
        )}
      </span>
      <span className={styles.shotCap}>
        <em>{deal}</em>
        <b className="price">{card.price}</b>
      </span>
    </Link>
  );
}

/** Last tile of the listing grid: ask the office for what is not listed. */
function AskTile({ contact }: { contact: OfficeContactAgency }) {
  return (
    <div className={styles.ask}>
      <span className={styles.askIcon} aria-hidden="true">
        <Icon name="search" size={22} />
      </span>
      <div className={styles.askCopy}>
        <h3>찾는 매물이 없나요?</h3>
        <p>원하는 지역과 예산, 입주 시기를 남겨 주세요. 등록 전 매물도 안내받을 수 있어요.</p>
      </div>
      <OfficeContactActions agency={contact} variant="card" className={styles.askActs} />
    </div>
  );
}
