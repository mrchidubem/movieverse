import { Link } from "react-router-dom";
import { Bell, Bookmark, Eye, Plus, Star } from "lucide-react";
import { GENRE_BY_ID, type MovieSummary } from "@movieverse/shared";
import { useSession } from "../context/SessionContext";
import { PosterArtwork } from "./PosterArtwork";

export interface EnrichedMovieItem {
  movie: MovieSummary;
  matchScore?: number;
  reasons?: string[];
  releaseBadge?: string;
}

/**
 * Poster-Pure Cinema Card.
 * Unobstructed 2:3 theatrical artwork — zero colored stickers covering posters.
 * Match %, personal rating, and release dates sit cleanly in the typographic caption.
 */
export function FilmCard({
  movie,
  matchScore,
  reasons,
  releaseBadge,
}: {
  movie: MovieSummary;
  matchScore?: number;
  reasons?: string[];
  releaseBadge?: string;
}) {
  const {
    watchlistSet,
    alertSet,
    diaryRatings,
    toggleWatchlist,
    toggleFilmAlert,
    setLogModalMovie,
    setInspectorMovieId,
    user,
    setAuthModal,
  } = useSession();

  const inWatchlist = watchlistSet.has(movie.id);
  const hasAlert = alertSet.has(movie.id);
  const myHalf = diaryRatings[movie.id];
  const todayIso = new Date().toISOString().slice(0, 10);
  const isUpcoming = Boolean(movie.releaseDate && movie.releaseDate > todayIso);
  const year = movie.releaseYear || (movie.releaseDate ? movie.releaseDate.slice(0, 4) : "—");
  const primaryGenre = movie.genreIds?.[0] ? GENRE_BY_ID[movie.genreIds[0]] : null;

  return (
    <article className="mv-poster-card flex flex-col min-w-0">
      <div className="mv-poster-frame">
        <Link to={`/movie/${movie.id}`} className="block">
          <PosterArtwork
            path={movie.posterPath}
            title={movie.title}
            year={year}
            director={movie.director}
          />
        </Link>

        {/* Subtle Smoked-Glass Quick Actions on Hover / Focus */}
        <div className="mv-poster-actions">
          {isUpcoming && (
            <button
              type="button"
              onClick={() => void toggleFilmAlert(movie)}
              aria-pressed={hasAlert}
              aria-label={
                hasAlert
                  ? `Remove release alert for ${movie.title}`
                  : `Notify me when ${movie.title} releases`
              }
              title={hasAlert ? "Release alert active" : "Notify me when available"}
              className="mv-glass-pill"
              style={
                hasAlert
                  ? { background: "#F3F4F6", color: "#0B0D11", borderColor: "#FFFFFF" }
                  : undefined
              }
            >
              <Bell size={13} fill={hasAlert ? "currentColor" : "none"} aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={() => void toggleWatchlist(movie)}
            aria-pressed={inWatchlist}
            aria-label={
              inWatchlist
                ? `Remove ${movie.title} from Watchlist`
                : `Save ${movie.title} to Watchlist`
            }
            title={inWatchlist ? "In Watchlist" : "Save to Watchlist"}
            className="mv-glass-pill"
            style={
              inWatchlist
                ? { background: "#F3F4F6", color: "#0B0D11", borderColor: "#FFFFFF" }
                : undefined
            }
          >
            <Bookmark size={13} fill={inWatchlist ? "currentColor" : "none"} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => (user ? setLogModalMovie(movie) : setAuthModal("login"))}
            aria-label={`Log ${movie.title}`}
            title="Log or rate film"
            className="mv-glass-pill"
          >
            <Plus size={14} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setInspectorMovieId(movie.id)}
            aria-label={`Preview ${movie.title}`}
            title="Quick preview & how to watch"
            className="mv-glass-pill"
          >
            <Eye size={13} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Clean Typographic Caption Beneath Poster */}
      <div className="pt-2.5 px-0.5 min-w-0">
        <Link
          to={`/movie/${movie.id}`}
          className="block font-medium leading-snug line-clamp-1 no-underline hover:underline"
          style={{ color: "var(--ink)", fontSize: "13.75px" }}
          title={movie.title}
        >
          {movie.title}
        </Link>

        <div
          className="mt-0.5 flex items-center gap-1.5 text-xs font-mono-num"
          style={{ color: "var(--muted)" }}
        >
          <span>{releaseBadge || year}</span>
          {!releaseBadge && primaryGenre && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-sans truncate">{primaryGenre}</span>
            </>
          )}
          {myHalf ? (
            <span className="ml-auto font-semibold" style={{ color: "var(--warn)" }}>
              You {(myHalf / 2).toFixed(1)}★
            </span>
          ) : movie.voteAverage > 0 ? (
            <span className="ml-auto inline-flex items-center gap-0.5">
              <Star size={10.5} fill="currentColor" style={{ color: "var(--warn)" }} aria-hidden="true" />
              {movie.voteAverage.toFixed(1)}
            </span>
          ) : null}
        </div>

        {matchScore !== undefined ? (
          <div className="mt-0.5 flex items-center gap-1.5 text-[11.5px] min-w-0">
            <span className="font-mono-num font-semibold shrink-0" style={{ color: "var(--up)" }}>
              {matchScore}% match
            </span>
            {reasons?.[0] && (
              <span className="truncate" style={{ color: "var(--muted)" }}>
                · {reasons[0]}
              </span>
            )}
          </div>
        ) : reasons?.[0] ? (
          <p className="mt-0.5 mb-0 text-[11.5px] truncate" style={{ color: "var(--muted)" }}>
            {reasons[0]}
          </p>
        ) : null}
      </div>
    </article>
  );
}

/**
 * Native Touch Snap Shelf on Mobile (< 768px) & 6-Up Editorial Shelf on Desktop.
 */
export function PosterShelf({ items }: { items: EnrichedMovieItem[] }) {
  return (
    <div className="mv-shelf">
      {items.slice(0, 6).map((it) => (
        <FilmCard
          key={it.movie.id}
          movie={it.movie}
          matchScore={it.matchScore}
          reasons={it.reasons}
          releaseBadge={it.releaseBadge}
        />
      ))}
    </div>
  );
}

/**
 * Dual-Mode Collection View (Poster Grid <-> Clean Editorial List).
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
            releaseBadge={it.releaseBadge}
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
              <th>Release</th>
              <th>Genre</th>
              <th>Rating</th>
              {items.some((x) => x.matchScore !== undefined) && <th>Match</th>}
              <th style={{ textAlign: "right" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map(({ movie: m, matchScore, reasons }, idx) => {
              const myHalf = diaryRatings[m.id];
              const inWl = watchlistSet.has(m.id);
              return (
                <tr key={m.id}>
                  <td className="font-mono-num text-xs" style={{ color: "var(--muted)" }}>
                    {String(idx + 1).padStart(2, "0")}
                  </td>
                  <td>
                    <div className="flex items-center gap-3 min-w-[200px]">
                      <Link
                        to={`/movie/${m.id}`}
                        className="w-9 shrink-0 overflow-hidden rounded-md"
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
                          <span className="text-xs block truncate max-w-[300px]" style={{ color: "var(--muted)" }}>
                            {reasons[0]}
                          </span>
                        ) : m.director ? (
                          <span className="text-xs block truncate" style={{ color: "var(--muted)" }}>
                            Directed by {m.director}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </td>
                  <td className="font-mono-num text-xs" style={{ color: "var(--muted)" }}>
                    {m.releaseDate || m.releaseYear || "—"}
                  </td>
                  <td>
                    <span className="text-xs" style={{ color: "var(--ink-2)" }}>
                      {m.genreIds
                        .slice(0, 2)
                        .map((gid) => GENRE_BY_ID[gid])
                        .filter(Boolean)
                        .join(", ") || "—"}
                    </span>
                  </td>
                  <td>
                    <div className="inline-flex items-center gap-1.5 font-mono-num text-xs">
                      <Star size={11} fill="currentColor" style={{ color: "var(--warn)" }} aria-hidden="true" />
                      <span className="font-semibold">{m.voteAverage > 0 ? m.voteAverage.toFixed(1) : "—"}</span>
                      {myHalf ? (
                        <span className="ml-1 font-semibold" style={{ color: "var(--warn)" }}>
                          · You {(myHalf / 2).toFixed(1)}★
                        </span>
                      ) : null}
                    </div>
                  </td>
                  {items.some((x) => x.matchScore !== undefined) && (
                    <td>
                      {matchScore !== undefined ? (
                        <span className="font-mono-num text-xs font-semibold" style={{ color: "var(--up)" }}>
                          {matchScore}%
                        </span>
                      ) : (
                        <span className="text-xs" style={{ color: "var(--muted)" }}>
                          —
                        </span>
                      )}
                    </td>
                  )}
                  <td>
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setInspectorMovieId(m.id)}
                        className="mv-btn mv-btn-sm"
                        aria-label={`Preview ${m.title}`}
                      >
                        Preview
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
                          color: inWl ? "var(--ink)" : "var(--muted)",
                          background: inWl ? "var(--raised)" : "var(--surface)",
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
