# Thu thập listing

Mở **Admin → Bất động sản → Thu thập nhà** (`/admin/property-crawl`).

## Đọc tin đang mở

Trên máy local chạy CMS và Chrome Hani, điền `PROPERTY_CRAWL_OPEN_TAB_PORT` trong `backend/.env`
bằng cổng `CHROME_DEBUG_PORT` của auto-writer (mặc định `9222`), rồi khởi động lại API.
Mở một trang chi tiết Zillow hoặc Redfin trong Chrome Hani và để đúng một tab chi tiết.
Chọn **Đọc tin đang mở**, bấm nút đọc và kiểm tra bản xem trước trước khi nhập.
Mỗi lần bấm đọc một tin và ghi địa chỉ, giá, mã MLS nếu hiển thị, loại nhà và thông số có sẵn. Với tin **Sold**, giá lấy từ nhãn **Sold for**.
Nếu nguồn yêu cầu xác minh, CMS chờ tối đa hai phút và tiếp tục đọc chính tin đó sau khi bạn xác minh thủ công.
Zillow hỗ trợ mở **See all photos** và mục **Photos** trên tin Showcase. Redfin đọc ảnh của đúng căn đã tải trên tab chi tiết. Mỗi tin lưu tối đa 40 URL ảnh.
Chọn **Nhập kèm ảnh mà tôi có quyền sử dụng** khi nhập tin. Với Zillow, CMS lưu các tệp ảnh vào thư mục `zillow` trong **Thư viện** và gắn chúng vào **Bộ ảnh** của căn nhà.
Với tin đã nhập, **Đồng bộ ảnh** cập nhật bộ ảnh cho căn nhà đã liên kết và giữ các trường còn lại. Nếu tải thiếu ảnh Zillow, CMS giữ bộ ảnh hiện tại và dùng lại các tệp đã lưu khi thử tiếp.

Vĩ độ và kinh độ trong bản xem trước được đọc từ đúng căn Zillow đang mở. Nếu trang thiếu tọa độ, CMS tra theo địa chỉ khi nhập để sử dụng trên bản đồ tìm kiếm.

## URL chi tiết qua trình duyệt

Chọn **URL chi tiết qua trình duyệt** và dán tối đa 60 URL HTTPS, mỗi dòng một trang chi tiết
từ website đối tác đã cấp quyền. Chrome / Chromium của backend mở từng URL và lưu kết quả vào phần
xem trước hiện có. Admin xem ảnh qua liên kết nguồn, kiểm tra và chọn tin cần nhập. Ảnh lưu dưới dạng URL.

Cài Chrome / Chromium trên máy chạy API và đặt `PROPERTY_CRAWL_CHROME_PATH` thành đường dẫn tuyệt đối
tới executable. Trên Linux, API cần chạy bằng tài khoản hỗ trợ Chromium sandbox. Đặt
`PROPERTY_CRAWL_BROWSER_HOST` thành hostname chính xác của nguồn. `listings.example.com` trong `.env.example`
là giá trị minh họa. Với Zillow, mở từng trang chi tiết trong Chrome Hani và dùng **Đọc tin đang mở**. Nếu ảnh đăng trên
CDN khác, điền `PROPERTY_CRAWL_BROWSER_IMAGE_HOSTS` với danh sách hostname cách nhau bằng dấu phẩy.
Chạy `npm run db:run` để thêm cột chế độ, rồi khởi động lại API. Chrome chạy trong một phiên riêng cho từng URL.

Trang chi tiết cần xuất bản JSON-LD `RealEstateListing` với `mainEntity` là `Apartment`, `House` hoặc
`SingleFamilyResidence`, hoặc cung cấp loại nhà qua `accommodationCategory`. `Offer` cần `businessFunction`
là `Sell`, `availability` là `InStock` hoặc `PreOrder`, giá nguyên dương và `priceCurrency` là `USD`.
Nguồn có thể xuất dữ liệu ở JSON-LD nhúng sẵn hoặc tạo từ JavaScript trên cùng host. Nếu nhận `403`, `429`
hoặc trang xác minh, worker dừng tại URL đó. Các URL chuyển hướng cần thay bằng URL chi tiết đích.
Chế độ này dành cho nguồn đối tác.

Migration `1792301800000` xóa các lượt và bản xem trước của crawler tìm kiếm Zillow cũ. Tin đã nhập vào **Nhà đăng bán** và dữ liệu từ hai chế độ Playwright được giữ lại.

## Vận hành

Hàng đợi, bản xem trước và lịch retry lưu MySQL. Sau restart, worker tiếp tục các lượt đọc URL chi tiết đang `queued` / `running`,
chỉ chạy khi đã tới `nextAttemptAt`. Mỗi tick xử lý một trang và chờ 3 giây trước tick tiếp theo.
Các lượt được chọn theo thời điểm xử lý gần nhất. Mỗi lượt nhận tối đa 60 URL đầu vào và hàng đợi có tối đa 5 lượt chờ hoặc đang chạy.

Khóa MySQL theo database ngăn hai worker lấy trang cùng lúc; khóa riêng bảo vệ tạo/tiếp tục lượt và nhập listing.
Trình duyệt tải trang ngoài transaction. Mỗi tin mới được ghi trong cùng transaction với tiến độ và hàng đợi.
lỗi ghi mốc sẽ rollback cả trang, có thể thử lại từ URL cũ mà không bỏ sót / nhân đôi dữ liệu.
Import cũng nguyên tử và được khóa giữa các lượt. Lỗi làm mới cache sau khi import không biến thao tác đã commit thành lỗi nhập;
log ghi `crawl.import.cache_refresh_failed`, cache public vẫn hết hạn theo TTL bình thường.

| Tình huống | Xử lý |
|---|---|
| Timeout, lỗi kết nối tạm thời, HTTP 408/425/500/502/503/504, deadlock | Tối đa 3 lần retry thêm cho cùng trang, chờ 5 / 15 / 45 giây, hoặc lâu hơn nếu có Retry-After |
| Hết retry | `failed` nếu chưa có dữ liệu, `partial` nếu đã có; giữ URL để admin tiếp tục |
| HTTP 401/403/405/429 hoặc nhận diện trang xác minh kể cả HTTP 200 | `blocked`, giữ URL, không tự retry; tạm nghỉ nguồn tối thiểu 60 giây hoặc theo Retry-After trước khi cho tiếp tục |
| Một lượt đang bị nguồn chặn và còn thời gian nghỉ | Các lượt đọc URL chi tiết khác tạm ngừng gọi nguồn; hủy lượt vẫn giữ thời gian nghỉ đã lưu |
| JSON/cấu trúc HTML đổi hoặc lỗi không được phân loại tạm thời | Dừng với mã lỗi; cần kiểm tra parser/nguồn |
| Admin hủy hoặc app shutdown | Hủy HTTP đang chờ trong process hiện tại; không commit dữ liệu sau hủy, giữ mốc phục hồi sau shutdown |

`Retry-After` hỗ trợ số giây và ngày HTTP, giới hạn thời gian chờ tối đa 24 giờ. Một trang thành công reset `retryCount`,
giữ `failureCount` của cả lượt. `duplicateCount` đếm các URL có mã tin đã lưu trong lượt. `skipped` đếm các URL có tin không đạt tiêu chí.

Admin hiển thị tổng lỗi, lần retry trang hiện tại, số trùng, thời gian xử lý trang gần nhất và thời điểm xử lý gần nhất.
Các trường thống kê mới của lượt cũ bắt đầu từ 0; không suy ngược lịch sử từ listing đã lưu.
Log có các sự kiện `crawl.page.saved`, `crawl.page.failed`, `crawl.worker.error`, `crawl.shutdown.error` để theo dõi trên server.

## Kiểm tra

```bash
npm test -- --runInBand
npm run check:crawl
npx tsc --noEmit -p tsconfig.json
npm run build
```

`check:crawl` chỉ chạy khi `.env` trỏ MySQL local, cần quyền tạo database. Nó tự tạo và xóa database ngẫu nhiên
`crawl_check_<12 ký tự hex>`, kiểm tra migration, nhập/cập nhật/chống trùng, retry qua restart, giới hạn retry, cooldown,
công bằng giữa các lượt, hai worker, hủy/shutdown giữa request, rollback khi ghi mốc thất bại và lỗi cache sau import.
Không thay đổi database ứng dụng và không gửi request đến Zillow.

Kiểm tra giao diện khi API/frontend local đang chạy và đã có ít nhất một listing xem trước:

```bash
cd frontend-next
node scripts/check-property-crawl-ui.mjs
```

Script dùng Chrome/Edge headless, đăng nhập tài khoản seed (có thể đổi bằng `CRAWL_CHECK_EMAIL` / `CRAWL_CHECK_PASSWORD`),
kiểm tra chọn tin và bố cục 1440/390px. Không bấm nhập hoặc tạo lượt crawl.
Đặt `CRAWL_CHECK_SELECTION=1` để dùng API mô phỏng kiểm tra chọn riêng 45/50/25 nhà trên từng trang,
chuyển trang bỏ chọn, chỉ nhập các dòng đang hiển thị và phục hồi sau lỗi; không ghi vào dữ liệu thật.
