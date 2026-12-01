import { useEffect, useMemo, useState } from "react";
import { Calendar as CalendarIcon, Layers } from "lucide-react";
import { REGIONS, type EditorialCollection, type MovieSummary } from "@movieverse/shared";
import { api } from "../lib/api";
import { useSession } from "../context/SessionContext";
import { CatalogCollection } from "../components/FilmCard";

/* ============================================================================
 * 1. Curated Repertory Archives (/collections)
 * ============================================================================ */
export function CollectionsPage() {
  const { viewMode } = useSession();
  const [collections, setCollections] = useState<EditorialCollection[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    api
      .collections()
      .then((res) => {
        if (alive) setCollections(res.collections);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const totalTitles = collections.reduce((acc, c) => acc + c.movies.length, 0);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl">
          <div className="eyebrow-label">Intelligence · Curated Repertory</div>
          <h1 className="h-display mt-1 text-2xl sm:text-3xl">Repertory Program Archives</h1>
          <p className="mt-1 mb-0 text-xs sm:text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
            Structured thematic programs pairing contemporary West African cinema, high-concept speculative landmarks, and international Palme d&apos;Or winners.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="mv-mark mv-mark-brand font-mono-num">
            <Layers size={12} aria-hidden="true" />
            {collections.length} Programs · {totalTitles} Films
          </span>
        </div>
      </header>

      {loading ? (
        <div className="space-y-5">
          <div className="mv-card h-64 animate-pulse" />
          <div className="mv-card h-64 animate-pulse" />
        </div>
      ) : (
        <div className="space-y-8">
          {collections.map((col, idx) => (
            <section
              key={col.slug}
              id={col.slug}
              aria-labelledby={`hd-${col.slug}`}
              className="mv-card p-5 sm:p-6 space-y-5"
            >
              <div
                className="flex flex-wrap items-start justify-between gap-4 pb-4"
                style={{ borderBottom: "1px solid var(--line)" }}
              >
                <div className="max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="mv-mark mv-mark-brand font-mono-num">
                      PRG-{String(idx + 1).padStart(2, "0")} · {col.accentTag}
                    </span>
                    <span className="text-xs font-mono-num" style={{ color: "var(--muted)" }}>
                      Curator: {col.curator}
                    </span>
                  </div>
                  <h2 id={`hd-${col.slug}`} className="mt-2.5 text-xl sm:text-2xl font-bold">
                    {col.title}
                  </h2>
                  <p className="mt-1 mb-1.5 text-xs sm:text-sm font-semibold" style={{ color: "var(--ink-2)" }}>
                    {col.subtitle}
                  </p>
                  <p className="m-0 text-xs sm:text-[13px] leading-relaxed" style={{ color: "var(--muted)" }}>
                    {col.essay}
                  </p>
                </div>

                <span className="mv-mark font-mono-num">{col.movies.length} titles</span>
              </div>

              <CatalogCollection
                items={col.movies.map((movie) => ({ movie }))}
                mode={viewMode}
              />
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 2. Regional Theatrical & Digital Release Calendar (/calendar)
 * ============================================================================ */
export function CalendarPage() {
  const { region, setRegion, viewMode } = useSession();
  const [releases, setReleases] = useState<MovieSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .calendar(region)
      .then((res) => {
        if (alive) setReleases(res.releases);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [region]);

  const grouped = useMemo(() => {
    const map = new Map<string, MovieSummary[]>();
    for (const m of releases) {
      const ym = m.releaseDate ? m.releaseDate.slice(0, 7) : "Scheduled";
      const arr = map.get(ym) || [];
      arr.push(m);
      map.set(ym, arr);
    }
    return [...map.entries()];
  }, [releases]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow-label">Discovery · Theatrical &amp; Digital Windows</div>
          <h1 className="h-display mt-1 text-2xl sm:text-3xl">Regional Release Calendar</h1>
          <p className="mt-1 mb-0 text-xs sm:text-sm max-w-2xl" style={{ color: "var(--muted)" }}>
            Monitor upcoming and active theatrical windows across global territories, inspect availability, and queue titles directly to your Watchlist.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <label htmlFor="mv-cal-region" className="eyebrow-label">
            Territory
          </label>
          <select
            id="mv-cal-region"
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            className="mv-select font-mono-num"
            style={{ width: 196 }}
          >
            {REGIONS.map((r) => (
              <option key={r.code} value={r.code}>
                {r.code} · {r.name}
              </option>
            ))}
          </select>
        </div>
      </header>

      {loading ? (
        <div className="mv-film-grid">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="mv-card aspect-[2/3] animate-pulse" />
          ))}
        </div>
      ) : grouped.length === 0 ? (
        <div className="mv-card p-12 text-center">
          <p className="m-0 text-sm font-semibold">No scheduled releases returned for {region}.</p>
        </div>
      ) : (
        <div className="space-y-8">
          {grouped.map(([month, items]) => (
            <section key={month} aria-label={`Releases for ${month}`} className="space-y-3.5">
              <div
                className="flex items-center justify-between gap-3 pb-2.5"
                style={{ borderBottom: "1px solid var(--line)" }}
              >
                <div className="flex items-center gap-2">
                  <CalendarIcon size={15} style={{ color: "var(--brand)" }} aria-hidden="true" />
                  <h2 className="m-0 font-mono-num text-base font-bold">{month}</h2>
                </div>
                <span className="mv-mark font-mono-num">{items.length} scheduled</span>
              </div>

              <CatalogCollection
                items={items.map((movie) => ({ movie }))}
                mode={viewMode}
              />
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
