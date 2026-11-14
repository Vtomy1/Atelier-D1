import React, { useCallback, useRef, useState } from "react";
import { MoveHorizontal } from "lucide-react";

interface CompareSliderProps {
  beforeSrc: string;
  afterSrc: string;
  beforeAlt?: string;
  afterAlt?: string;
  aspectRatio: number;
}

export const CompareSlider: React.FC<CompareSliderProps> = ({
  beforeSrc,
  afterSrc,
  beforeAlt = "Reference input",
  afterAlt = "Generated transformation",
  aspectRatio,
}) => {
  const [position, setPosition] = useState(50);
  const [dragging, setDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const updateFromClientX = useCallback((clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(0, Math.min(100, pct)));
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragging) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      setDragging(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setPosition((p) => Math.max(0, p - 4));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setPosition((p) => Math.min(100, p + 4));
    }
  };

  return (
    <div
      ref={containerRef}
      role="slider"
      tabIndex={0}
      aria-label="Before and after image comparison"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(position)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={handleKeyDown}
      style={{ aspectRatio: String(aspectRatio) }}
      className="relative w-full max-h-[68vh] mx-auto overflow-hidden rounded-lg border border-[#27272E] bg-[#09090B] select-none cursor-ew-resize focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
    >
      {/* After (Generated) full base layer */}
      <img
        src={afterSrc}
        alt={afterAlt}
        referrerPolicy="no-referrer"
        draggable={false}
        className="absolute inset-0 w-full h-full object-contain pointer-events-none"
      />

      {/* Before (Original) clipped layer */}
      <div
        className="absolute inset-0 overflow-hidden pointer-events-none"
        style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
      >
        <img
          src={beforeSrc}
          alt={beforeAlt}
          referrerPolicy="no-referrer"
          draggable={false}
          className="w-full h-full object-contain"
        />
      </div>

      {/* Measured contrast corner scrims */}
      <div className="pointer-events-none absolute top-3 left-3 px-2 py-1 rounded bg-black/65 backdrop-blur-sm text-[11px] font-medium tracking-wide text-[#F4F4F5]">
        Original
      </div>
      <div className="pointer-events-none absolute top-3 right-3 px-2 py-1 rounded bg-black/65 backdrop-blur-sm text-[11px] font-medium tracking-wide text-[#F4F4F5]">
        Generated
      </div>

      {/* Vertical hairline + handle */}
      <div
        className="pointer-events-none absolute inset-y-0 w-px bg-white/80 shadow-[0_0_8px_rgba(0,0,0,0.6)]"
        style={{ left: `${position}%` }}
      >
        <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#141417] border border-white/60 text-white flex items-center justify-center shadow-lg">
          <MoveHorizontal className="w-4 h-4" />
        </div>
      </div>
    </div>
  );
};
