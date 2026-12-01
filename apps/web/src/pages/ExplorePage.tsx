import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Grid, List as ListIcon, RotateCcw, Search } from "lucide-react";
import { GENRES, type DiscoverQuery, type MovieSummary } from "@movieverse/shared";
import { api } from "../lib/api";
import { useSession } from "../context/SessionContext";
import { CatalogCollection } from "../components/FilmCard";

const DECADES = [2020, 2010, 2000, 1990, 1980, 1970] as const;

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
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="h-display text-2xl sm:text-3xl">Browse Films</h1>
          <p className="mt-1 mb-0 text-xs sm:text-sm" style={{ color: "var(--muted)" }}>
            Explore cinema by title, genre, decade, and audience rating.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-mono-num" style={{ color: "var(--muted)" }}>
            {loading ? "Loading…" : `${totalResults.toLocaleString()} films`}
          </span>
          <div className="mv-seg" role="group" aria-label="View layout">
            <button
              type="button"
              aria-pressed={viewMode === "grid"}
              onClick={() => setViewMode("grid")}
            >
              <Grid size={13} aria-hidden="true" />
              <span>Posters</span>
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "table"}
              onClick={() => setViewMode("table")}
            >
              <ListIcon size={13} aria-hidden="true" />
              <span>List</span>
            </button>
          </div>
        </div>
      </header>

      {/* Single Clean Inline Filter Bar */}
      <section aria-label="Catalog filters" className="mv-card p-3.5 sm:p-4">
        <form onSubmit={onSearchSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
          <div className="sm:col-span-2 lg:col-span-4 relative">
            <label htmlFor="mv-exp-q" className="sr-only-clip">
              Search by film title
            </label>
            <input
              id="mv-exp-q"
              value={draftQ}
              onChange={(e) => setDraftQ(e.target.value)}
              placeholder="Search title or director…"
              className="mv-input mv-input-search"
            />
            <Search
              size={15}
              style={{ position: "absolute", left: 12, top: 11.5, color: "var(--muted)" }}
              aria-hidden="true"
            />
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="mv-exp-genre" className="sr-only-clip">
              Genre
            </label>
            <select
              id="mv-exp-genre"
              value={genreParam ?? ""}
              onChange={(e) => updateParam({ genre: e.target.value || undefined })}
              className="mv-select"
            >
              <option value="">All genres</option>
              {GENRES.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="mv-exp-decade" className="sr-only-clip">
              Release decade
            </label>
            <select
              id="mv-exp-decade"
              value={decadeParam ?? ""}
              onChange={(e) => updateParam({ decade: e.target.value || undefined })}
              className="mv-select"
            >
              <option value="">All decades</option>
              {DECADES.map((d) => (
                <option key={d} value={d}>
                  {d}s
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="mv-exp-rating" className="sr-only-clip">
              Minimum rating
            </label>
            <select
              id="mv-exp-rating"
              value={minRatingParam ?? ""}
              onChange={(e) => updateParam({ minRating: e.target.value || undefined })}
              className="mv-select"
            >
              <option value="">Any rating</option>
              <option value="7">7.0+ Acclaimed</option>
              <option value="7.5">7.5+ Essential</option>
              <option value="8">8.0+ Masterworks</option>
            </select>
          </div>

          <div className="sm:col-span-2 lg:col-span-2 flex gap-2">
            <label htmlFor="mv-exp-sort" className="sr-only-clip">
              Sort order
            </label>
            <select
              id="mv-exp-sort"
              value={sortParam}
              onChange={(e) => updateParam({ sort: e.target.value })}
              className="mv-select flex-1"
            >
              <option value="popularity.desc">Popular</option>
              <option value="vote_average.desc">Top rated</option>
              <option value="primary_release_date.desc">Newest</option>
              <option value="revenue.desc">Box office</option>
            </select>
            {hasFilters && (
              <button
                type="button"
                onClick={resetAll}
                className="mv-iconbtn"
                style={{ width: 38, height: 38 }}
                aria-label="Reset filters"
                title="Reset filters"
              >
                <RotateCcw size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Results Surface */}
      {loading ? (
        <div className="mv-film-grid">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] rounded-xl bg-[var(--raised)] animate-pulse" />
          ))}
        </div>
      ) : results.length === 0 ? (
        <div className="mv-card py-14 px-4 text-center">
          <h2 className="text-lg font-semibold">No films match these filters</h2>
          <p className="mt-1 mb-4 text-xs" style={{ color: "var(--muted)" }}>
            Try widening the decade or minimum rating, or clearing the search query.
          </p>
          <button type="button" onClick={resetAll} className="mv-btn mv-btn-primary">
            Reset filters
          </button>
        </div>
      ) : (
        <>
          <CatalogCollection
            items={results.map((movie) => ({ movie }))}
            mode={viewMode}
          />

          {totalPages > 1 && (
            <nav aria-label="Pagination" className="pt-4 flex items-center justify-center gap-2">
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
