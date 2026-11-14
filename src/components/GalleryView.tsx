import React, { useEffect, useState } from "react";
import { Download, Repeat, Trash2, X, Maximize2 } from "lucide-react";
import type { GeneratedItem } from "../types";
import { downloadDataUrl } from "../utils/image";

interface GalleryViewProps {
  items: GeneratedItem[];
  onUseAsInput: (item: GeneratedItem) => void;
  onDelete: (id: string) => void;
  onGoToStudio: () => void;
}

export const GalleryView: React.FC<GalleryViewProps> = ({
  items,
  onUseAsInput,
  onDelete,
  onGoToStudio,
}) => {
  const [lightboxItem, setLightboxItem] = useState<GeneratedItem | null>(null);

  useEffect(() => {
    if (!lightboxItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxItem(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxItem]);

  return (
    <section className="max-w-[1280px] mx-auto px-6 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#232329]">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#F4F4F5] text-balance">
            Session Gallery
          </h1>
          <p className="mt-2 text-sm text-[#A1A1AA] max-w-2xl leading-relaxed">
            Inspect generated frames, compare dimensions and seeds, download lossless copies, or
            send any visual back into the Image-to-Image input slot for iterative refinement.
          </p>
        </div>

        <div className="text-xs font-mono tabular-nums text-[#A1A1AA]">
          {items.length} {items.length === 1 ? "visual" : "visuals"} saved locally
        </div>
      </div>

      {items.length === 0 ? (
        <div className="mt-12 py-20 border border-dashed border-[#27272E] rounded-xl text-center">
          <p className="text-base font-medium text-[#F4F4F5]">No visuals rendered yet</p>
          <p className="mt-2 text-sm text-[#A1A1AA] max-w-md mx-auto">
            Upload a reference image or pick a studio starter in the Studio tab to generate your
            first transformation.
          </p>
          <button
            type="button"
            onClick={onGoToStudio}
            className="mt-6 px-5 py-2.5 rounded-lg bg-[#F4F4F5] text-[#0C0C0E] text-sm font-semibold hover:bg-white transition-colors cursor-pointer"
          >
            Open Studio Canvas
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => (
            <article
              key={item.id}
              className="group border border-[#232329] rounded-xl overflow-hidden bg-[#131316] flex flex-col"
            >
              <div className="relative aspect-[4/3] bg-[#09090B] overflow-hidden">
                <img
                  src={item.imageDataUrl}
                  alt={item.prompt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
                <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/80 via-black/30 to-transparent pointer-events-none" />
                <div className="absolute top-3 right-3 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => setLightboxItem(item)}
                    aria-label="Inspect fullscreen"
                    className="p-2 rounded-lg bg-black/70 text-white hover:bg-black transition-colors cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadDataUrl(item.imageDataUrl, `atelier-${item.id}.png`)}
                    aria-label="Download image"
                    className="p-2 rounded-lg bg-black/70 text-white hover:bg-black transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-mono tabular-nums text-[#E4E4E7]">
                  <span className="truncate">{item.model}</span>
                  <span>
                    {item.width}×{item.height}
                  </span>
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <div className="text-xs text-[#A1A1AA] font-mono tabular-nums">
                    {item.mode === "img2img" ? "Image-to-Image" : "Text-to-Image"}
                    <span className="mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    {(item.durationMs / 1000).toFixed(1)}s
                    {item.seed ? (
                      <>
                        <span className="mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        Seed {item.seed}
                      </>
                    ) : null}
                  </div>
                  <p className="mt-1.5 text-sm text-[#E4E4E7] line-clamp-2 leading-relaxed">
                    {item.prompt}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#232329]">
                  <button
                    type="button"
                    onClick={() => onUseAsInput(item)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F4F4F5] hover:text-[#60A5FA] transition-colors cursor-pointer"
                  >
                    <Repeat className="w-3.5 h-3.5" />
                    Remix in Img2Img
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    aria-label="Delete from gallery"
                    className="p-1.5 text-[#71717A] hover:text-[#EF4444] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Fullscreen Lightbox */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-6"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="max-w-5xl w-full bg-[#111114] border border-[#27272E] rounded-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#232329]">
              <div className="text-xs font-mono tabular-nums text-[#A1A1AA]">
                {lightboxItem.model} · {lightboxItem.width}×{lightboxItem.height} ·{" "}
                {lightboxItem.steps} steps
              </div>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                aria-label="Close lightbox"
                className="p-1.5 rounded-md text-[#A1A1AA] hover:text-white hover:bg-[#1C1C21] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#09090B] flex items-center justify-center max-h-[70vh] p-4">
              <img
                src={lightboxItem.imageDataUrl}
                alt={lightboxItem.prompt}
                referrerPolicy="no-referrer"
                className="max-h-[64vh] w-auto object-contain rounded"
              />
            </div>

            <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[#232329]">
              <p className="text-sm text-[#E4E4E7] leading-relaxed">{lightboxItem.prompt}</p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onUseAsInput(lightboxItem);
                    setLightboxItem(null);
                  }}
                  className="px-3.5 py-2 rounded-lg border border-[#27272E] text-xs font-medium text-[#F4F4F5] hover:bg-[#1C1C21] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Use as Input
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadDataUrl(lightboxItem.imageDataUrl, `atelier-${lightboxItem.id}.png`)
                  }
                  className="px-4 py-2 rounded-lg bg-[#F4F4F5] text-[#0C0C0E] text-xs font-semibold hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Download PNG
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
