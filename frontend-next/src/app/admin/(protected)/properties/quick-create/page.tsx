/**
 * Trang /admin/properties/quick-create: form nhập nhanh nhà đăng bán (địa chỉ một dòng, kéo thả ảnh, lưu xong nhập tiếp căn khác).
 * Dùng bởi: Next.js App Router; nút "Nhập nhanh" ở PropertyList.
 */

import { PropertyQuickForm } from '@/app/admin/(protected)/properties/_components/PropertyQuickForm';

export default function AdminPropertyQuickCreatePage() {
  return <PropertyQuickForm />;
}
