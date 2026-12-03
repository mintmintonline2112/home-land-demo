'use client';

/**
 * Form nhập nhanh một căn nhà: một dòng địa chỉ, giá + thông số, mô tả, kéo thả ảnh từ máy; bấm "Lưu & nhập tiếp" để làm căn kế tiếp.
 * Dùng bởi: properties/quick-create/page.tsx (nút "Nhập nhanh" ở PropertyList).
 * Lưu ý: tên nhà = số nhà + đường, ngày đăng = hôm nay, vùng đoán theo thành phố (quick-listing.ts); toạ độ để backend tự tìm khi lưu.
 * Ảnh được nén trên trình duyệt rồi tải vào Thư viện, thư mục "properties". Thông số còn lại (garage, HOA, SEO…) sửa ở form đầy đủ.
 * "Mô tả (Tiếng Việt)" gửi vào translations.vi.description cho bản /vi của trang nhà; để trống thì không gửi bản dịch.
 */

import Link from 'next/link';
import { useRef, useState, type DragEvent, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeft, Star, Upload, X } from 'lucide-react';
import { getErrorMessage } from '@/app/admin/_lib/api-error';
import { compressImageFile } from '@/app/admin/_lib/image-compress';
import { resolveImageUrl } from '@/app/admin/_lib/image-url';
import { libraryService } from '@/app/admin/_lib/library.service';
import {
  PROPERTY_QUERY_KEY,
  PROPERTY_REGION_OPTIONS,
  PROPERTY_STATUS_OPTIONS,
  PROPERTY_TYPE_OPTIONS,
  type PropertyImage,
  propertyService,
} from '@/app/admin/(protected)/properties/_lib/property.service';
import { regionOfCity } from '@/app/admin/(protected)/properties/_lib/property-cities';
import { parseFullAddress, parseSpecsText } from '@/app/admin/(protected)/properties/_lib/quick-listing';
import { adminRoutes } from '@/config/routes';

type QuickValues = {
  fullAddress: string;
  region: string;
  price: string;
  beds: string;
  baths: string;
  sqft: string;
  yearBuilt: string;
  type: string;
  status: string;
  description: string;
  descriptionVi: string;
  isActive: boolean;
  isFeatured: boolean;
};

const EMPTY_VALUES: QuickValues = {
  fullAddress: '',
  region: '',
  price: '',
  beds: '',
  baths: '',
  sqft: '',
  yearBuilt: '',
  type: 'house',
  status: 'For Sale',
  description: '',
  descriptionVi: '',
  isActive: true,
  isFeatured: false,
};

const UPLOAD_FOLDER = 'properties';
const MAX_IMAGES = 40;
const INPUT_CLASS = 'w-full rounded-lg border border-slate-300 bg-white p-3 text-sm';
const LABEL_CLASS = 'block space-y-2 text-sm font-medium';

const todayIso = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

const toWholeNumber = (value: string) => {
  const parsed = Number(value.replace(/,/g, ''));
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : 0;
};

export function PropertyQuickForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [values, setValues] = useState<QuickValues>(EMPTY_VALUES);
  const [images, setImages] = useState<PropertyImage[]>([]);
  const [pastedText, setPastedText] = useState('');
  const [uploadingCount, setUploadingCount] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedCount, setSavedCount] = useState(0);

  const address = parseFullAddress(values.fullAddress);
  const region = values.region || (address.city ? regionOfCity(address.city) : 'california');

  function updateValue<K extends keyof QuickValues>(key: K, value: QuickValues[K]) {
    setValues((previous) => ({ ...previous, [key]: value }));
  }

  function handleFillFromText() {
    const specs = parseSpecsText(pastedText);
    const filled = Object.values(specs).filter((value) => value !== undefined).length;
    if (!filled) {
      toast.error('Không tìm thấy giá, số phòng hay diện tích trong đoạn chữ.');
      return;
    }
    setValues((previous) => ({
      ...previous,
      fullAddress: specs.addressLine ?? previous.fullAddress,
      price: specs.price !== undefined ? String(specs.price) : previous.price,
      beds: specs.beds !== undefined ? String(specs.beds) : previous.beds,
      baths: specs.baths !== undefined ? String(specs.baths) : previous.baths,
      sqft: specs.sqft !== undefined ? String(specs.sqft) : previous.sqft,
      yearBuilt: specs.yearBuilt !== undefined ? String(specs.yearBuilt) : previous.yearBuilt,
      type: specs.type ?? previous.type,
    }));
    toast.success(`Đã điền ${filled} mục. Kiểm tra lại trước khi lưu.`);
  }

  async function uploadFiles(files: File[]) {
    const imageFiles = files.filter((file) => file.type.startsWith('image/'));
    if (!imageFiles.length) return;
    setUploadingCount((count) => count + imageFiles.length);
    for (const file of imageFiles) {
      try {
        const compressed = await compressImageFile(file);
        URL.revokeObjectURL(compressed.previewUrl);
        const uploaded = await libraryService.upload(compressed.file, UPLOAD_FOLDER);
        setImages((previous) => (previous.some((image) => image.src === uploaded.path)
          ? previous
          : [...previous, { src: uploaded.path, alt: '' }]));
      } catch (error) {
        toast.error(`${file.name}: ${getErrorMessage(error)}`);
      } finally {
        setUploadingCount((count) => count - 1);
      }
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    void uploadFiles([...event.dataTransfer.files]);
  }

  function makeCover(index: number) {
    setImages((previous) => [previous[index], ...previous.filter((_, imageIndex) => imageIndex !== index)]);
  }

  function removeImage(index: number) {
    setImages((previous) => previous.filter((_, imageIndex) => imageIndex !== index));
  }

  function resetForNextListing() {
    setValues((previous) => ({ ...EMPTY_VALUES, isActive: previous.isActive, status: previous.status }));
    setImages([]);
    setPastedText('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function saveListing(goToList: boolean) {
    const price = toWholeNumber(values.price);
    if (!address.street || !address.city) {
      toast.error('Địa chỉ cần có số nhà, đường và thành phố. VD: 12 Sendero, Irvine, CA 92603');
      return;
    }
    if (price <= 0) {
      toast.error('Giá phải lớn hơn 0');
      return;
    }
    if (uploadingCount > 0) {
      toast.error('Ảnh đang tải lên, chờ xong rồi lưu.');
      return;
    }
    if (images.length > MAX_IMAGES) {
      toast.error(`Tối đa ${MAX_IMAGES} ảnh mỗi căn, hãy bỏ bớt ${images.length - MAX_IMAGES} ảnh.`);
      return;
    }
    setIsSaving(true);
    try {
      const title = address.street;
      const yearBuilt = toWholeNumber(values.yearBuilt);
      await propertyService.add({
        title,
        status: values.status,
        type: values.type,
        region,
        price,
        listedAt: todayIso(),
        isActive: values.isActive,
        isFeatured: values.isFeatured,
        address: address.street,
        city: address.city,
        state: 'CA',
        zip: address.zip || undefined,
        beds: toWholeNumber(values.beds),
        baths: Math.max(0, Math.round((Number(values.baths) || 0) * 100) / 100),
        sqft: toWholeNumber(values.sqft),
        yearBuilt: yearBuilt >= 1800 ? yearBuilt : undefined,
        description: values.description.trim() || undefined,
        translations: values.descriptionVi.trim() ? { vi: { description: values.descriptionVi.trim() } } : undefined,
        images: images.length ? images.map((image) => ({ src: image.src, alt: `${title}, ${address.city}` })) : undefined,
      });
      await queryClient.invalidateQueries({ queryKey: PROPERTY_QUERY_KEY });
      setSavedCount((count) => count + 1);
      toast.success(`Đã lưu ${title}, ${address.city}`);
      if (goToList) router.push(adminRoutes.properties.list);
      else resetForNextListing();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  }

  const isBusy = isSaving || uploadingCount > 0;

  return (
    <form
      className="mx-auto max-w-3xl space-y-6"
      onSubmit={(event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        void saveListing(false);
      }}
    >
      <div className="space-y-2">
        <Link href={adminRoutes.properties.list} className="inline-flex items-center gap-1 text-sm text-slate-600 hover:underline">
          <ArrowLeft size={14} /> Nhà đăng bán
        </Link>
        <h1 className="text-3xl font-semibold">Nhập nhanh nhà đăng bán</h1>
        <p className="text-sm text-slate-600">
          Điền địa chỉ, giá, thông số và kéo ảnh vào là xong. Tên nhà, ngày đăng, vùng và toạ độ được tự điền.
          {savedCount > 0 && <strong> Đã lưu {savedCount} căn trong phiên này.</strong>}
        </p>
      </div>

      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
        <label className={LABEL_CLASS}>Dán thông số (không bắt buộc)
          <textarea
            className={INPUT_CLASS}
            rows={3}
            value={pastedText}
            placeholder={'VD: $1,250,000 · 4 bd · 3 ba · 2,150 sqft · Built in 1998\n12 Sendero, Irvine, CA 92603'}
            onChange={(event) => setPastedText(event.target.value)}
          />
        </label>
        <button type="button" className="admin-secondary-button" disabled={!pastedText.trim()} onClick={handleFillFromText}>
          Điền tự động từ đoạn chữ
        </button>
      </section>

      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <label className={LABEL_CLASS}>Địa chỉ đầy đủ *
          <input
            className={INPUT_CLASS}
            required
            value={values.fullAddress}
            placeholder="VD: 12 Sendero, Irvine, CA 92603"
            onChange={(event) => updateValue('fullAddress', event.target.value)}
          />
        </label>
        {values.fullAddress.trim() && (
          <p className="text-sm text-slate-600">
            Đường: <strong>{address.street || '—'}</strong> · Thành phố: <strong>{address.city || 'chưa nhận ra, thêm dấu phẩy trước tên thành phố'}</strong>
            {' '}· ZIP: <strong>{address.zip || '—'}</strong>
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <label className={LABEL_CLASS}>Giá (USD) *
            <input className={INPUT_CLASS} required inputMode="numeric" value={values.price} placeholder="1250000" onChange={(event) => updateValue('price', event.target.value)} />
          </label>
          <label className={LABEL_CLASS}>Loại nhà
            <select className={INPUT_CLASS} value={values.type} onChange={(event) => updateValue('type', event.target.value)}>
              {PROPERTY_TYPE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
          <label className={LABEL_CLASS}>Trạng thái
            <select className={INPUT_CLASS} value={values.status} onChange={(event) => updateValue('status', event.target.value)}>
              {PROPERTY_STATUS_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
        </div>

        <div className="grid gap-4 grid-cols-2 sm:grid-cols-4">
          <label className={LABEL_CLASS}>Phòng ngủ
            <input className={INPUT_CLASS} type="number" min={0} value={values.beds} onChange={(event) => updateValue('beds', event.target.value)} />
          </label>
          <label className={LABEL_CLASS}>Phòng tắm
            <input className={INPUT_CLASS} type="number" min={0} step={0.25} value={values.baths} onChange={(event) => updateValue('baths', event.target.value)} />
          </label>
          <label className={LABEL_CLASS}>Diện tích (sqft)
            <input className={INPUT_CLASS} inputMode="numeric" value={values.sqft} onChange={(event) => updateValue('sqft', event.target.value)} />
          </label>
          <label className={LABEL_CLASS}>Năm xây
            <input className={INPUT_CLASS} type="number" min={1800} max={2100} value={values.yearBuilt} onChange={(event) => updateValue('yearBuilt', event.target.value)} />
          </label>
        </div>

        <label className={`${LABEL_CLASS} max-w-xs`}>Vùng
          <select className={INPUT_CLASS} value={region} onChange={(event) => updateValue('region', event.target.value)}>
            {PROPERTY_REGION_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>

        <label className={LABEL_CLASS}>Mô tả
          <textarea
            className={INPUT_CLASS}
            rows={6}
            value={values.description}
            placeholder="Mỗi đoạn cách nhau một dòng trống"
            onChange={(event) => updateValue('description', event.target.value)}
          />
        </label>

        <label className={LABEL_CLASS}>Mô tả (Tiếng Việt)
          <textarea
            className={INPUT_CLASS}
            rows={6}
            value={values.descriptionVi}
            placeholder="Hiện ở bản tiếng Việt của trang. Để trống thì dùng mô tả tiếng Anh."
            onChange={(event) => updateValue('descriptionVi', event.target.value)}
          />
        </label>
      </section>

      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
        <p className="text-sm font-medium">Ảnh (ảnh đầu tiên là ảnh bìa)</p>
        <div
          role="button"
          tabIndex={0}
          className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-8 text-sm text-slate-600 ${isDragging ? 'border-slate-900 bg-slate-50' : 'border-slate-300'}`}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') fileInputRef.current?.click(); }}
          onDragOver={(event) => { event.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          <Upload size={22} />
          <span>Kéo thả ảnh vào đây hoặc bấm để chọn từ máy (chọn được nhiều ảnh)</span>
          {uploadingCount > 0 && <strong>Đang tải {uploadingCount} ảnh…</strong>}
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          hidden
          onChange={(event) => {
            void uploadFiles([...(event.target.files ?? [])]);
            event.target.value = '';
          }}
        />
        {images.length > 0 && (
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {images.map((image, index) => (
              <li key={image.src} className="relative overflow-hidden rounded-lg border border-slate-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={resolveImageUrl(image.src) ?? ''} alt="" className="aspect-[4/3] w-full object-cover" />
                {index === 0 && <span className="absolute left-1 top-1 rounded bg-slate-900 px-2 py-0.5 text-xs text-white">Bìa</span>}
                <div className="absolute right-1 top-1 flex gap-1">
                  {index > 0 && (
                    <button type="button" title="Đặt làm ảnh bìa" className="rounded bg-white/90 p-1" onClick={() => makeCover(index)}>
                      <Star size={14} />
                    </button>
                  )}
                  <button type="button" title="Bỏ ảnh" className="rounded bg-white/90 p-1" onClick={() => removeImage(index)}>
                    <X size={14} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-wrap items-center gap-6 rounded-xl border border-slate-200 bg-white p-5 text-sm">
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={values.isActive} onChange={(event) => updateValue('isActive', event.target.checked)} />
          Hiển thị ngay trên website
        </label>
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={values.isFeatured} onChange={(event) => updateValue('isFeatured', event.target.checked)} />
          Nổi bật (Featured Homes trang chủ)
        </label>
      </section>

      <div className="flex flex-wrap gap-3">
        <button type="submit" className="admin-primary-button" disabled={isBusy}>
          {isSaving ? 'Đang lưu…' : 'Lưu & nhập căn tiếp'}
        </button>
        <button
          type="button"
          className="admin-secondary-button"
          disabled={isBusy}
          onClick={(event) => {
            const form = event.currentTarget.form;
            if (form?.reportValidity()) void saveListing(true);
          }}
        >
          Lưu & về danh sách
        </button>
      </div>
    </form>
  );
}
