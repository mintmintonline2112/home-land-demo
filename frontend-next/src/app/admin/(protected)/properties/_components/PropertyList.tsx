'use client';

/**
 * Bảng danh sách nhà đăng bán: ảnh bìa, tên, khu vực, giá, nổi bật, đã có mô tả tiếng Việt chưa, ẩn / hiện; lọc theo loại, vùng,
 * nổi bật, hiện; sửa, xoá;
 * nút "Nhập nhanh" mở form nhập nhanh (quick-create).
 * Dùng bởi: properties/page.tsx.
 * Lưu ý: bộ lọc boolean gửi 1 / 0 vì cột tinyint của MySQL không so được với chuỗi "true" / "false".
 */

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Zap } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { DataTable } from '@/app/admin/_components/data-table/DataTable';
import type { TableColumn, TableActionEvent, TableFilterOption } from '@/app/admin/_components/data-table/types';
import { confirmAction } from '@/app/admin/_lib/confirm';
import { getErrorMessage } from '@/app/admin/_lib/api-error';
import { ACTIVE_STATUS_CONFIG } from '@/app/admin/_lib/publish-status';
import { useAdminAuth } from '@/app/admin/_auth/AuthProvider';
import {
  PROPERTY_QUERY_KEY,
  PROPERTY_REGION_OPTIONS,
  PROPERTY_TYPE_OPTIONS,
  formatUsd,
  hasVietnameseDescription,
  labelOf,
  propertyService,
  type Property,
} from '@/app/admin/(protected)/properties/_lib/property.service';
import { adminRoutes } from '@/config/routes';

const YES_NO_OPTIONS = [
  { label: 'Có', value: '1' },
  { label: 'Không', value: '0' },
];

export function PropertyList() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { hasPermission } = useAdminAuth();
  const [updatingVisibility, setUpdatingVisibility] = useState(false);

  const columns: TableColumn<Property>[] = useMemo(
    () => [
      { key: 'rowNumber', label: 'STT', type: 'index', align: 'center' },
      { key: 'cover', label: 'Ảnh', type: 'image', align: 'center', value: (row) => row.images?.[0]?.src ?? null },
      {
        key: 'title',
        label: 'Tên nhà',
        type: 'text',
        align: 'left',
        link: (row) => adminRoutes.properties.edit(row.id),
      },
      {
        key: 'city',
        label: 'Khu vực',
        type: 'custom',
        align: 'left',
        render: (row) => `${row.city} · ${labelOf(PROPERTY_REGION_OPTIONS, row.region)}`,
      },
      {
        key: 'type',
        label: 'Loại',
        type: 'custom',
        align: 'center',
        render: (row) => labelOf(PROPERTY_TYPE_OPTIONS, row.type),
      },
      { key: 'price', label: 'Giá', type: 'custom', align: 'right', render: (row) => formatUsd(row.price) },
      { key: 'isFeatured', label: 'Nổi bật', type: 'custom', align: 'center', render: (row) => (row.isFeatured ? '★' : '—') },
      {
        key: 'translations',
        label: 'Tiếng Việt',
        type: 'custom',
        align: 'center',
        render: (row) =>
          hasVietnameseDescription(row) ? (
            <span className="text-xs font-semibold text-emerald-600">Đã dịch</span>
          ) : (
            <span className="text-xs text-slate-400">Chưa dịch</span>
          ),
      },
      { key: 'isActive', label: 'Hiển thị', type: 'status', align: 'center', statusConfig: ACTIVE_STATUS_CONFIG },
      { key: 'actions', label: 'Thao tác', type: 'action', align: 'center' },
    ],
    [],
  );

  const filters: TableFilterOption[] = useMemo(
    () => [
      { key: 'type', label: 'Tất cả loại nhà', options: PROPERTY_TYPE_OPTIONS },
      { key: 'region', label: 'Tất cả vùng', options: PROPERTY_REGION_OPTIONS },
      { key: 'isFeatured', label: 'Nổi bật?', options: YES_NO_OPTIONS },
      { key: 'isActive', label: 'Đang hiện?', options: YES_NO_OPTIONS },
    ],
    [],
  );

  async function handleAction(event: TableActionEvent<Property>) {
    const item = event.item;
    switch (event.action) {
      case 'add':
        router.push(adminRoutes.properties.create);
        break;
      case 'edit':
        if (item?.id) router.push(adminRoutes.properties.edit(item.id));
        break;
      case 'sort':
        if (item?.id && event.value) {
          await propertyService.sort(item.id, event.value);
          queryClient.invalidateQueries({ queryKey: PROPERTY_QUERY_KEY });
        }
        break;
      case 'toggle':
        if (item?.id) {
          await propertyService.edit(item.id, { isActive: !item.isActive });
          queryClient.invalidateQueries({ queryKey: PROPERTY_QUERY_KEY });
        }
        break;
      case 'delete':
        if (item?.id) {
          await confirmAction(
            {
              title: 'Xóa nhà này?',
              text: `"${item.title}" sẽ bị gỡ khỏi website. Thao tác này không thể hoàn tác.`,
              confirmButtonText: 'Xóa',
            },
            () => propertyService.remove(item.id),
          );
          queryClient.invalidateQueries({ queryKey: PROPERTY_QUERY_KEY });
        }
        break;
    }
  }

  async function updateVisibility(rows: Property[], isActive: boolean, clearSelection: () => void) {
    setUpdatingVisibility(true);
    try {
      const { updated } = await propertyService.updateVisibility(rows.map(({ id }) => id), isActive);
      clearSelection();
      await queryClient.invalidateQueries({ queryKey: PROPERTY_QUERY_KEY });
      toast.success(isActive ? `Đã chuyển ${updated} nhà sang Hiển thị.` : `Đã chuyển ${updated} nhà sang Ẩn.`);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setUpdatingVisibility(false);
    }
  }

  return (
    <DataTable<Property>
      title="Nhà đăng bán"
      subtitle="Danh sách nhà hiển thị ở trang Property Search và mục Featured Homes"
      queryKey={[...PROPERTY_QUERY_KEY]}
      columns={columns}
      fetcher={(params) => propertyService.paginate(params)}
      addLabel="Đăng nhà mới"
      headerActions={
        <Link href={adminRoutes.propertyQuickCreate} className="adm-btn">
          <Zap size={16} /> Nhập nhanh
        </Link>
      }
      searchPlaceholder="Tìm theo tên nhà, thành phố, mã tin…"
      filters={filters}
      selection={hasPermission('PROPERTY_UPDATE') ? {
        disabled: updatingVisibility,
        label: (row) => `Chọn ${row.title}`,
        actions: (rows, clear) => <div className="dt-bulk-actions">
          <span role="status">Đã chọn {rows.length} nhà</span>
          <button type="button" className="adm-btn adm-btn--primary" disabled={updatingVisibility || rows.every((row) => row.isActive)} onClick={() => updateVisibility(rows, true, clear)}>Hiển thị các nhà đã chọn</button>
          <button type="button" className="adm-btn" disabled={updatingVisibility || rows.every((row) => !row.isActive)} onClick={() => updateVisibility(rows, false, clear)}>Ẩn các nhà đã chọn</button>
          <button type="button" className="adm-btn" disabled={updatingVisibility} onClick={clear}>Bỏ chọn</button>
        </div>,
      } : undefined}
      enabledActions={['toggle', 'edit', 'delete']}
      onAction={handleAction}
    />
  );
}
