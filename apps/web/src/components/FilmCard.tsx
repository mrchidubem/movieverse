import { Link } from "react-router-dom";
import { Bookmark, Heart, Plus, Star } from "lucide-react";
import { GENRE_BY_ID, type MovieSummary } from "@movieverse/shared";
import { useSession } from "../context/SessionContext";
import { PosterArtwork } from "./PosterArtwork";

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
            className="mv-chip mv-chip-ok font-mono-num"
            style={{ position: "absolute", top: 8, left: 8, boxShadow: "var(--shadow-sm)" }}
          >
            {matchScore}% match
          </span>
        )}

        {myHalf ? (
          <span
            className="mv-chip mv-chip-gold font-mono-num"
            style={{ position: "absolute", top: 8, right: 8, boxShadow: "var(--shadow-sm)" }}
            title="Your logged diary rating"
          >
            Logged {(myHalf / 2).toFixed(1)}★
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col justify-between p-3">
        <div>
          <Link
            to={`/movie/${movie.id}`}
            className="block font-semibold leading-snug line-clamp-2 no-underline hover:underline"
            style={{ color: "var(--ink)", fontSize: "14px" }}
          >
            {movie.title}
          </Link>

          <div
            className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono-num"
            style={{ color: "var(--muted)" }}
          >
            <span>{year}</span>
            {primaryGenre && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-sans">{primaryGenre}</span>
              </>
            )}
            {movie.voteAverage > 0 && (
              <span className="ml-auto inline-flex items-center gap-1" style={{ color: "var(--gold)" }}>
                <Star size={12} fill="currentColor" aria-hidden="true" />
                {movie.voteAverage.toFixed(1)}
              </span>
            )}
          </div>

          {reasons && reasons.length > 0 && (
            <p
              className="mt-2 mb-0 text-[11.5px] leading-snug line-clamp-2"
              style={{ color: "var(--muted)" }}
            >
              {reasons[0]}
            </p>
          )}
        </div>

        {/* Always-accessible tactile action bar (no hover-only traps on touchscreens) */}
        <div
          className="mt-3 pt-2.5 flex items-center justify-between gap-1.5"
          style={{ borderTop: "1px solid var(--line)" }}
        >
          <button
            type="button"
            onClick={() => (user ? setLogModalMovie(movie) : setAuthModal("login"))}
            className="mv-btn mv-btn-sm flex-1"
            style={{ height: 32, padding: "0 8px", fontSize: "12px" }}
          >
            <Plus size={13} aria-hidden="true" />
            <span>{myHalf ? "Re-log" : "Log"}</span>
          </button>

          <button
            type="button"
            onClick={() => toggleWatchlist(movie)}
            aria-pressed={inWatchlist}
            aria-label={inWatchlist ? `Remove ${movie.title} from Watchlist` : `Save ${movie.title} to Watchlist`}
            title={inWatchlist ? "In Watchlist" : "Save to Watchlist"}
            className="mv-iconbtn"
            style={{
              width: 32,
              height: 32,
              color: inWatchlist ? "var(--accent)" : "var(--muted)",
              borderColor: inWatchlist ? "var(--accent-line)" : "var(--line)",
              background: inWatchlist ? "var(--accent-soft)" : "var(--surface)",
            }}
          >
            <Bookmark size={14} fill={inWatchlist ? "currentColor" : "none"} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => toggleFavorite(movie)}
            aria-pressed={isFav}
            aria-label={isFav ? `Remove ${movie.title} from Favorites` : `Add ${movie.title} to Favorites`}
            title={isFav ? "Favorited" : "Favorite"}
            className="mv-iconbtn"
            style={{
              width: 32,
              height: 32,
              color: isFav ? "var(--accent)" : "var(--muted)",
              borderColor: isFav ? "var(--accent-line)" : "var(--line)",
              background: isFav ? "var(--accent-soft)" : "var(--surface)",
            }}
          >
            <Heart size={14} fill={isFav ? "currentColor" : "none"} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
