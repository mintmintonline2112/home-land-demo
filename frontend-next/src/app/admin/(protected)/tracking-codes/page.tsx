/**
 * Trang /admin/tracking-codes: mã theo dõi & thẻ xác minh của website (TrackingCodesScreen).
 * Dùng bởi: Next.js App Router (route /admin/tracking-codes, menu SEO → Mã theo dõi).
 */
import { TrackingCodesScreen } from '@/app/admin/(protected)/tracking-codes/_components/TrackingCodesScreen';

export default function AdminTrackingCodesPage() {
  return <TrackingCodesScreen />;
}
