/**
 * Phục vụ /indexnow-key.txt: file khoá để Bing / IndexNow xác nhận website khi backend báo URL mới (keyLocation trỏ tới đây).
 * Dùng bởi: Next.js route /indexnow-key.txt; mã khoá lấy từ GET /client/seo/indexnow-key (backend IndexNowService tự sinh, lưu DB).
 * Lưu ý: nội dung phải đúng bằng mã khoá, không thêm ký tự. Route chạy động (không dựng sẵn lúc build) nhưng fetch mã khoá được
 * cache 1 ngày vì mã không đổi. API lỗi thì trả 503 để Bing thử lại sau, không trả 404 (404 làm Bing coi mã khoá sai).
 */
import { apiFetch } from "@/api/api-fetch";

export const dynamic = "force-dynamic";

const KEY_CACHE_SECONDS = 86400;

export async function GET() {
  try {
    const { key } = await apiFetch<{ key: string }>("client/seo/indexnow-key", {
      next: { revalidate: KEY_CACHE_SECONDS },
    });
    return new Response(key, {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  } catch {
    return new Response("Service unavailable", {
      status: 503,
      headers: { "Retry-After": "300" },
    });
  }
}
