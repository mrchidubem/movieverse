import { useState } from "react";
import { tmdbImg } from "../lib/api";

/**
 * Precision Cinema Artwork Renderer.
 * Uses responsive TMDB srcSet when available; falls back to an architectural
 * Obsidian-Cobalt studio plate (zero beige paper, zero broken placeholders).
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
        className={`relative flex flex-col justify-between overflow-hidden p-4 select-none ${
          aspect === "backdrop" ? "aspect-[16/9]" : "aspect-[2/3]"
        } ${className}`}
        style={{
          background: "linear-gradient(155deg, #0D1526 0%, #172542 58%, #0B111E 100%)",
          color: "#F1F5F9",
          borderBottom: "1px solid var(--line)",
        }}
        aria-label={title}
      >
        <div className="mt-7 my-auto py-1">
          <div className="h-[2px] w-7 mb-2.5 rounded-full" style={{ background: "#60A5FA" }} />
          <div
            className="font-bold tracking-tight leading-[1.12] line-clamp-3"
            style={{ fontSize: aspect === "backdrop" ? "24px" : "17px", color: "#F8FAFC" }}
          >
            {title}
          </div>
          {director && (
            <div className="mt-1.5 text-[11.5px] truncate" style={{ color: "#94A3B8" }}>
              Dir. {director}
            </div>
          )}
        </div>
        <div
          className="flex items-center justify-between text-[10px] font-mono-num uppercase tracking-wider"
          style={{ color: "#93C5FD" }}
        >
          <span>STUDIO INDEX</span>
          <span>{year || "DCP"}</span>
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
