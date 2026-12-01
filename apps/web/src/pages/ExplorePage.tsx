import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { RotateCcw, Search } from "lucide-react";
import { GENRES, type DiscoverQuery, type MovieSummary } from "@movieverse/shared";
import { api } from "../lib/api";
import { FilmCard } from "../components/FilmCard";

const DECADES = [2020, 2010, 2000, 1990, 1980, 1970] as const;

export function ExplorePage() {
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

  return (
    <div className="mv-container pt-6">
      <header className="mb-6">
        <div className="text-xs font-mono-num uppercase tracking-wider" style={{ color: "var(--muted)" }}>
          Multi-Facet Index
        </div>
        <h1 className="mt-1 mb-1 font-serif-editorial text-4xl font-normal">
          Explore the cinema catalog
        </h1>
        <p className="m-0 text-sm" style={{ color: "var(--muted)" }}>
          Filter across title, genre, release decade, critical rating floor, and popularity — proxied through MovieVerse's edge cache.
        </p>
      </header>

      {/* Filter Studio Card */}
      <section aria-label="Catalog filters" className="mv-card mb-6 p-4 sm:p-5 space-y-4">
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
              className="mv-input pl-9"
            />
            <Search
              size={15}
              style={{ position: "absolute", left: 12, top: 12.5, color: "var(--muted)" }}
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
              className="mv-select"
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
              className="mv-select"
            >
              <option value="">Any rating</option>
              <option value="7">7.0+ Acclaimed</option>
              <option value="7.5">7.5+ Essential</option>
              <option value="8">8.0+ Masterworks</option>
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
              Search
            </button>
          </div>
        </form>

        {/* Genre Pills */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by genre">
          <button
            type="button"
            aria-pressed={!genreParam}
            onClick={() => updateParam({ genre: undefined })}
            className="mv-btn mv-btn-sm"
            style={{
              background: !genreParam ? "var(--accent)" : "var(--surface)",
              color: !genreParam ? "var(--on-accent)" : "var(--ink-2)",
              borderColor: !genreParam ? "var(--accent)" : "var(--line)",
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
                  background: active ? "var(--accent-soft)" : "var(--surface)",
                  color: active ? "var(--accent-ink)" : "var(--ink-2)",
                  borderColor: active ? "var(--accent)" : "var(--line)",
                }}
              >
                {g.name}
              </button>
            );
          })}

          {(qParam || genreParam || decadeParam || minRatingParam || sortParam !== "popularity.desc") && (
            <button type="button" onClick={resetAll} className="mv-btn mv-btn-sm ml-auto">
              <RotateCcw size={12} aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </section>

      {/* Results Header */}
      <div className="mb-4 flex items-center justify-between text-xs font-mono-num" style={{ color: "var(--muted)" }}>
        <span>
          {loading ? "Loading catalog…" : `${totalResults.toLocaleString()} films matched · Page ${pageParam} of ${totalPages}`}
        </span>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="mv-film-grid">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="mv-card aspect-[2/3] animate-pulse" />
          ))}
        </div>
      ) : results.length === 0 ? (
        <div className="mv-card py-16 px-4 text-center">
          <p className="m-0 font-serif-editorial text-2xl">No films match these exact filters.</p>
          <p className="mt-1 mb-4 text-xs" style={{ color: "var(--muted)" }}>
            Try widening your decade or rating threshold, or clearing the search query.
          </p>
          <button type="button" onClick={resetAll} className="mv-btn mv-btn-primary">
            Reset all filters
          </button>
        </div>
      ) : (
        <>
          <div className="mv-film-grid">
            {results.map((m) => (
              <FilmCard key={m.id} movie={m} />
            ))}
          </div>

          {totalPages > 1 && (
            <nav
              aria-label="Pagination"
              className="mt-8 flex items-center justify-center gap-2"
            >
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
