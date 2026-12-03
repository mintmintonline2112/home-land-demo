"use client";

/**
 * Bộ ảnh của trang chi tiết nhà dạng slider: ảnh lớn có nút trước / sau, số thứ tự ảnh, vuốt trên điện thoại, phím mũi tên trái / phải;
 * bên dưới là một hàng ảnh nhỏ cuộn ngang, ảnh đang xem luôn được cuộn vào giữa (chỉ cuộn hàng ảnh, không cuộn cả trang).
 * Góc trên trái ảnh lớn có nhãn trạng thái (For Sale, Coming Soon…; Sold dùng màu đỏ (--danger) để khác biệt).
 * Dùng bởi: app/(site)/properties/[slug]/page.tsx.
 * Lưu ý: ảnh nhỏ dùng bản thu nhỏ của Unsplash (đổi w=1400 thành w=400) để nhẹ; ảnh upload thường không có tham số đó nên giữ nguyên.
 * Hàng ảnh nhỏ để w-0 min-w-full: không có thì 30+ ảnh nhỏ kéo cột lưới của trang rộng ra hàng nghìn px.
 * Nút trước / sau ẩn trên máy tính, hiện khi rê chuột vào ảnh; màn hình cảm ứng (hover: none) luôn hiện.
 * Phím mũi tên chỉ đổi ảnh khi con trỏ đang ở trong slider (onKeyDown trên khung), không chiếm phím của cả trang.
 * Nhãn trạng thái và nhãn trợ năng dịch theo ngôn ngữ đang xem; so "Sold" bằng giá trị gốc.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type TouchEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { PropertyImage } from "@/types/property";
import { cn } from "@/utils/cn";
import { useSiteMessages } from "@/app/(site)/_components/i18n/SiteLangProvider";
import { translateLabel } from "@/app/(site)/_lib/site-messages";

const SWIPE_MIN_PX = 40;

const toThumbnail = (src: string) => src.replace("w=1400", "w=400");

export function PropertyGallery({ images, title, status }: { images: PropertyImage[]; title: string; status?: string }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const messages = useSiteMessages();
  const touchStartXRef = useRef<number | null>(null);
  const thumbnailStripRef = useRef<HTMLDivElement>(null);
  const imageCount = images.length;
  const activeImage = images[activeIndex];

  useEffect(() => {
    const strip = thumbnailStripRef.current;
    const thumbnail = strip?.children[activeIndex] as HTMLElement | undefined;
    if (!strip || !thumbnail) return;
    strip.scrollTo({ left: thumbnail.offsetLeft - (strip.clientWidth - thumbnail.clientWidth) / 2, behavior: "smooth" });
  }, [activeIndex]);

  if (!activeImage) return null;

  const showImage = (index: number) => setActiveIndex((index + imageCount) % imageCount);
  const showPrevious = () => showImage(activeIndex - 1);
  const showNext = () => showImage(activeIndex + 1);

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "ArrowLeft") showPrevious();
    if (e.key === "ArrowRight") showNext();
  }

  function handleTouchStart(e: TouchEvent<HTMLDivElement>) {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(e: TouchEvent<HTMLDivElement>) {
    const startX = touchStartXRef.current;
    const endX = e.changedTouches[0]?.clientX;
    touchStartXRef.current = null;
    if (startX === null || endX === undefined || Math.abs(endX - startX) < SWIPE_MIN_PX) return;
    if (endX < startX) showNext();
    else showPrevious();
  }

  const arrowClass =
    "absolute top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center border border-white/40 bg-navy-900/35 text-white backdrop-blur-sm transition-[background-color,border-color,color,opacity,transform] duration-300 ease-brand hover:border-white hover:bg-white hover:text-navy-900 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:opacity-0 md:group-hover:opacity-100 [@media(hover:none)]:opacity-100";

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={messages.property.photosOf(title)}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="outline-none"
    >
      <div
        className="group relative aspect-[16/9] overflow-hidden bg-cream"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={activeImage.src}
          src={activeImage.src}
          alt={`${title} — ${activeImage.alt}`}
          className="h-full w-full object-cover"
          fetchPriority={activeIndex === 0 ? "high" : undefined}
        />
        {status ? (
          <span
            className={cn(
              "absolute top-4 left-4 px-3 py-1.5 text-2xs font-bold tracking-sm uppercase shadow-soft",
              status === "Sold" ? "bg-danger text-light" : "bg-navy-800 text-light",
            )}
          >
            {translateLabel(messages.property.statuses, status)}
          </span>
        ) : null}
        {imageCount > 1 ? (
          <>
            <button type="button" onClick={showPrevious} aria-label={messages.property.previousPhoto} className={cn(arrowClass, "left-4 md:-translate-x-2 md:group-hover:translate-x-0")}>
              <ChevronLeft size={24} strokeWidth={1.5} />
            </button>
            <button type="button" onClick={showNext} aria-label={messages.property.nextPhoto} className={cn(arrowClass, "right-4 md:translate-x-2 md:group-hover:translate-x-0")}>
              <ChevronRight size={24} strokeWidth={1.5} />
            </button>
            <span className="absolute right-4 bottom-4 border border-white/30 bg-navy-900/45 px-3 py-1.5 text-xs font-semibold tracking-[0.12em] text-white tabular-nums backdrop-blur-sm" aria-live="polite">
              {activeIndex + 1} / {imageCount}
            </span>
          </>
        ) : null}
      </div>
      {imageCount > 1 ? (
        <div ref={thumbnailStripRef} className="relative mt-3 flex w-0 min-w-full snap-x gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]">
          {images.map((image, index) => (
            <button
              key={image.src}
              type="button"
              onClick={() => setActiveIndex(index)}
              aria-label={messages.property.viewPhoto(index + 1)}
              aria-current={index === activeIndex}
              className={cn(
                "aspect-[3/2] w-28 shrink-0 snap-start overflow-hidden border-2 transition-[border-color,opacity] duration-200 ease-brand sm:w-32",
                index === activeIndex ? "border-navy-800" : "border-transparent opacity-70 hover:opacity-100",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={toThumbnail(image.src)} alt="" loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
