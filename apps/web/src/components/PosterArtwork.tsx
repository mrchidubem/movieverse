import { useState } from "react";
import { tmdbImg } from "../lib/api";

/**
 * Theatrical Artwork Renderer.
 * Loads official TMDB responsive artwork; if an unannounced title has no uploaded
 * poster yet, renders a quiet monochrome 35mm film frame (zero gradients, zero AI badges).
 */
export function PosterArtwork({
  path,
  title,
  year,
  director,
  aspect = "poster",
  eager = false,
  className = "",
}: {
  path: string | null | undefined;
  title: string;
  year?: number | string | null;
  director?: string;
  aspect?: "poster" | "backdrop";
  eager?: boolean;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const src = aspect === "backdrop" ? tmdbImg(path, "w1280") : tmdbImg(path, "w500");
  const srcSet =
    aspect === "backdrop"
      ? path
        ? `${tmdbImg(path, "w780")} 780w, ${tmdbImg(path, "w1280")} 1280w`
        : undefined
      : path
        ? `${tmdbImg(path, "w342")} 342w, ${tmdbImg(path, "w500")} 500w`
        : undefined;

  if (!src || failed) {
    return (
      <div
        className={`relative flex flex-col justify-end overflow-hidden p-4 select-none ${
          aspect === "backdrop" ? "aspect-[16/9]" : "aspect-[2/3]"
        } ${className}`}
        style={{
          background: "#16181E",
          color: "#E5E7EB",
        }}
        aria-label={title}
      >
        <div
          className="pointer-events-none absolute inset-2.5 rounded-lg"
          style={{ border: "1px solid rgba(255,255,255,0.08)" }}
          aria-hidden="true"
        />
        <div className="relative z-10 p-1">
          <div
            className="font-semibold tracking-tight leading-snug line-clamp-3"
            style={{ fontSize: aspect === "backdrop" ? "20px" : "14.5px", color: "#F3F4F6" }}
          >
            {title}
          </div>
          <div className="mt-1 text-[11px] font-mono-num" style={{ color: "#9CA3AF" }}>
            {year || "Upcoming"}
            {director ? ` · ${director}` : ""}
          </div>
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      srcSet={srcSet}
      sizes={aspect === "backdrop" ? "(min-width: 960px) 840px, 100vw" : "(min-width: 768px) 210px, 46vw"}
      alt={`${title} ${aspect}`}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      onError={() => setFailed(true)}
      className={`block w-full object-cover ${
        aspect === "backdrop" ? "aspect-[16/9]" : "aspect-[2/3]"
      } ${className}`}
    />
  );
}
