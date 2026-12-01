import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Bookmark,
  Eye,
  Heart,
  ListPlus,
  Play,
  Plus,
  Star,
  Tv,
} from "lucide-react";
import { REGIONS, type MovieDetail } from "@movieverse/shared";
import { api, formatRuntime } from "../lib/api";
import { useSession } from "../context/SessionContext";
import { PosterArtwork } from "../components/PosterArtwork";
import { FilmCard } from "../components/FilmCard";

export function MovieDetailPage() {
  const { id } = useParams();
  const movieId = Number(id);
  const {
    user,
    region,
    setRegion,
    watchlistSet,
    favoriteSet,
    diaryRatings,
    toggleWatchlist,
    toggleFavorite,
    setLogModalMovie,
    setAuthModal,
    setTrailerModal,
    toast,
  } = useSession();

  const [movie, setMovie] = useState<MovieDetail | null>(null);
  const [reviews, setReviews] = useState<
    {
      id: string;
      userId: string;
      authorName: string;
      authorHandle: string;
      ratingHalf: number;
      headline: string;
      body: string;
      containsSpoilers: boolean;
      createdAt: string;
    }[]
  >([]);
  const [revealedSpoilers, setRevealedSpoilers] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Review composer
  const [revHalf, setRevHalf] = useState(9);
  const [revHeadline, setRevHeadline] = useState("");
  const [revBody, setRevBody] = useState("");
  const [revSpoilers, setRevSpoilers] = useState(false);
  const [savingRev, setSavingRev] = useState(false);

  // Add-to-list quick popover
  const [myLists, setMyLists] = useState<{ id: string; title: string }[]>([]);
  const [listPickerOpen, setListPickerOpen] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (!Number.isInteger(movieId) || movieId <= 0) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    setNotFound(false);
    api
      .movieDetail(movieId, region)
      .then((res) => {
        if (!alive) return;
        setMovie(res.movie);
        setReviews(res.reviews);
      })
      .catch(() => {
        if (alive) setNotFound(true);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [movieId, region]);

  const openListPicker = async () => {
    if (!user) {
      setAuthModal("login");
      return;
    }
    setListPickerOpen((p) => !p);
    try {
      const res = await api.lists();
      setMyLists(res.lists.filter((l) => l.userId === user.id).map((l) => ({ id: l.id, title: l.title })));
    } catch {}
  };

  const addCurrentToList = async (listId: string, listTitle: string) => {
    if (!movie) return;
    try {
      await api.addListItem(listId, {
        movieId: movie.id,
        title: movie.title,
        posterPath: movie.posterPath,
        backdropPath: movie.backdropPath,
        releaseDate: movie.releaseDate,
        voteAverage: movie.voteAverage,
        genreIds: movie.genres.map((g) => g.id),
        director: movie.directors[0]?.name || "",
        curatorNote: "",
      });
      setListPickerOpen(false);
      toast(`Added "${movie.title}" to "${listTitle}"`);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not add to list", "error");
    }
  };

  const submitReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!movie || !user) {
      setAuthModal("login");
      return;
    }
    setSavingRev(true);
    try {
      await api.saveReview({
        movieId: movie.id,
        movieTitle: movie.title,
        posterPath: movie.posterPath,
        ratingHalf: revHalf,
        headline: revHeadline,
        body: revBody,
        containsSpoilers: revSpoilers,
      });
      const refreshed = await api.movieDetail(movie.id, region);
      setReviews(refreshed.reviews);
      setRevHeadline("");
      setRevBody("");
      setRevSpoilers(false);
      toast("Published your review");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not save review", "error");
    } finally {
      setSavingRev(false);
    }
  };

  if (loading) {
    return (
      <div className="mv-container pt-6">
        <div className="mv-card h-[420px] animate-pulse" />
      </div>
    );
  }

  if (notFound || !movie) {
    return (
      <div className="mv-container pt-12 text-center">
        <h1 className="font-serif-editorial text-4xl font-normal">Film not found in archive</h1>
        <Link to="/explore" className="mv-btn mv-btn-primary mt-4">
          Browse Catalog
        </Link>
      </div>
    );
  }

  const inWatchlist = watchlistSet.has(movie.id);
  const isFav = favoriteSet.has(movie.id);
  const myHalf = diaryRatings[movie.id];
  const allProviders = [
    ...movie.providers.flatrate.map((p) => ({ ...p, tier: "Stream" })),
    ...movie.providers.rent.map((p) => ({ ...p, tier: "Rent" })),
    ...movie.providers.buy.map((p) => ({ ...p, tier: "Buy" })),
  ];

  return (
    <div className="mv-container pt-6">
      <Link
        to="/explore"
        className="mb-5 inline-flex items-center gap-1.5 text-xs font-medium no-underline hover:underline"
        style={{ color: "var(--muted)" }}
      >
        <ArrowLeft size={14} aria-hidden="true" />
        <span>Back to catalog</span>
      </Link>

      {/* 1. Primary Film Dossier Card */}
      <section aria-label="Film dossier" className="mv-card mb-10 overflow-hidden p-5 sm:p-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8">
          <div className="md:col-span-4 lg:col-span-3 max-w-[280px] mx-auto md:mx-0 w-full">
            <div className="overflow-hidden rounded-xl" style={{ border: "1px solid var(--line)" }}>
              <PosterArtwork
                path={movie.posterPath}
                title={movie.title}
                year={movie.releaseYear}
                director={movie.directors[0]?.name}
                eager
              />
            </div>
          </div>

          <div className="md:col-span-8 lg:col-span-9 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2 font-mono-num text-xs">
                <span className="mv-chip">{movie.releaseYear || "—"}</span>
                {movie.runtime ? <span className="mv-chip">{formatRuntime(movie.runtime)}</span> : null}
                <span className="mv-chip uppercase">{movie.originalLanguage}</span>
                {movie.voteAverage > 0 && (
                  <span className="mv-chip mv-chip-gold">
                    <Star size={12} fill="currentColor" aria-hidden="true" />
                    {movie.voteAverage.toFixed(1)} ({movie.voteCount.toLocaleString()})
                  </span>
                )}
                {myHalf ? (
                  <span className="mv-chip mv-chip-ok">
                    Your Diary: {(myHalf / 2).toFixed(1)} ★
                  </span>
                ) : null}
              </div>

              <h1
                className="mt-3 mb-1 font-serif-editorial font-normal leading-[1.05]"
                style={{ fontSize: "clamp(32px, 4.5vw, 52px)" }}
              >
                {movie.title}
              </h1>

              {movie.tagline && (
                <p className="mt-1 mb-3 font-serif-editorial italic text-xl" style={{ color: "var(--muted)" }}>
                  “{movie.tagline}”
                </p>
              )}

              <div className="mb-4 flex flex-wrap gap-1.5">
                {movie.genres.map((g) => (
                  <Link
                    key={g.id}
                    to={`/explore?genre=${g.id}`}
                    className="mv-chip no-underline hover:underline"
                  >
                    {g.name}
                  </Link>
                ))}
              </div>

              <p className="m-0 text-[15px] leading-relaxed max-w-3xl" style={{ color: "var(--ink-2)" }}>
                {movie.overview}
              </p>

              {/* Key Filmmakers */}
              <dl className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 text-xs" style={{ borderTop: "1px solid var(--line)" }}>
                <div>
                  <dt className="font-mono-num uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                    Directed by
                  </dt>
                  <dd className="m-0 mt-1 font-semibold text-sm">
                    {movie.directors.map((d) => d.name).join(", ") || movie.director || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono-num uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                    Screenplay
                  </dt>
                  <dd className="m-0 mt-1 font-medium text-sm">
                    {movie.writers.slice(0, 2).map((w) => w.name).join(", ") || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono-num uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                    Status
                  </dt>
                  <dd className="m-0 mt-1 font-mono-num text-sm">
                    {movie.status} {movie.releaseDate ? `· ${movie.releaseDate}` : ""}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Action Bar */}
            <div className="mt-6 pt-5 flex flex-wrap items-center gap-2.5 relative" style={{ borderTop: "1px solid var(--line)" }}>
              {movie.trailer && (
                <button
                  type="button"
                  onClick={() => setTrailerModal({ title: movie.title, video: movie.trailer! })}
                  className="mv-btn mv-btn-primary"
                >
                  <Play size={14} fill="currentColor" aria-hidden="true" />
                  <span>Watch Trailer</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => (user ? setLogModalMovie(movie) : setAuthModal("login"))}
                className="mv-btn"
              >
                <Plus size={15} aria-hidden="true" />
                <span>{myHalf ? "Log Rewatch" : "Log in Diary"}</span>
              </button>

              <button
                type="button"
                onClick={() => void toggleWatchlist(movie)}
                aria-pressed={inWatchlist}
                className="mv-btn"
              >
                <Bookmark size={14} fill={inWatchlist ? "currentColor" : "none"} aria-hidden="true" />
                <span>{inWatchlist ? "In Watchlist" : "Watchlist"}</span>
              </button>

              <button
                type="button"
                onClick={() => void toggleFavorite(movie)}
                aria-pressed={isFav}
                className="mv-btn"
              >
                <Heart size={14} fill={isFav ? "currentColor" : "none"} aria-hidden="true" />
                <span>{isFav ? "Favorited" : "Favorite"}</span>
              </button>

              <div className="relative">
                <button type="button" onClick={() => void openListPicker()} className="mv-btn">
                  <ListPlus size={15} aria-hidden="true" />
                  <span>Add to List</span>
                </button>
                {listPickerOpen && (
                  <div
                    className="mv-card absolute left-0 top-full mt-2 z-30 w-64 p-2 shadow-lg"
                    role="menu"
                    aria-label="Choose a film list"
                  >
                    {myLists.length === 0 ? (
                      <div className="p-2 text-xs" style={{ color: "var(--muted)" }}>
                        No personal lists yet.{" "}
                        <Link to="/lists" className="underline" style={{ color: "var(--ink)" }}>
                          Create a list
                        </Link>
                      </div>
                    ) : (
                      myLists.map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          role="menuitem"
                          onClick={() => void addCurrentToList(l.id, l.title)}
                          className="block w-full rounded-lg px-3 py-2 text-left text-xs font-medium border-0 bg-transparent hover:bg-[var(--sunk)] cursor-pointer"
                          style={{ color: "var(--ink)" }}
                        >
                          {l.title}
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Where to Watch & Cast Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-12">
        <section aria-labelledby="sec-watch" className="mv-card lg:col-span-5 p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Tv size={16} style={{ color: "var(--accent)" }} aria-hidden="true" />
              <h2 id="sec-watch" className="m-0 font-serif-editorial text-2xl font-normal">
                Where to watch
              </h2>
            </div>
            <label htmlFor="mv-detail-region" className="sr-only-clip">
              Select streaming country
            </label>
            <select
              id="mv-detail-region"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="mv-select font-mono-num text-xs"
              style={{ width: 138, minHeight: 32, height: 32, padding: "0 8px" }}
            >
              {REGIONS.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.code} · {r.name}
                </option>
              ))}
            </select>
          </div>

          {allProviders.length === 0 ? (
            <p className="m-0 text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
              No digital subscription or rental stream is currently indexed for {movie.providers.region}. Check local theatrical listings or switch region above.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {allProviders.slice(0, 8).map((p, idx) => (
                <div
                  key={`${p.providerId}_${p.tier}_${idx}`}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs"
                  style={{ background: "var(--raised)", border: "1px solid var(--line)" }}
                >
                  <span className="font-semibold">{p.providerName}</span>
                  <span className="mv-chip font-mono-num" style={{ height: 20, fontSize: 10.5 }}>
                    {p.tier}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section aria-labelledby="sec-cast" className="mv-card lg:col-span-7 p-5">
          <h2 id="sec-cast" className="m-0 mb-3 font-serif-editorial text-2xl font-normal">
            Principal cast
          </h2>
          {movie.cast.length === 0 ? (
            <p className="m-0 text-xs" style={{ color: "var(--muted)" }}>
              Cast credits unavailable.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {movie.cast.slice(0, 9).map((c) => (
                <div
                  key={`${c.id}_${c.character}`}
                  className="rounded-lg px-3 py-2"
                  style={{ background: "var(--raised)", border: "1px solid var(--line)" }}
                >
                  <div className="text-xs font-semibold truncate">{c.name}</div>
                  <div className="text-[11.5px] truncate" style={{ color: "var(--muted)" }}>
                    {c.character || "Cast"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 3. Reviews & Spoiler-Protected Critical Notes */}
      <section aria-labelledby="sec-reviews" className="mb-12 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-3">
          <h2 id="sec-reviews" className="m-0 font-serif-editorial text-3xl font-normal">
            Critical notes &amp; community reviews ({reviews.length})
          </h2>

          {reviews.length === 0 ? (
            <div className="mv-card p-6 text-sm" style={{ color: "var(--muted)" }}>
              No reviews published for {movie.title} yet. Be the first to record a critical note.
            </div>
          ) : (
            reviews.map((r) => {
              const hidden = r.containsSpoilers && !revealedSpoilers.has(r.id);
              return (
                <article key={r.id} className="mv-card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs">
                      <strong>{r.authorName}</strong>{" "}
                      <span className="font-mono-num" style={{ color: "var(--muted)" }}>
                        @{r.authorHandle} · {r.createdAt.slice(0, 10)}
                      </span>
                    </div>
                    <span className="mv-chip mv-chip-gold font-mono-num">
                      {(r.ratingHalf / 2).toFixed(1)} ★
                    </span>
                  </div>

                  <h3 className="mt-2 mb-1.5 text-base font-semibold">{r.headline}</h3>

                  {hidden ? (
                    <div
                      className="rounded-lg p-3.5 flex items-center justify-between gap-3"
                      style={{ background: "var(--sunk)", border: "1px dashed var(--line-strong)" }}
                    >
                      <span className="text-xs" style={{ color: "var(--muted)" }}>
                        This review discusses plot details and endings.
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedSpoilers((prev) => new Set(prev).add(r.id))
                        }
                        className="mv-btn mv-btn-sm"
                      >
                        <Eye size={13} aria-hidden="true" />
                        <span>Reveal spoilers</span>
                      </button>
                    </div>
                  ) : (
                    <p className="m-0 text-sm leading-relaxed" style={{ color: "var(--ink-2)" }}>
                      {r.body}
                    </p>
                  )}
                </article>
              );
            })
          )}
        </div>

        {/* Write a Review Form */}
        <div className="lg:col-span-5">
          <div className="mv-card p-5">
            <h3 className="m-0 mb-1 font-serif-editorial text-2xl font-normal">
              Write a review
            </h3>
            <p className="m-0 mb-4 text-xs" style={{ color: "var(--muted)" }}>
              {user ? `Publishing as ${user.name}` : "Sign in or launch the 1-click demo to publish a review."}
            </p>
            <form onSubmit={submitReview} className="space-y-3">
              <div>
                <label htmlFor="mv-rev-rating" className="mb-1 block text-xs font-medium">
                  Your rating
                </label>
                <select
                  id="mv-rev-rating"
                  value={revHalf}
                  onChange={(e) => setRevHalf(Number(e.target.value))}
                  className="mv-select font-mono-num"
                >
                  {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((h) => (
                    <option key={h} value={h}>
                      {(h / 2).toFixed(1)} ★ ({h}/10)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="mv-rev-head" className="mb-1 block text-xs font-medium">
                  Headline
                </label>
                <input
                  id="mv-rev-head"
                  required
                  minLength={3}
                  maxLength={120}
                  value={revHeadline}
                  onChange={(e) => setRevHeadline(e.target.value)}
                  placeholder="A concise thesis on the film…"
                  className="mv-input"
                />
              </div>

              <div>
                <label htmlFor="mv-rev-body" className="mb-1 block text-xs font-medium">
                  Review
                </label>
                <textarea
                  id="mv-rev-body"
                  required
                  minLength={12}
                  rows={4}
                  value={revBody}
                  onChange={(e) => setRevBody(e.target.value)}
                  placeholder="Share your thoughts on direction, pacing, cinematography, or performance…"
                  className="mv-textarea"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={revSpoilers}
                  onChange={(e) => setRevSpoilers(e.target.checked)}
                />
                <span>Gate behind a spoiler warning</span>
              </label>

              <div>
                <button type="submit" disabled={savingRev} className="mv-btn mv-btn-primary w-full">
                  {user ? "Publish Review" : "Sign In to Publish"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* 4. Similar & Recommended Films */}
      {movie.similar.length > 0 && (
        <section aria-labelledby="sec-similar">
          <h2 id="sec-similar" className="m-0 mb-4 font-serif-editorial text-3xl font-normal">
            Related screenings
          </h2>
          <div className="mv-film-grid">
            {movie.similar.slice(0, 6).map((m) => (
              <FilmCard key={m.id} movie={m} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
