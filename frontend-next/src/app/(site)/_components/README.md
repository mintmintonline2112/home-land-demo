# `app/(site)/_components` — bản đồ thư mục

Code giao diện của site public, không phải route. Chia theo **vai trò**, không theo trang:

```
_components/
├── layout/              Khung trang — chỉ (site)/layout.tsx dùng
│   ├── Header.tsx       Menu CMS + Brand + SocialIcons
│   ├── Footer.tsx
│   ├── Brand.tsx        Logo + tên thương hiệu (Header, Footer dùng chung)
│   ├── SocialIcons.tsx
│   ├── CopyGuard.tsx    Chặn copy (client)
│   └── SiteEffects.tsx  Hiệu ứng cuộn / reveal / đếm số (client, GSAP)
│
├── sections/            Section CMS — mỗi thư mục = MỘT component, tên = key registry
│   ├── README.md        ⟵ QUY ĐỊNH viết section: đọc trước khi thêm / sửa
│   ├── index.ts         Registry: key → component (+ bảng tên cũ)
│   ├── _shared/         Đồ dùng chung của mọi section (data / blocks / icons)
│   ├── _template/       Bản mẫu cho section mới (`npm run section:new <key>`)
│   ├── hero/            Hero.tsx + SearchBar.client.tsx (ô tìm nhà)
│   ├── property-grid/   PropertyGrid.tsx + PropertyTabs.client.tsx (tab theo vùng)
│   ├── contact/         Contact.tsx + ContactPanel.client.tsx (đọc ?topic=)
│   └── …                (10 section + generic-block)
│
├── property/            PropertyCard + FavoriteButton — thẻ nhà dùng chung (section + trang properties)
├── layout/TrackingCodes.tsx  Mã theo dõi nhập trong Admin → Mã theo dõi (GTM, GA4, Pixel, mã HTML tuỳ chỉnh)
├── i18n/                SiteLangProvider (ngôn ngữ en / vi cho client) + SiteLink (link tự thêm /vi)
│
├── SectionRenderer.tsx  Trang → danh sách section → component theo registry
├── ui.tsx               Class Tailwind đặt tên (SECTION*, PHOTO_FRAME…) + Eyebrow, CtaBand
├── PageHero.tsx         Băng tiêu đề đầu trang (server, dịch chữ "Home" theo ngôn ngữ)
├── Breadcrumbs.tsx      Đường dẫn trang (server)
└── forms.tsx            ContactForm, PropertyInquiryForm (client; section contact + trang chi tiết nhà dùng)
```

Quy tắc đặt chỗ:

| Cần thêm | Đặt ở |
|---|---|
| Section CMS mới | `sections/<key>/` — theo `sections/README.md` |
| Phần tương tác của MỘT section | cùng thư mục section đó, tên `<Tên>.client.tsx` |
| Khối / helper mà ≥ 2 section dùng | `sections/_shared/` |
| Class hoặc mảnh giao diện cả site dùng (section lẫn trang dựng tay) | `ui.tsx` |
| Thứ chỉ khung trang dùng | `layout/` |
| Form gửi dữ liệu | `forms.tsx` |
| UI không dính nghiệp vụ, site + admin cùng dùng | `src/components/ui/` (Button, Badge, Card, Spinner, Modal — giữ sẵn để dùng chung, xem README trong đó) |

Đặt tên file: component `PascalCase.tsx`; file client thêm `.client.tsx`; thư mục `kebab-case`.

### Mã theo dõi (`layout/TrackingCodes.tsx`)

Ba vị trí (`slot`):

- `head`: GTM, GA4 (gtag.js), Pixel, ô "headCode";
- `body-start`: `<noscript>` của GTM / Pixel, ô "bodyStartCode";
- `body-end`: ô "bodyEndCode".

Cách chèn trong App Router (không ghi được HTML thô vào `<head>`):

- `<script>` → `next/script` strategy="afterInteractive": chạy sau khi React hydrate, giữ src / nội dung inline / async /
  defer / type / id / data-*. Hệ quả: `document.write` không hoạt động, và HTML server trả về chỉ có
  `<link rel="preload">` (script src); thẻ `<script>` thật xuất hiện sau khi JS chạy.
- `<meta>`, `<link>` → phần tử React; React 19 tự đưa lên `<head>`.
- HTML khác → `<div style="display:contents" dangerouslySetInnerHTML>` tại vị trí tương ứng (headCode → đầu body).

Thẻ xác minh (google-site-verification…) không đi qua đây mà qua Metadata `verification` trong `generateMetadata` của
`app/(site)/layout.tsx`.
