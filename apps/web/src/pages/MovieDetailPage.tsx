import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Bookmark,
  Eye,
  Globe,
  Heart,
  ListPlus,
  Play,
  Plus,
  Star,
} from "lucide-react";
import type { MovieDetail } from "@movieverse/shared";
import { api, formatRuntime, tmdbImg } from "../lib/api";
import { useSession } from "../context/SessionContext";
import { PosterArtwork } from "../components/PosterArtwork";
import { FilmCard } from "../components/FilmCard";

export function MovieDetailPage() {
  const { id } = useParams();
  const movieId = Number(id);
  const {
    user,
    region,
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
  const [reviews, setReviews] = useState<Awaited<ReturnType<typeof api.movieDetail>>["reviews"]>([]);
  const [revealedSpoilers, setRevealedSpoilers] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [revHalf, setRevHalf] = useState(9);
  const [revHeadline, setRevHeadline] = useState("");
  const [revBody, setRevBody] = useState("");
  const [revSpoilers, setRevSpoilers] = useState(false);
  const [savingRev, setSavingRev] = useState(false);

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
      setMyLists(
        res.lists.filter((l) => l.userId === user.id).map((l) => ({ id: l.id, title: l.title }))
      );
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
      toast(`Added "${movie.title}" to ballot "${listTitle}"`);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not add to ballot", "error");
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
      toast("Published critical review");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not publish review", "error");
    } finally {
      setSavingRev(false);
    }
  };

  if (loading) {
    return <div className="mv-card h-[420px] animate-pulse" aria-label="Loading film dossier" />;
  }

  if (notFound || !movie) {
    return (
      <div className="mv-card p-10 text-center">
        <h1 className="h-display text-2xl">Film not found in index</h1>
        <Link to="/explore" className="mv-btn mv-btn-primary mt-4">
          Open Catalog Studio
        </Link>
      </div>
    );
  }

  const inWatchlist = watchlistSet.has(movie.id);
  const isFav = favoriteSet.has(movie.id);
  const myHalf = diaryRatings[movie.id];

  return (
    <div className="space-y-6">
      <Link
        to="/explore"
        className="inline-flex items-center gap-1.5 text-xs font-medium no-underline hover:underline"
        style={{ color: "var(--muted)" }}
      >
        <ArrowLeft size={14} aria-hidden="true" />
        <span>Catalog Studio</span>
      </Link>

      {/* 1. Widescreen Obsidian Dossier Stage */}
      <section aria-label="Film dossier header" className="cinema-stage">
        {tmdbImg(movie.backdropPath || movie.posterPath, "w1280") && (
          <img
            src={tmdbImg(movie.backdropPath || movie.posterPath, "w1280")!}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover opacity-55"
          />
        )}

        <div className="cinema-stage-scrim relative z-10 p-5 sm:p-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-3 max-w-[220px]">
              <div className="overflow-hidden rounded-xl border border-white/15 shadow-xl">
                <PosterArtwork
                  path={movie.posterPath}
                  title={movie.title}
                  year={movie.releaseYear}
                  director={movie.directors[0]?.name}
                  eager
                />
              </div>
            </div>

            <div className="md:col-span-9 space-y-3.5">
              <div className="flex flex-wrap items-center gap-2 font-mono-num text-xs">
                <span className="rounded px-2 py-0.5 bg-white/10 text-slate-200">
                  {movie.releaseYear || "—"}
                </span>
                {movie.runtime ? (
                  <span className="rounded px-2 py-0.5 bg-white/10 text-slate-200">
                    {formatRuntime(movie.runtime)}
                  </span>
                ) : null}
                <span className="rounded px-2 py-0.5 bg-white/10 uppercase text-slate-200">
                  {movie.originalLanguage}
                </span>
                {movie.voteAverage > 0 && (
                  <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 bg-amber-500/20 text-amber-300 font-semibold">
                    <Star size={11} fill="currentColor" aria-hidden="true" />
                    {movie.voteAverage.toFixed(1)} ({movie.voteCount.toLocaleString()})
                  </span>
                )}
                {myHalf ? (
                  <span className="rounded px-2 py-0.5 bg-emerald-500/20 text-emerald-300 font-semibold">
                    Logged {(myHalf / 2).toFixed(1)} ★
                  </span>
                ) : null}
              </div>

              <h1 className="h-display text-white" style={{ fontSize: "clamp(28px, 4vw, 44px)" }}>
                {movie.title}
              </h1>

              {movie.tagline && (
                <p className="text-sm italic text-blue-200/90">“{movie.tagline}”</p>
              )}

              <div className="flex flex-wrap gap-1.5">
                {movie.genres.map((g) => (
                  <Link
                    key={g.id}
                    to={`/explore?genre=${g.id}`}
                    className="rounded-md px-2.5 py-1 text-xs font-medium bg-slate-900/80 text-slate-200 border border-white/15 no-underline hover:bg-slate-800"
                  >
                    {g.name}
                  </Link>
                ))}
              </div>

              <p className="text-xs sm:text-sm leading-relaxed text-slate-200 max-w-3xl">
                {movie.overview}
              </p>

              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-3 text-xs border-t border-white/15">
                <div>
                  <dt className="font-mono-num uppercase text-[10.5px] text-slate-400">Director</dt>
                  <dd className="m-0 mt-0.5 font-semibold text-white">
                    {movie.directors.map((d) => d.name).join(", ") || movie.director || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono-num uppercase text-[10.5px] text-slate-400">Screenplay</dt>
                  <dd className="m-0 mt-0.5 font-medium text-slate-200">
                    {movie.writers.slice(0, 2).map((w) => w.name).join(", ") || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono-num uppercase text-[10.5px] text-slate-400">Release Status</dt>
                  <dd className="m-0 mt-0.5 font-mono-num text-slate-200">
                    {movie.status} {movie.releaseDate ? `· ${movie.releaseDate}` : ""}
                  </dd>
                </div>
              </dl>

              <div className="pt-2 flex flex-wrap items-center gap-2 relative">
                {movie.trailer && (
                  <button
                    type="button"
                    onClick={() => setTrailerModal({ title: movie.title, video: movie.trailer! })}
                    className="inline-flex items-center gap-2 rounded-lg px-4 h-9 text-xs font-semibold cursor-pointer border-0"
                    style={{ background: "#2557D6", color: "#FFFFFF" }}
                  >
                    <Play size={13} fill="currentColor" aria-hidden="true" />
                    <span>Watch Trailer</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => (user ? setLogModalMovie(movie) : setAuthModal("login"))}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3.5 h-9 text-xs font-semibold cursor-pointer bg-white/12 text-white border border-white/20"
                >
                  <Plus size={14} aria-hidden="true" />
                  <span>{myHalf ? "Log Rewatch" : "Log Screening"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void toggleWatchlist(movie)}
                  aria-pressed={inWatchlist}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 h-9 text-xs font-medium cursor-pointer bg-slate-900/80 text-white border border-white/20"
                >
                  <Bookmark size={13} fill={inWatchlist ? "currentColor" : "none"} aria-hidden="true" />
                  <span>{inWatchlist ? "In Watchlist" : "Watchlist"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void toggleFavorite(movie)}
                  aria-pressed={isFav}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 h-9 text-xs font-medium cursor-pointer bg-slate-900/80 text-white border border-white/20"
                >
                  <Heart size={13} fill={isFav ? "currentColor" : "none"} aria-hidden="true" />
                  <span>{isFav ? "Favorited" : "Favorite"}</span>
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => void openListPicker()}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 h-9 text-xs font-medium cursor-pointer bg-slate-900/80 text-white border border-white/20"
                  >
                    <ListPlus size={14} aria-hidden="true" />
                    <span>Add to Ballot</span>
                  </button>
                  {listPickerOpen && (
                    <div
                      className="mv-card absolute left-0 top-full mt-2 z-30 w-60 p-2 shadow-xl"
                      role="menu"
                      aria-label="Select ballot"
                    >
                      {myLists.length === 0 ? (
                        <div className="p-2 text-xs" style={{ color: "var(--muted)" }}>
                          No ballots yet.{" "}
                          <Link to="/lists" className="underline" style={{ color: "var(--ink)" }}>
                            Create ballot
                          </Link>
                        </div>
                      ) : (
                        myLists.map((l) => (
                          <button
                            key={l.id}
                            type="button"
                            role="menuitem"
                            onClick={() => void addCurrentToList(l.id, l.title)}
                            className="block w-full rounded-md px-3 py-2 text-left text-xs font-medium border-0 bg-transparent hover:bg-[var(--raised)] cursor-pointer"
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
        </div>
      </section>

      {/* 2. 6-Territory Streaming Matrix + Principal Cast */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section aria-labelledby="sec-matrix" className="mv-card lg:col-span-6 overflow-hidden">
          <div
            className="flex items-center justify-between px-4 py-3"
            style={{ borderBottom: "1px solid var(--line)" }}
          >
            <div className="flex items-center gap-2">
              <Globe size={15} style={{ color: "var(--brand)" }} aria-hidden="true" />
              <h2 id="sec-matrix" className="text-sm font-bold">
                6-Territory Streaming Availability
              </h2>
            </div>
            <span className="eyebrow-label">SVOD · Rent · Buy</span>
          </div>
          <div className="mv-table-wrap">
            <table className="mv-table">
              <thead>
                <tr>
                  <th>Market</th>
                  <th>Subscription (SVOD)</th>
                  <th>Rent / Buy</th>
                </tr>
              </thead>
              <tbody>
                {(movie.providerMatrix || []).map((pm) => (
                  <tr key={pm.region}>
                    <td className="font-mono-num text-xs font-bold">{pm.region}</td>
                    <td>
                      {pm.flatrate.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {pm.flatrate.slice(0, 2).map((p) => (
                            <span key={p.providerId} className="mv-mark mv-mark-up">
                              {p.providerName}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs" style={{ color: "var(--muted)" }}>
                          —
                        </span>
                      )}
                    </td>
                    <td>
                      {pm.rent.length > 0 || pm.buy.length > 0 ? (
                        <span className="mv-mark mv-mark-brand">
                          {(pm.rent[0] || pm.buy[0]).providerName}
                        </span>
                      ) : (
                        <span className="text-xs" style={{ color: "var(--muted)" }}>
                          Theatrical / None
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="sec-cast" className="mv-card lg:col-span-6 p-4 sm:p-5">
          <h2 id="sec-cast" className="text-sm font-bold mb-3">
            Principal Cast &amp; Billing
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {movie.cast.slice(0, 9).map((c) => (
              <div
                key={`${c.id}_${c.character}`}
                className="rounded-lg px-3 py-2"
                style={{ background: "var(--raised)", border: "1px solid var(--line)" }}
              >
                <div className="text-xs font-semibold truncate">{c.name}</div>
                <div className="text-[11px] truncate" style={{ color: "var(--muted)" }}>
                  {c.character || "Cast"}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 3. Spoiler-Shielded Critical Reviews & Composer */}
      <section aria-labelledby="sec-revs" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-3">
          <h2 id="sec-revs" className="text-lg font-bold">
            Critical Reviews ({reviews.length})
          </h2>
          {reviews.length === 0 ? (
            <div className="mv-card p-6 text-xs" style={{ color: "var(--muted)" }}>
              No critical reviews filed for {movie.title} yet.
            </div>
          ) : (
            reviews.map((r) => {
              const hidden = r.containsSpoilers && !revealedSpoilers.has(r.id);
              return (
                <article key={r.id} className="mv-card p-4">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div>
                      <strong>{r.authorName}</strong>{" "}
                      <span className="font-mono-num" style={{ color: "var(--muted)" }}>
                        @{r.authorHandle} · {r.createdAt.slice(0, 10)}
                      </span>
                    </div>
                    <span className="mv-mark mv-mark-warn font-mono-num">
                      {(r.ratingHalf / 2).toFixed(1)} ★
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-bold">{r.headline}</h3>
                  {hidden ? (
                    <div
                      className="mt-2 rounded-lg p-3 flex items-center justify-between gap-2"
                      style={{ background: "var(--raised)", border: "1px dashed var(--line-strong)" }}
                    >
                      <span className="text-xs" style={{ color: "var(--muted)" }}>
                        Spoiler shield active on this review.
                      </span>
                      <button
                        type="button"
                        onClick={() => setRevealedSpoilers((prev) => new Set(prev).add(r.id))}
                        className="mv-btn mv-btn-sm"
                      >
                        <Eye size={12} aria-hidden="true" />
                        <span>Reveal</span>
                      </button>
                    </div>
                  ) : (
                    <p className="mt-1.5 text-xs sm:text-sm leading-relaxed" style={{ color: "var(--ink-2)" }}>
                      {r.body}
                    </p>
                  )}
                </article>
              );
            })
          )}
        </div>

        <div className="lg:col-span-5">
          <form onSubmit={submitReview} className="mv-card p-5 space-y-3">
            <h3 className="text-sm font-bold">Publish Critical Review</h3>
            <div>
              <label htmlFor="mv-rev-score" className="mb-1 block text-xs font-medium">
                Score
              </label>
              <select
                id="mv-rev-score"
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
              <label htmlFor="mv-rev-h" className="mb-1 block text-xs font-medium">
                Headline
              </label>
              <input
                id="mv-rev-h"
                required
                minLength={3}
                maxLength={120}
                value={revHeadline}
                onChange={(e) => setRevHeadline(e.target.value)}
                placeholder="Concise critical thesis…"
                className="mv-input"
              />
            </div>
            <div>
              <label htmlFor="mv-rev-b" className="mb-1 block text-xs font-medium">
                Analysis
              </label>
              <textarea
                id="mv-rev-b"
                required
                minLength={12}
                rows={3}
                value={revBody}
                onChange={(e) => setRevBody(e.target.value)}
                placeholder="Direction, cinematography, pacing, and score…"
                className="mv-textarea"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={revSpoilers}
                onChange={(e) => setRevSpoilers(e.target.checked)}
              />
              <span>Contains plot spoilers</span>
            </label>
            <button type="submit" disabled={savingRev} className="mv-btn mv-btn-primary w-full">
              {user ? "Publish Review" : "Sign In to Publish"}
            </button>
          </form>
        </div>
      </section>

      {/* 4. Related Screenings */}
      {movie.similar.length > 0 && (
        <section aria-labelledby="sec-sim" className="space-y-3">
          <h2 id="sec-sim" className="text-lg font-bold">
            Related Screenings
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
