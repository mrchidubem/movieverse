import { useEffect, useMemo, useState } from "react";
import { REGIONS, type EditorialCollection, type MovieSummary } from "@movieverse/shared";
import { api, tmdbImg } from "../lib/api";
import { useSession } from "../context/SessionContext";
import { CatalogCollection } from "../components/FilmCard";

/* ============================================================================
 * 1. Curated Editorial Collections (/collections)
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

  return (
    <div className="space-y-10">
      <header className="max-w-2xl">
        <h1 className="h-display text-2xl sm:text-3xl">Curated Collections</h1>
        <p className="mt-1.5 mb-0 text-xs sm:text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
          Thematic film programs pairing contemporary West African cinema, speculative masterworks, and international festival winners.
        </p>
      </header>

      {loading ? (
        <div className="space-y-8">
          <div className="mv-card h-64 animate-pulse" />
          <div className="mv-card h-64 animate-pulse" />
        </div>
      ) : (
        <div className="space-y-14">
          {collections.map((col) => {
            const lead = col.movies.find((m) => m.backdropPath) || col.movies[0];
            const bg = lead ? tmdbImg(lead.backdropPath || lead.posterPath, "w1280") : null;
            return (
              <section
                key={col.slug}
                id={col.slug}
                aria-labelledby={`hd-${col.slug}`}
                className="space-y-6"
              >
                <div className="cinema-stage">
                  {bg && (
                    <img
                      src={bg}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 h-full w-full object-cover opacity-55"
                    />
                  )}
                  <div className="cinema-stage-scrim relative z-10 p-6 sm:p-8">
                    <div className="max-w-2xl space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="mv-backdrop-tag">{col.accentTag}</span>
                        <span className="mv-backdrop-tag">
                          Curated by {col.curator} · {col.movies.length} films
                        </span>
                      </div>
                      <h2 id={`hd-${col.slug}`} className="h-display text-2xl sm:text-3xl text-white">
                        {col.title}
                      </h2>
                      <p className="m-0 text-xs sm:text-sm text-slate-200 leading-relaxed">
                        {col.essay}
                      </p>
                    </div>
                  </div>
                </div>

                <CatalogCollection
                  items={col.movies.map((movie) => ({ movie }))}
                  mode={viewMode}
                />
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 2. Theatrical & Digital Release Calendar (/calendar)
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
      const ym = m.releaseDate ? m.releaseDate.slice(0, 7) : "Upcoming";
      const arr = map.get(ym) || [];
      arr.push(m);
      map.set(ym, arr);
    }
    return [...map.entries()];
  }, [releases]);

  const formatMonthLabel = (ym: string) => {
    if (!/^\d{4}-\d{2}$/.test(ym)) return ym;
    const [y, m] = ym.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="h-display text-2xl sm:text-3xl">Release Calendar</h1>
          <p className="mt-1 mb-0 text-xs sm:text-sm" style={{ color: "var(--muted)" }}>
            Upcoming and current theatrical windows by country.
          </p>
        </div>

        <div>
          <label htmlFor="mv-cal-region" className="sr-only-clip">
            Release country
          </label>
          <select
            id="mv-cal-region"
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            className="mv-select text-xs"
            style={{ width: 176 }}
          >
            {REGIONS.map((r) => (
              <option key={r.code} value={r.code}>
                {r.name} ({r.code})
              </option>
            ))}
          </select>
        </div>
      </header>

      {loading ? (
        <div className="mv-film-grid">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] rounded-xl bg-[var(--raised)] animate-pulse" />
          ))}
        </div>
      ) : grouped.length === 0 ? (
        <div className="mv-card p-12 text-center">
          <p className="m-0 text-sm font-medium">No scheduled releases listed for {region}.</p>
        </div>
      ) : (
        <div className="space-y-12">
          {grouped.map(([month, items]) => (
            <section key={month} aria-label={`Releases for ${month}`} className="space-y-4">
              <div
                className="flex items-baseline justify-between gap-3 pb-2.5"
                style={{ borderBottom: "1px solid var(--line)" }}
              >
                <h2 className="m-0 text-base sm:text-lg font-semibold">{formatMonthLabel(month)}</h2>
                <span className="text-xs font-mono-num" style={{ color: "var(--muted)" }}>
                  {items.length} {items.length === 1 ? "film" : "films"}
                </span>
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
