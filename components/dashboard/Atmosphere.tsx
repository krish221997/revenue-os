"use client";

/**
 * The atmosphere layer — drifting ambient gradient, fixed grain noise, and
 * the optional listening scanline. Fully decorative; no interactive
 * concerns. Lives at z-index 0/60/70 per globals.css.
 */
export function Atmosphere({ scanning = false }: { scanning?: boolean }) {
  return (
    <>
      <div className="atmosphere-ambient" aria-hidden />
      <div className="atmosphere-grain" aria-hidden />
      <div
        className="atmosphere-scanline"
        data-active={scanning ? "true" : "false"}
        aria-hidden
      />
    </>
  );
}
