import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Grid, List as ListIcon, RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { GENRES, GENRE_BY_ID, type DiscoverQuery, type MovieSummary } from "@movieverse/shared";
import { api } from "../lib/api";
import { useSession } from "../context/SessionContext";
import { CatalogCollection } from "../components/FilmCard";

const DECADES = [2020, 2010, 2000, 1990, 1980, 1970] as const;

const SORT_LABELS: Record<NonNullable<DiscoverQuery["sort"]>, string> = {
  "popularity.desc": "Popularity Index",
  "vote_average.desc": "Critical Consensus",
  "primary_release_date.desc": "Latest Theatrical",
  "revenue.desc": "Global Box Office",
};

export function ExplorePage() {
  const { viewMode, setViewMode } = useSession();
  const [searchParams, setSearchParams] = useSearchParams();
  const qParam = searchParams.get("q") || "";
  const genreParam = searchParams.get("genre") ? Number(searchParams.get("genre")) : undefined;
  const decadeParam = searchParams.get("decade") ? Number(searchParams.get("decade")) : undefined;
  const minRatingParam = searchParams.get("minRating")
    ? Number(searchParams.get("minRating"))
    : undefined;
  const sortParam =
    (searchParams.get("sort") as DiscoverQuery["sort"] | null) || "popularity.desc";
  const pageParam = Math.max(1, Number(searchParams.get("page") || 1));

  const [draftQ, setDraftQ] = useState(qParam);
  const [results, setResults] = useState<MovieSummary[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalResults, setTotalResults] = useState(0);
  const [source, setSource] = useState("edge");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setDraftQ(qParam);
  }, [qParam]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .discover({
        q: qParam || undefined,
        genre: genreParam,
        decade: decadeParam,
        minRating: minRatingParam,
        sort: sortParam,
        page: pageParam,
      })
      .then((res) => {
        if (!alive) return;
        setResults(res.results);
        setTotalPages(res.totalPages);
        setTotalResults(res.totalResults);
        setSource(res.source);
      })
      .catch(() => {
        if (alive) setResults([]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [qParam, genreParam, decadeParam, minRatingParam, sortParam, pageParam]);

  const updateParam = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(patch)) {
      if (!v) next.delete(k);
      else next.set(k, v);
    }
    if (!("page" in patch)) next.delete("page");
    setSearchParams(next);
  };

  const onSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    updateParam({ q: draftQ.trim() || undefined });
  };

  const resetAll = () => {
    setDraftQ("");
    setSearchParams(new URLSearchParams());
  };

  const hasFilters = Boolean(
    qParam || genreParam || decadeParam || minRatingParam || sortParam !== "popularity.desc"
  );

  return (
    <div className="space-y-6">
      {/* Studio Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow-label">Catalog Studio · Multi-Facet Index</div>
          <h1 className="h-display mt-1 text-2xl sm:text-3xl">Global Cinema Catalog</h1>
          <p className="mt-1 mb-0 text-xs sm:text-sm max-w-2xl" style={{ color: "var(--muted)" }}>
            Query across title, genre vector, release decade, and critical consensus floor — switchable between Poster Matrix and Telemetry Table.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="mv-seg" role="group" aria-label="Catalog studio view mode">
            <button
              type="button"
              aria-pressed={viewMode === "grid"}
              onClick={() => setViewMode("grid")}
            >
              <Grid size={13} aria-hidden="true" />
              <span>Matrix</span>
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "table"}
              onClick={() => setViewMode("table")}
            >
              <ListIcon size={13} aria-hidden="true" />
              <span>Table</span>
            </button>
          </div>
        </div>
      </header>

      {/* 4-Metric Telemetry Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="mv-card p-3.5">
          <div className="eyebrow-label">Matched Titles</div>
          <div className="mt-1 font-mono-num text-xl font-bold">
            {loading ? "…" : totalResults.toLocaleString()}
          </div>
          <div className="mt-0.5 text-[11px]" style={{ color: "var(--muted)" }}>
            Source: {source === "tmdb" ? "TMDB Edge Proxy" : "Archival Seed Index"}
          </div>
        </div>

        <div className="mv-card p-3.5">
          <div className="eyebrow-label">Active Facet</div>
          <div className="mt-1 text-base font-bold truncate">
            {genreParam ? GENRE_BY_ID[genreParam] || "Genre" : "All Genres"}
            {decadeParam ? ` · ${decadeParam}s` : ""}
          </div>
          <div className="mt-0.5 text-[11px]" style={{ color: "var(--muted)" }}>
            {minRatingParam ? `Consensus ≥ ${minRatingParam.toFixed(1)}` : "All consensus tiers"}
          </div>
        </div>

        <div className="mv-card p-3.5">
          <div className="eyebrow-label">Sort Vector</div>
          <div className="mt-1 text-base font-bold truncate">{SORT_LABELS[sortParam]}</div>
          <div className="mt-0.5 text-[11px]" style={{ color: "var(--muted)" }}>
            Deterministic ranking order
          </div>
        </div>

        <div className="mv-card p-3.5">
          <div className="eyebrow-label">Pagination Window</div>
          <div className="mt-1 font-mono-num text-xl font-bold">
            {pageParam} <span className="text-xs font-normal" style={{ color: "var(--muted)" }}>/ {totalPages}</span>
          </div>
          <div className="mt-0.5 text-[11px]" style={{ color: "var(--muted)" }}>
            {results.length} titles in viewport
          </div>
        </div>
      </div>

      {/* Multi-Facet Filter Control Sheet */}
      <section aria-label="Catalog filters" className="mv-card p-4 sm:p-5 space-y-4">
        <form onSubmit={onSearchSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <label htmlFor="mv-exp-q" className="sr-only-clip">
              Search by film title
            </label>
            <input
              id="mv-exp-q"
              value={draftQ}
              onChange={(e) => setDraftQ(e.target.value)}
              placeholder="Search by film title, keyword, or director…"
              className="mv-input mv-input-search"
            />
            <Search
              size={15}
              style={{ position: "absolute", left: 12, top: 11.5, color: "var(--muted)" }}
              aria-hidden="true"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="mv-exp-decade" className="sr-only-clip">
              Release decade
            </label>
            <select
              id="mv-exp-decade"
              value={decadeParam ?? ""}
              onChange={(e) => updateParam({ decade: e.target.value || undefined })}
              className="mv-select font-mono-num"
            >
              <option value="">All decades</option>
              {DECADES.map((d) => (
                <option key={d} value={d}>
                  {d}s ({d}–{d + 9})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="mv-exp-rating" className="sr-only-clip">
              Minimum rating
            </label>
            <select
              id="mv-exp-rating"
              value={minRatingParam ?? ""}
              onChange={(e) => updateParam({ minRating: e.target.value || undefined })}
              className="mv-select font-mono-num"
            >
              <option value="">Any consensus</option>
              <option value="7">7.0+ Acclaimed</option>
              <option value="7.5">7.5+ Essential</option>
              <option value="8">8.0+ Canon</option>
            </select>
          </div>

          <div className="md:col-span-3 flex gap-2">
            <label htmlFor="mv-exp-sort" className="sr-only-clip">
              Sort order
            </label>
            <select
              id="mv-exp-sort"
              value={sortParam}
              onChange={(e) => updateParam({ sort: e.target.value })}
              className="mv-select flex-1"
            >
              <option value="popularity.desc">Most popular</option>
              <option value="vote_average.desc">Highest rated</option>
              <option value="primary_release_date.desc">Newest releases</option>
              <option value="revenue.desc">Highest box office</option>
            </select>
            <button type="submit" className="mv-btn mv-btn-primary">
              Apply
            </button>
          </div>
        </form>

        {/* Genre Facet Pills */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by genre">
          <span
            className="mr-1 inline-flex items-center gap-1 text-[11px] font-mono-num uppercase"
            style={{ color: "var(--muted)" }}
          >
            <SlidersHorizontal size={12} aria-hidden="true" />
            <span>Genre:</span>
          </span>
          <button
            type="button"
            aria-pressed={!genreParam}
            onClick={() => updateParam({ genre: undefined })}
            className="mv-btn mv-btn-sm"
            style={{
              background: !genreParam ? "var(--brand)" : "var(--surface)",
              color: !genreParam ? "var(--on-brand)" : "var(--ink-2)",
              borderColor: !genreParam ? "var(--brand)" : "var(--line)",
            }}
          >
            All genres
          </button>
          {GENRES.map((g) => {
            const active = genreParam === g.id;
            return (
              <button
                key={g.id}
                type="button"
                aria-pressed={active}
                onClick={() => updateParam({ genre: active ? undefined : String(g.id) })}
                className="mv-btn mv-btn-sm"
                style={{
                  background: active ? "var(--brand-soft)" : "var(--surface)",
                  color: active ? "var(--brand-ink)" : "var(--ink-2)",
                  borderColor: active ? "var(--brand-line)" : "var(--line)",
                }}
              >
                {g.name}
              </button>
            );
          })}

          {hasFilters && (
            <button type="button" onClick={resetAll} className="mv-btn mv-btn-sm ml-auto">
              <RotateCcw size={12} aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </section>

      {/* Results Surface */}
      {loading ? (
        <div className="mv-film-grid">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="mv-card aspect-[2/3] animate-pulse" />
          ))}
        </div>
      ) : results.length === 0 ? (
        <div className="mv-card py-14 px-4 text-center">
          <h2 className="text-lg font-bold">No titles match these exact facets</h2>
          <p className="mt-1 mb-4 text-xs" style={{ color: "var(--muted)" }}>
            Widen the decade window or consensus threshold, or reset the active search query.
          </p>
          <button type="button" onClick={resetAll} className="mv-btn mv-btn-primary">
            Reset all filters
          </button>
        </div>
      ) : (
        <>
          <CatalogCollection
            items={results.map((movie) => ({ movie }))}
            mode={viewMode}
          />

          {totalPages > 1 && (
            <nav aria-label="Pagination" className="pt-2 flex items-center justify-center gap-2">
              <button
                type="button"
                disabled={pageParam <= 1}
                onClick={() => updateParam({ page: String(pageParam - 1) })}
                className="mv-btn"
              >
                Previous
              </button>
              <span className="px-3 text-xs font-mono-num" style={{ color: "var(--muted)" }}>
                Page {pageParam} of {totalPages}
              </span>
              <button
                type="button"
                disabled={pageParam >= totalPages}
                onClick={() => updateParam({ page: String(pageParam + 1) })}
                className="mv-btn"
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
