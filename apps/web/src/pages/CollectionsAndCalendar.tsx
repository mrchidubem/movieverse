import { useEffect, useMemo, useState } from "react";
import { REGIONS, type EditorialCollection, type MovieSummary } from "@movieverse/shared";
import { api } from "../lib/api";
import { useSession } from "../context/SessionContext";
import { FilmCard } from "../components/FilmCard";

/* ============================================================================
 * 1. Editorial Curated Collections (/collections)
 * ============================================================================ */
export function CollectionsPage() {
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

  return (
    <div className="mv-container pt-6">
      <header className="mb-8 max-w-3xl">
        <div className="text-xs font-mono-num uppercase tracking-wider" style={{ color: "var(--accent)" }}>
          MovieVerse Repertory
        </div>
        <h1 className="mt-1 mb-2 font-serif-editorial text-4xl sm:text-5xl font-normal">
          Editorial curated collections
        </h1>
        <p className="m-0 text-sm sm:text-[15px] leading-relaxed" style={{ color: "var(--ink-2)" }}>
          Thematic repertory programs pairing contemporary West African cinema, speculative masterworks, and international Palme d'Or winners.
        </p>
      </header>

      {loading ? (
        <div className="space-y-6">
          <div className="mv-card h-64 animate-pulse" />
          <div className="mv-card h-64 animate-pulse" />
        </div>
      ) : (
        <div className="space-y-12">
          {collections.map((col) => (
            <section
              key={col.slug}
              id={col.slug}
              aria-labelledby={`hd-${col.slug}`}
              className="mv-card p-5 sm:p-7"
            >
              <div className="mb-5 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mv-chip mv-chip-accent font-mono-num">{col.accentTag}</span>
                  <span className="text-xs" style={{ color: "var(--muted)" }}>
                    Curated by {col.curator}
                  </span>
                </div>
                <h2
                  id={`hd-${col.slug}`}
                  className="mt-3 mb-1 font-serif-editorial text-3xl font-normal"
                >
                  {col.title}
                </h2>
                <p className="m-0 mb-2 text-sm font-medium" style={{ color: "var(--ink-2)" }}>
                  {col.subtitle}
                </p>
                <p className="m-0 text-xs sm:text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
                  {col.essay}
                </p>
              </div>

              <div className="mv-film-grid">
                {col.movies.map((m) => (
                  <FilmCard key={m.id} movie={m} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 2. Regional Theatrical & Streaming Release Calendar (/calendar)
 * ============================================================================ */
export function CalendarPage() {
  const { region, setRegion } = useSession();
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
      const ym = m.releaseDate ? m.releaseDate.slice(0, 7) : "Upcoming";
      const arr = map.get(ym) || [];
      arr.push(m);
      map.set(ym, arr);
    }
    return [...map.entries()];
  }, [releases]);

  return (
    <div className="mv-container pt-6">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-mono-num uppercase tracking-wider" style={{ color: "var(--muted)" }}>
            Theatrical &amp; Digital Schedule
          </div>
          <h1 className="mt-1 mb-1 font-serif-editorial text-4xl font-normal">
            Release calendar
          </h1>
          <p className="m-0 text-sm" style={{ color: "var(--muted)" }}>
            Track upcoming and recent theatrical windows by region, and bookmark titles directly to your Watchlist.
          </p>
        </div>

        <div>
          <label htmlFor="mv-cal-region" className="mb-1 block text-xs font-mono-num" style={{ color: "var(--muted)" }}>
            Release territory
          </label>
          <select
            id="mv-cal-region"
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            className="mv-select font-mono-num"
            style={{ width: 200 }}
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
      ) : (
        <div className="space-y-10">
          {grouped.map(([month, items]) => (
            <section key={month} aria-label={`Releases for ${month}`}>
              <div
                className="mb-4 flex items-center gap-3 pb-2"
                style={{ borderBottom: "1px solid var(--line)" }}
              >
                <h2 className="m-0 font-mono-num text-base font-semibold">{month}</h2>
                <span className="mv-chip font-mono-num">{items.length} titles</span>
              </div>
              <div className="mv-film-grid">
                {items.map((m) => (
                  <FilmCard key={m.id} movie={m} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
