"use client";

/**
 * Bộ ảnh của trang chi tiết nhà dạng slider: ảnh lớn có nút trước / sau, số thứ tự ảnh, vuốt trên điện thoại, phím mũi tên trái / phải;
 * bên dưới là một hàng ảnh nhỏ cuộn ngang, ảnh đang xem luôn được cuộn vào giữa (chỉ cuộn hàng ảnh, không cuộn cả trang).
 * Dùng bởi: app/(site)/properties/[slug]/page.tsx.
 * Lưu ý: ảnh nhỏ dùng bản thu nhỏ của Unsplash (đổi w=1400 thành w=400) để nhẹ; ảnh upload thường không có tham số đó nên giữ nguyên.
 * Hàng ảnh nhỏ để w-0 min-w-full: không có thì 30+ ảnh nhỏ kéo cột lưới của trang rộng ra hàng nghìn px.
 * Phím mũi tên chỉ đổi ảnh khi con trỏ đang ở trong slider (onKeyDown trên khung), không chiếm phím của cả trang.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type TouchEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { PropertyImage } from "@/types/property";
import { cn } from "@/utils/cn";

const SWIPE_MIN_PX = 40;

const toThumbnail = (src: string) => src.replace("w=1400", "w=400");

export function PropertyGallery({ images, title }: { images: PropertyImage[]; title: string }) {
  const [activeIndex, setActiveIndex] = useState(0);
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
    "absolute top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center bg-paper/90 text-navy-900 shadow-soft transition-[background-color,opacity] duration-200 ease-brand hover:bg-paper focus-visible:outline-2 focus-visible:outline-navy-800";

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={`${title} photos`}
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
        {imageCount > 1 ? (
          <>
            <button type="button" onClick={showPrevious} aria-label="Previous photo" className={cn(arrowClass, "left-3")}>
              <ChevronLeft size={22} />
            </button>
            <button type="button" onClick={showNext} aria-label="Next photo" className={cn(arrowClass, "right-3")}>
              <ChevronRight size={22} />
            </button>
            <span className="absolute right-3 bottom-3 bg-navy-900/80 px-2.5 py-1 text-xs font-semibold tracking-wide text-white" aria-live="polite">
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
              aria-label={`View photo ${index + 1}`}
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
