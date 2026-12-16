"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { LetterImage } from "./letters";

const shown = 2;

export function PhotoViewer({ images, start, onClose }: { images: LetterImage[]; start: number; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(start);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    const strip = track.current;
    if (strip) strip.scrollLeft = start * strip.clientWidth;
  }, [start]);

  function go(next: number) {
    const strip = track.current;
    if (!strip) return;
    moveStrip(strip, next);
  }

  function moveStrip(strip: HTMLDivElement, next: number) {
    const target = Math.max(0, Math.min(images.length - 1, next));
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    strip.scrollTo({ left: target * strip.clientWidth, behavior: smooth ? "smooth" : "auto" });
  }

  // Listen on the window: the arrow button that just became disabled no longer holds focus.
  useEffect(() => {
    function onKey(event: globalThis.KeyboardEvent) {
      const strip = track.current;
      if (!strip || (event.key !== "ArrowRight" && event.key !== "ArrowLeft")) return;
      event.preventDefault();
      const current = Math.round(strip.scrollLeft / strip.clientWidth);
      moveStrip(strip, current + (event.key === "ArrowRight" ? 1 : -1));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <dialog ref={dialog} className="photo-viewer" aria-label={`Ảnh ${index + 1} trên ${images.length}`}
      // React passes dialog events up to the letter's own dialog, which would close it too.
      onClose={(event) => { event.stopPropagation(); onClose(); }}
      onCancel={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}>
      {/* Swiping works through native scroll snapping, on touch and with a trackpad. */}
      <div className="photo-track" ref={track}
        onScroll={(event) => setIndex(Math.round(event.currentTarget.scrollLeft / event.currentTarget.clientWidth))}
        onClick={(event) => { if (!(event.target instanceof HTMLImageElement)) dialog.current?.close(); }}>
        {images.map((image, position) => (
          <figure key={image.id} className="photo-slide">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image.url} width={image.width} height={image.height} alt={`Ảnh ${position + 1}`} draggable={false} />
          </figure>
        ))}
      </div>
      <p className="photo-count">{index + 1} / {images.length}</p>
      <button type="button" className="photo-close" onClick={() => dialog.current?.close()} aria-label="Đóng ảnh">
        <X size={22} />
      </button>
      {images.length > 1 && <>
        <button type="button" className="photo-nav previous" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Ảnh trước">
          <ChevronLeft size={26} />
        </button>
        <button type="button" className="photo-nav next" onClick={() => go(index + 1)} disabled={index === images.length - 1}
          aria-label="Ảnh tiếp theo">
          <ChevronRight size={26} />
        </button>
      </>}
    </dialog>
  );
}

/** Two photos in the letter, with the rest counted on the second; any photo opens the full-screen viewer. */
export default function LetterImages({ images }: { images?: LetterImage[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const [failed, setFailed] = useState<string[]>([]);
  useEffect(() => setFailed([]), [images]);
  if (!images?.length) return null;
  const visible = images.slice(0, shown);
  const more = images.length - shown;

  return (
    <>
      <div className={`letter-photos count-${visible.length}`}>
        {visible.map((image, position) => (
          <button key={image.id} type="button" className="letter-photo" onClick={() => setOpen(position)}
            aria-label={more > 0 && position === shown - 1 ? `Xem ảnh ${position + 1} và ${more} ảnh nữa` : `Xem ảnh ${position + 1}`}
            data-failed={failed.includes(image.id) || undefined}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image.url} width={image.width} height={image.height} alt="" loading="lazy"
              onError={() => setFailed((old) => [...old, image.id])} />
            {more > 0 && position === shown - 1 && <span className="letter-photo-more">+{more}</span>}
          </button>
        ))}
      </div>
      {open !== null && <PhotoViewer images={images} start={open} onClose={() => setOpen(null)} />}
    </>
  );
}
