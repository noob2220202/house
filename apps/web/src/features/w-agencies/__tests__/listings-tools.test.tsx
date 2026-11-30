import { AssetType, DealType } from '@house/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listingSummarySchema } from '@/lib/api/schemas/listing';
import { agencyListingsQuery } from '../api/queries';
import type { AgencyListingPage } from '../api/schemas';
import { AgencyListings, trailingSpans } from '../components/AgencyListings';
import { parseListingParams } from '../lib/listing-params';

const search = vi.hoisted(() => ({ value: '' }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(search.value),
}));

const listing = (id: string) =>
  listingSummarySchema.parse({
    id,
    assetType: AssetType.LAND,
    dealType: DealType.SALE,
    title: `땅 ${id}`,
    exclusiveArea: 990,
    salePrice: 40_000,
  });

const pageOf = (count: number, totalPages = 1): AgencyListingPage => ({
  items: Array.from({ length: count }, (_, i) => listing(`L${i + 1}`)),
  page: 1,
  pageSize: 12,
  total: count,
  totalPages,
});

function renderListings(count: number, extra: { totalPages?: number; total?: number } = {}) {
  const scope = { primaryOnly: true };
  const key = JSON.stringify(
    agencyListingsQuery('A1', parseListingParams(new URLSearchParams(search.value)), scope),
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  const wrap = (ui: ReactNode) => <QueryClientProvider client={client}>{ui}</QueryClientProvider>;
  return render(
    wrap(
      <AgencyListings
        agencyId="A1"
        agencyName="순천조례부동산"
        total={extra.total ?? count}
        countsByAsset={{ LAND: count }}
        initialPage={pageOf(count, extra.totalPages)}
        initialKey={key}
        primaryOnly
        hideSingleKindTabs
        minTotalForTools={5}
        trailing={<p>찾는 매물이 없나요?</p>}
      />,
    ),
  );
}

beforeEach(() => {
  search.value = '';
});

describe('<AgencyListings> on an office site', () => {
  it('shows no filters for a handful of listings, and closes the grid with the 문의 tile', () => {
    renderListings(2);
    expect(screen.queryByRole('group', { name: '거래 유형' })).toBeNull();
    expect(screen.queryByRole('combobox', { name: '정렬' })).toBeNull();
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[2]).toHaveTextContent('찾는 매물이 없나요?');
    expect(items[2]).toHaveAttribute('data-trailing');
  });

  it('keeps the filters once there are enough listings, or when the URL holds one', () => {
    renderListings(6);
    expect(screen.getByRole('group', { name: '거래 유형' })).toBeInTheDocument();
    search.value = 'deal=SALE';
    renderListings(2);
    expect(screen.getAllByRole('group', { name: '거래 유형' })).toHaveLength(2);
  });

  it('puts the tile on the last page only, and never under a filter', () => {
    renderListings(12, { totalPages: 2, total: 20 });
    expect(screen.queryByText('찾는 매물이 없나요?')).toBeNull();
    search.value = 'deal=SALE';
    renderListings(2);
    expect(screen.queryByText('찾는 매물이 없나요?')).toBeNull();
  });

  it('spans the tile over the rest of the last row (a whole row after a full one)', () => {
    expect(trailingSpans(2)).toMatchObject({ '--rest-2': 2, '--rest-3': 1, '--rest-4': 2 });
    expect(trailingSpans(3)).toMatchObject({ '--rest-2': 1, '--rest-3': 3, '--rest-4': 1 });
    expect(trailingSpans(0)).toMatchObject({ '--rest-2': 2, '--rest-3': 3, '--rest-4': 4 });
  });
});
