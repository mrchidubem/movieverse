import { Link } from "react-router-dom";
import { Bookmark, Heart, PanelRightOpen, Plus, Star } from "lucide-react";
import { GENRE_BY_ID, type MovieSummary } from "@movieverse/shared";
import { useSession } from "../context/SessionContext";
import { PosterArtwork } from "./PosterArtwork";

export interface EnrichedMovieItem {
  movie: MovieSummary;
  matchScore?: number;
  reasons?: string[];
}

export function FilmCard({
  movie,
  matchScore,
  reasons,
}: {
  movie: MovieSummary;
  matchScore?: number;
  reasons?: string[];
}) {
  const {
    watchlistSet,
    favoriteSet,
    diaryRatings,
    toggleWatchlist,
    toggleFavorite,
    setLogModalMovie,
    setInspectorMovieId,
    user,
    setAuthModal,
  } = useSession();

  const inWatchlist = watchlistSet.has(movie.id);
  const isFav = favoriteSet.has(movie.id);
  const myHalf = diaryRatings[movie.id];
  const year = movie.releaseYear || (movie.releaseDate ? movie.releaseDate.slice(0, 4) : "—");
  const primaryGenre = movie.genreIds?.[0] ? GENRE_BY_ID[movie.genreIds[0]] : null;

  return (
    <article className="mv-card flex flex-col overflow-hidden transition-transform duration-150 hover:-translate-y-0.5">
      <div className="relative">
        <Link to={`/movie/${movie.id}`} className="block overflow-hidden">
          <PosterArtwork
            path={movie.posterPath}
            title={movie.title}
            year={year}
            director={movie.director}
          />
        </Link>

        {matchScore !== undefined && (
          <span
            className="mv-mark mv-mark-up font-mono-num"
            style={{ position: "absolute", top: 8, left: 8, boxShadow: "0 2px 6px rgba(0,0,0,0.35)" }}
          >
            {matchScore}% match
          </span>
        )}

        {myHalf ? (
          <span
            className="mv-mark mv-mark-warn font-mono-num"
            style={{ position: "absolute", top: 8, right: 8, boxShadow: "0 2px 6px rgba(0,0,0,0.35)" }}
            title="Your logged diary rating"
          >
            {(myHalf / 2).toFixed(1)} ★
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col justify-between p-3">
        <div>
          <Link
            to={`/movie/${movie.id}`}
            className="block font-semibold leading-snug line-clamp-1 no-underline hover:underline"
            style={{ color: "var(--ink)", fontSize: "13.5px" }}
            title={movie.title}
          >
            {movie.title}
          </Link>

          <div
            className="mt-1 flex items-center gap-1.5 text-[11.5px] font-mono-num"
            style={{ color: "var(--muted)" }}
          >
            <span>{year}</span>
            {primaryGenre && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-sans truncate">{primaryGenre}</span>
              </>
            )}
            {movie.voteAverage > 0 && (
              <span className="ml-auto inline-flex items-center gap-1 font-semibold" style={{ color: "var(--ink)" }}>
                <Star size={11} fill="currentColor" style={{ color: "var(--warn)" }} aria-hidden="true" />
                {movie.voteAverage.toFixed(1)}
              </span>
            )}
          </div>

          {reasons && reasons.length > 0 && (
            <p
              className="mt-1.5 mb-0 text-[11px] leading-snug line-clamp-2"
              style={{ color: "var(--muted)" }}
            >
              {reasons[0]}
            </p>
          )}
        </div>

        {/* Precision Action Bar (Inspect · Log · Watchlist · Favorite) */}
        <div
          className="mt-2.5 pt-2 flex items-center justify-between gap-1"
          style={{ borderTop: "1px solid var(--line)" }}
        >
          <button
            type="button"
            onClick={() => setInspectorMovieId(movie.id)}
            className="mv-btn mv-btn-sm flex-1"
            style={{ height: 29, padding: "0 7px", fontSize: "11.5px" }}
            aria-label={`Inspect ${movie.title}`}
            title="Open split quick-inspector"
          >
            <PanelRightOpen size={12} aria-hidden="true" />
            <span>Inspect</span>
          </button>

          <button
            type="button"
            onClick={() => (user ? setLogModalMovie(movie) : setAuthModal("login"))}
            className="mv-iconbtn"
            style={{ width: 29, height: 29 }}
            aria-label={`Log ${movie.title} in Diary`}
            title="Log screening in Diary"
          >
            <Plus size={13} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => void toggleWatchlist(movie)}
            aria-pressed={inWatchlist}
            aria-label={inWatchlist ? `Remove ${movie.title} from Watchlist` : `Save ${movie.title} to Watchlist`}
            title={inWatchlist ? "In Watchlist" : "Save to Watchlist"}
            className="mv-iconbtn"
            style={{
              width: 29,
              height: 29,
              color: inWatchlist ? "var(--brand)" : "var(--muted)",
              borderColor: inWatchlist ? "var(--brand-line)" : "var(--line)",
              background: inWatchlist ? "var(--brand-soft)" : "var(--surface)",
            }}
          >
            <Bookmark size={13} fill={inWatchlist ? "currentColor" : "none"} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => void toggleFavorite(movie)}
            aria-pressed={isFav}
            aria-label={isFav ? `Remove ${movie.title} from Favorites` : `Add ${movie.title} to Favorites`}
            title={isFav ? "Favorited" : "Favorite"}
            className="mv-iconbtn"
            style={{
              width: 29,
              height: 29,
              color: isFav ? "var(--down)" : "var(--muted)",
              borderColor: isFav ? "var(--down-line)" : "var(--line)",
              background: isFav ? "var(--down-soft)" : "var(--surface)",
            }}
          >
            <Heart size={13} fill={isFav ? "currentColor" : "none"} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}

/**
 * Dual-Mode Enterprise Collection View (Poster Matrix <-> Telemetry Data Table).
 */
export function CatalogCollection({
  items,
  mode,
}: {
  items: EnrichedMovieItem[];
  mode: "grid" | "table";
}) {
  const {
    watchlistSet,
    diaryRatings,
    toggleWatchlist,
    setInspectorMovieId,
    setLogModalMovie,
    user,
    setAuthModal,
  } = useSession();

  if (mode === "grid") {
    return (
      <div className="mv-film-grid">
        {items.map((it) => (
          <FilmCard
            key={it.movie.id}
            movie={it.movie}
            matchScore={it.matchScore}
            reasons={it.reasons}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="mv-card overflow-hidden">
      <div className="mv-table-wrap">
        <table className="mv-table">
          <thead>
            <tr>
              <th style={{ width: 44 }}>#</th>
              <th>Film</th>
              <th>Year</th>
              <th>Genres</th>
              <th>Consensus</th>
              {items.some((x) => x.matchScore !== undefined) && <th>Taste Match</th>}
              <th>Status</th>
              <th style={{ textAlign: "right" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map(({ movie: m, matchScore, reasons }, idx) => {
              const myHalf = diaryRatings[m.id];
              const inWl = watchlistSet.has(m.id);
              const pct = Math.min(100, Math.max(8, Math.round(m.voteAverage * 10)));
              return (
                <tr key={m.id}>
                  <td className="font-mono-num text-xs" style={{ color: "var(--muted)" }}>
                    {String(idx + 1).padStart(2, "0")}
                  </td>
                  <td>
                    <div className="flex items-center gap-3 min-w-[200px]">
                      <Link
                        to={`/movie/${m.id}`}
                        className="w-8 shrink-0 overflow-hidden rounded"
                        style={{ border: "1px solid var(--line)" }}
                      >
                        <PosterArtwork path={m.posterPath} title={m.title} />
                      </Link>
                      <div className="min-w-0">
                        <Link
                          to={`/movie/${m.id}`}
                          className="font-semibold block truncate no-underline hover:underline"
                          style={{ color: "var(--ink)" }}
                        >
                          {m.title}
                        </Link>
                        {reasons?.[0] ? (
                          <span className="text-[11.5px] block truncate max-w-[290px]" style={{ color: "var(--muted)" }}>
                            {reasons[0]}
                          </span>
                        ) : m.director ? (
                          <span className="text-[11.5px] block truncate" style={{ color: "var(--muted)" }}>
                            Dir. {m.director}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </td>
                  <td className="font-mono-num text-xs" style={{ color: "var(--ink-2)" }}>
                    {m.releaseYear || m.releaseDate?.slice(0, 4) || "—"}
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      {m.genreIds.slice(0, 2).map((gid) =>
                        GENRE_BY_ID[gid] ? (
                          <span key={gid} className="mv-mark">
                            {GENRE_BY_ID[gid]}
                          </span>
                        ) : null
                      )}
                    </div>
                  </td>
                  <td>
                    <div className="flex items-center gap-2 min-w-[110px]">
                      <div
                        className="h-1.5 w-14 rounded-full overflow-hidden"
                        style={{ background: "var(--raised)" }}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, background: "var(--brand)" }}
                        />
                      </div>
                      <span className="font-mono-num text-xs font-semibold">
                        {m.voteAverage > 0 ? m.voteAverage.toFixed(1) : "—"}
                      </span>
                    </div>
                  </td>
                  {items.some((x) => x.matchScore !== undefined) && (
                    <td>
                      {matchScore !== undefined ? (
                        <span className="mv-mark mv-mark-up font-mono-num">{matchScore}%</span>
                      ) : (
                        <span className="text-xs" style={{ color: "var(--muted)" }}>
                          —
                        </span>
                      )}
                    </td>
                  )}
                  <td>
                    {myHalf ? (
                      <span className="mv-mark mv-mark-warn font-mono-num">
                        Logged {(myHalf / 2).toFixed(1)}★
                      </span>
                    ) : inWl ? (
                      <span className="mv-mark mv-mark-brand">Watchlist</span>
                    ) : (
                      <span className="text-xs" style={{ color: "var(--muted)" }}>
                        Unwatched
                      </span>
                    )}
                  </td>
                  <td>
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setInspectorMovieId(m.id)}
                        className="mv-btn mv-btn-sm"
                        aria-label={`Inspect ${m.title}`}
                      >
                        Inspect
                      </button>
                      <button
                        type="button"
                        onClick={() => (user ? setLogModalMovie(m) : setAuthModal("login"))}
                        className="mv-iconbtn"
                        style={{ width: 30, height: 30 }}
                        aria-label={`Log ${m.title}`}
                      >
                        <Plus size={13} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleWatchlist(m)}
                        aria-pressed={inWl}
                        aria-label={inWl ? `Remove ${m.title} from Watchlist` : `Save ${m.title} to Watchlist`}
                        className="mv-iconbtn"
                        style={{
                          width: 30,
                          height: 30,
                          color: inWl ? "var(--brand)" : "var(--muted)",
                        }}
                      >
                        <Bookmark size={13} fill={inWl ? "currentColor" : "none"} aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
