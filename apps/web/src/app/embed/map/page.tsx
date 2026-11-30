import type { Metadata } from 'next';
import { EmbedMapScreen } from '@/components/map/EmbedMapScreen';

export const metadata: Metadata = {
  title: '지도',
  robots: { index: false, follow: false },
};

/**
 * The map frame of the office sites (lib/map/embed): framed by `<slug>.<root>` pages only
 * (next.config.mjs sends this route a `frame-ancestors` of the office hosts). Static: the view is
 * read in the browser.
 */
export default function EmbedMapPage() {
  return <EmbedMapScreen />;
}
