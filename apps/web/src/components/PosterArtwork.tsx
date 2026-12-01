import { useState } from "react";
import { tmdbImg } from "../lib/api";

/**
 * Editorial Poster & Backdrop Renderer.
 * Uses responsive TMDB srcSet when available, and gracefully falls back to a bespoke
 * Criterion-inspired archival typographic plate (zero broken images in any environment).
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
  const src =
    aspect === "backdrop"
      ? tmdbImg(path, "w780")
      : tmdbImg(path, "w500");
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
          background:
            "linear-gradient(155deg, var(--sunk) 0%, color-mix(in srgb, var(--accent-soft) 65%, var(--surface)) 100%)",
          borderBottom: "1px solid var(--line)",
        }}
        aria-label={title}
      >
        <div className="mt-7 my-auto py-2">
          <div className="h-[1px] w-8 mb-2.5" style={{ background: "var(--accent)" }} />
          <div
            className="font-serif-editorial leading-[1.08] line-clamp-3"
            style={{ fontSize: aspect === "backdrop" ? "28px" : "21px", color: "var(--ink)" }}
          >
            {title}
          </div>
          {director && (
            <div className="mt-1.5 text-xs truncate" style={{ color: "var(--muted)" }}>
              Dir. {director}
            </div>
          )}
        </div>
        <div className="flex items-center justify-between text-[10px] font-mono-num tracking-wider uppercase" style={{ color: "var(--muted)" }}>
          <span>Preserved Edition</span>
          <span>{year || "35MM"}</span>
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      srcSet={srcSet}
      sizes={aspect === "backdrop" ? "(min-width: 960px) 680px, 100vw" : "(min-width: 768px) 220px, 46vw"}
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
