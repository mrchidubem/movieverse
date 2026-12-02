import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  Bell,
  Bookmark,
  Eye,
  Heart,
  ListPlus,
  Play,
  Plus,
  Star,
} from "lucide-react";
import { REGIONS, type MovieDetail } from "@movieverse/shared";
import {
  api,
  cinemaShowtimesUrl,
  formatRuntime,
  providerWatchUrl,
  tmdbImg,
} from "../lib/api";
import { useSession } from "../context/SessionContext";
import { PosterArtwork } from "../components/PosterArtwork";
import { PosterShelf } from "../components/FilmCard";

export function MovieDetailPage() {
  const { id } = useParams();
  const movieId = Number(id);
  const {
    user,
    region,
    watchlistSet,
    favoriteSet,
    alertSet,
    diaryRatings,
    toggleWatchlist,
    toggleFavorite,
    toggleFilmAlert,
    setLogModalMovie,
    setAuthModal,
    setTrailerModal,
    toast,
  } = useSession();

  const [movie, setMovie] = useState<MovieDetail | null>(null);
  const [watchRegion, setWatchRegion] = useState(region);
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
    setWatchRegion(region);
  }, [region]);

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
      .movieDetail(movieId, watchRegion)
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
  }, [movieId, watchRegion]);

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
      const refreshed = await api.movieDetail(movie.id, watchRegion);
      setReviews(refreshed.reviews);
      setRevHeadline("");
      setRevBody("");
      setRevSpoilers(false);
      toast("Published review");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not publish review", "error");
    } finally {
      setSavingRev(false);
    }
  };

  if (loading && !movie) {
    return <div className="mv-card h-[420px] animate-pulse" aria-label="Loading film" />;
  }

  if (notFound || !movie) {
    return (
      <div className="mv-card p-10 text-center">
        <h1 className="h-display text-2xl">Film not found</h1>
        <Link to="/explore" className="mv-btn mv-btn-primary mt-4">
          Browse All Films
        </Link>
      </div>
    );
  }

  const inWatchlist = watchlistSet.has(movie.id);
  const isFav = favoriteSet.has(movie.id);
  const hasAlert = alertSet.has(movie.id);
  const myHalf = diaryRatings[movie.id];
  const watchRegionName = REGIONS.find((r) => r.code === watchRegion)?.name || watchRegion;

  const selectedMarket =
    movie.providerMatrix.find((pm) => pm.region === watchRegion) || movie.providers;
  const topStream = selectedMarket.flatrate[0] || selectedMarket.free?.[0] || null;

  return (
    <div className="space-y-9">
      <Link
        to="/explore"
        className="inline-flex items-center gap-1.5 text-xs font-medium no-underline hover:underline"
        style={{ color: "var(--muted)" }}
      >
        <ArrowLeft size={14} aria-hidden="true" />
        <span>Back to Browse</span>
      </Link>

      {/* 1. Atmospheric Widescreen Film Header */}
      <section aria-label="Film overview" className="cinema-stage">
        {tmdbImg(movie.backdropPath || movie.posterPath, "w1280") && (
          <img
            src={tmdbImg(movie.backdropPath || movie.posterPath, "w1280")!}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover opacity-55"
          />
        )}

        <div className="cinema-stage-scrim relative z-10 p-5 sm:p-8 lg:p-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-center">
            <div className="md:col-span-3 max-w-[210px]">
              <div className="overflow-hidden rounded-xl border border-white/15 shadow-2xl">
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
              {/* Quiet Optical Metadata Line */}
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num text-slate-300">
                <span>{movie.releaseYear || "—"}</span>
                {movie.runtime ? <span>· {formatRuntime(movie.runtime)}</span> : null}
                <span className="uppercase">· {movie.originalLanguage}</span>
                {movie.voteAverage > 0 && (
                  <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                    · <Star size={11} fill="currentColor" aria-hidden="true" />
                    {movie.voteAverage.toFixed(1)} ({movie.voteCount.toLocaleString()})
                  </span>
                )}
                {myHalf ? (
                  <span className="mv-backdrop-tag">
                    Rated {(myHalf / 2).toFixed(1)} ★
                  </span>
                ) : null}
              </div>

              <h1 className="h-display text-white" style={{ fontSize: "clamp(28px, 4vw, 46px)" }}>
                {movie.title}
              </h1>

              {movie.tagline && (
                <p className="m-0 -mt-1 pb-1 text-sm italic text-slate-300">“{movie.tagline}”</p>
              )}

              {/* Smoked-Glass Genre Micro-Capsules */}
              <div className="flex flex-wrap gap-1.5">
                {movie.genres.map((g) => (
                  <Link
                    key={g.id}
                    to={`/explore?genre=${g.id}`}
                    className="mv-backdrop-tag"
                  >
                    {g.name}
                  </Link>
                ))}
              </div>

              <p className="m-0 text-xs sm:text-[14.5px] leading-relaxed text-slate-200/95 max-w-3xl">
                {movie.overview}
              </p>

              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-3 text-xs border-t border-white/15">
                <div>
                  <dt className="text-slate-400">Directed by</dt>
                  <dd className="m-0 mt-0.5 font-semibold text-white">
                    {movie.directors.map((d) => d.name).join(", ") || movie.director || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Written by</dt>
                  <dd className="m-0 mt-0.5 font-medium text-slate-200">
                    {movie.writers.slice(0, 2).map((w) => w.name).join(", ") || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Release</dt>
                  <dd className="m-0 mt-0.5 font-mono-num text-slate-200">
                    {movie.releaseDate || movie.status}
                  </dd>
                </div>
              </dl>

              <div className="pt-2 flex flex-wrap items-center gap-2 relative">
                {topStream && (
                  <a
                    href={providerWatchUrl(topStream.providerName, movie.title, selectedMarket.link)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full px-4.5 h-9.5 text-xs sm:text-[13px] font-semibold no-underline"
                    style={{ background: "#FFFFFF", color: "#0B0D11" }}
                  >
                    {topStream.logoPath ? (
                      <img
                        src={tmdbImg(topStream.logoPath, "w92")!}
                        alt=""
                        aria-hidden="true"
                        className="h-4 w-4 rounded-[3px] object-cover"
                      />
                    ) : (
                      <Play size={12} fill="currentColor" aria-hidden="true" />
                    )}
                    <span>Watch on {topStream.providerName.replace(/ Store$/i, "")}</span>
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </a>
                )}

                {movie.trailer && (
                  <button
                    type="button"
                    onClick={() => setTrailerModal({ title: movie.title, video: movie.trailer! })}
                    className="inline-flex items-center gap-2 rounded-full px-4 h-9.5 text-xs sm:text-[13px] font-semibold cursor-pointer"
                    style={
                      topStream
                        ? {
                            background: "rgba(255,255,255,0.14)",
                            color: "#FFFFFF",
                            border: "1px solid rgba(255,255,255,0.22)",
                          }
                        : { background: "#FFFFFF", color: "#0B0D11", border: 0 }
                    }
                  >
                    <Play size={12} fill="currentColor" aria-hidden="true" />
                    <span>Trailer</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => (user ? setLogModalMovie(movie) : setAuthModal("login"))}
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 h-9.5 text-xs sm:text-[13px] font-medium cursor-pointer bg-white/12 text-white border border-white/20"
                >
                  <Plus size={14} aria-hidden="true" />
                  <span>{myHalf ? "Log Rewatch" : "Log or Rate"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void toggleWatchlist(movie)}
                  aria-pressed={inWatchlist}
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 h-9.5 text-xs sm:text-[13px] font-medium cursor-pointer bg-black/45 text-white border border-white/20"
                >
                  <Bookmark size={13} fill={inWatchlist ? "currentColor" : "none"} aria-hidden="true" />
                  <span>{inWatchlist ? "Saved" : "Watchlist"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void toggleFilmAlert(movie)}
                  aria-pressed={hasAlert}
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 h-9.5 text-xs sm:text-[13px] font-medium cursor-pointer bg-black/45 text-white border border-white/20"
                >
                  <Bell size={13} fill={hasAlert ? "currentColor" : "none"} aria-hidden="true" />
                  <span>{hasAlert ? `Alert On (${watchRegion})` : "Notify Me"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void toggleFavorite(movie)}
                  aria-pressed={isFav}
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 h-9.5 text-xs sm:text-[13px] font-medium cursor-pointer bg-black/45 text-white border border-white/20"
                >
                  <Heart size={13} fill={isFav ? "currentColor" : "none"} aria-hidden="true" />
                  <span>{isFav ? "Favorited" : "Favorite"}</span>
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => void openListPicker()}
                    className="inline-flex items-center gap-1.5 rounded-full px-3.5 h-9.5 text-xs sm:text-[13px] font-medium cursor-pointer bg-black/45 text-white border border-white/20"
                  >
                    <ListPlus size={14} aria-hidden="true" />
                    <span>Add to List</span>
                  </button>
                  {listPickerOpen && (
                    <div
                      className="mv-card absolute left-0 top-full mt-2 z-30 w-60 p-2 shadow-xl"
                      role="menu"
                      aria-label="Select list"
                    >
                      {myLists.length === 0 ? (
                        <div className="p-2 text-xs" style={{ color: "var(--muted)" }}>
                          No lists yet.{" "}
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
                            className="block w-full rounded-lg px-3 py-2 text-left text-xs font-medium border-0 bg-transparent hover:bg-[var(--raised)] cursor-pointer"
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

      {/* 2. Official Trailers, Teasers & Clips Strip (When Multiple Videos Exist) */}
      {movie.videos.length > 1 && (
        <section aria-labelledby="mv-clips-heading" className="flex flex-col gap-3">
          <h2 id="mv-clips-heading" className="m-0 text-sm font-semibold">Trailers, Teasers &amp; Clips</h2>
          <div
            className="flex items-center gap-2 overflow-x-auto pb-1"
            style={{ scrollbarWidth: "none" }}
          >
            {movie.videos.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setTrailerModal({ title: movie.title, video: v })}
                className="mv-btn mv-btn-sm"
              >
                <Play size={11} fill="currentColor" aria-hidden="true" />
                <span>{v.name}</span>
                <span className="text-[11px]" style={{ color: "var(--muted)" }}>
                  · {v.type}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 3. Direct "How to Watch Now" Hub (24 Countries + Official Provider Links) + Cast */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section aria-labelledby="sec-matrix" className="mv-card lg:col-span-7 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="sec-matrix" className="text-base font-semibold">
                How to Watch Now
              </h2>
              <p className="mt-0.5 mb-0 text-xs" style={{ color: "var(--muted)" }}>
                Click any platform to open {movie.title} directly in {watchRegionName}
              </p>
            </div>

            <div>
              <label htmlFor="mv-det-region" className="sr-only-clip">
                Select streaming country
              </label>
              <select
                id="mv-det-region"
                value={watchRegion}
                onChange={(e) => setWatchRegion(e.target.value)}
                className="mv-select text-xs"
                style={{ width: 175, minHeight: 34, height: 34 }}
              >
                {REGIONS.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name} ({r.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Selected Country Direct Watch Chips */}
          <div
            className="rounded-xl p-4 space-y-3.5"
            style={{ background: "var(--raised)" }}
          >
            {selectedMarket.flatrate.length > 0 && (
              <div>
                <div className="text-[11.5px] font-medium mb-2" style={{ color: "var(--muted)" }}>
                  Stream with subscription in {watchRegionName}
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedMarket.flatrate.map((p) => (
                    <a
                      key={p.providerId}
                      href={providerWatchUrl(p.providerName, movie.title, selectedMarket.link)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mv-watch-chip"
                    >
                      {p.logoPath && (
                        <img
                          src={tmdbImg(p.logoPath, "w92")!}
                          alt=""
                          aria-hidden="true"
                          className="h-5 w-5 rounded-[4px] object-cover"
                        />
                      )}
                      <span>{p.providerName}</span>
                      <ArrowUpRight size={12} style={{ color: "var(--muted)" }} aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {(selectedMarket.free?.length || 0) > 0 && (
              <div>
                <div className="text-[11.5px] font-medium mb-2" style={{ color: "var(--muted)" }}>
                  Watch free / ad-supported
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedMarket.free.map((p) => (
                    <a
                      key={p.providerId}
                      href={providerWatchUrl(p.providerName, movie.title, selectedMarket.link)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mv-watch-chip"
                    >
                      {p.logoPath && (
                        <img
                          src={tmdbImg(p.logoPath, "w92")!}
                          alt=""
                          aria-hidden="true"
                          className="h-5 w-5 rounded-[4px] object-cover"
                        />
                      )}
                      <span>{p.providerName}</span>
                      <ArrowUpRight size={12} style={{ color: "var(--muted)" }} aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {(selectedMarket.rent.length > 0 || selectedMarket.buy.length > 0) && (
              <div>
                <div className="text-[11.5px] font-medium mb-2" style={{ color: "var(--muted)" }}>
                  Rent or buy digitally
                </div>
                <div className="flex flex-wrap gap-2">
                  {[...selectedMarket.rent, ...selectedMarket.buy]
                    .filter((p, i, arr) => arr.findIndex((x) => x.providerId === p.providerId) === i)
                    .slice(0, 6)
                    .map((p) => (
                      <a
                        key={p.providerId}
                        href={providerWatchUrl(p.providerName, movie.title, selectedMarket.link)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mv-watch-chip"
                      >
                        {p.logoPath && (
                          <img
                            src={tmdbImg(p.logoPath, "w92")!}
                            alt=""
                            aria-hidden="true"
                            className="h-5 w-5 rounded-[4px] object-cover"
                          />
                        )}
                        <span>{p.providerName.replace(/ Store$/i, "")}</span>
                        <ArrowUpRight size={12} style={{ color: "var(--muted)" }} aria-hidden="true" />
                      </a>
                    ))}
                </div>
              </div>
            )}

            {selectedMarket.flatrate.length === 0 &&
              (selectedMarket.free?.length || 0) === 0 &&
              selectedMarket.rent.length === 0 &&
              selectedMarket.buy.length === 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs" style={{ color: "var(--ink-2)" }}>
                    Not yet listed on digital platforms in {watchRegionName}. Check local cinema showtimes or turn on a release alert.
                  </div>
                  <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto [&>*]:flex-1 sm:[&>*]:flex-none">
                    <a
                      href={cinemaShowtimesUrl(movie.title, watchRegionName)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mv-btn mv-btn-sm"
                    >
                      <span>Cinema Showtimes</span>
                      <ArrowUpRight size={12} aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={() => void toggleFilmAlert(movie)}
                      className="mv-btn mv-btn-sm mv-btn-primary"
                    >
                      <Bell size={12} aria-hidden="true" />
                      <span>{hasAlert ? "Alert Active" : "Notify When Streaming"}</span>
                    </button>
                  </div>
                </div>
              )}
          </div>

          {/* International Comparison Mini-Strip */}
          <div>
            <div className="text-xs font-medium mb-2" style={{ color: "var(--muted)" }}>
              International availability snapshot
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              {(movie.providerMatrix || []).slice(0, 6).map((pm) => {
                const top = pm.flatrate[0] || pm.free?.[0] || pm.rent[0];
                const isSub = Boolean(pm.flatrate[0] || pm.free?.[0]);
                return (
                  <button
                    key={pm.region}
                    type="button"
                    onClick={() => setWatchRegion(pm.region)}
                    className="flex items-center justify-between rounded-xl px-3 py-2 text-left cursor-pointer"
                    style={{
                      background: pm.region === watchRegion ? "var(--brand-soft)" : "var(--surface)",
                      border: "1px solid var(--line)",
                      color: "var(--ink)",
                    }}
                  >
                    <span className="font-mono-num font-semibold">{pm.region}</span>
                    {top ? (
                      <span
                        className="truncate max-w-[115px] text-[11.5px]"
                        style={{ color: isSub ? "var(--up)" : "var(--ink-2)" }}
                      >
                        {top.providerName.replace(/ Store$/i, "")}
                      </span>
                    ) : (
                      <span className="text-[11px]" style={{ color: "var(--muted)" }}>
                        {movie.releaseDate && movie.releaseDate > new Date().toISOString().slice(0, 10)
                          ? "Upcoming"
                          : "Cinemas"}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section aria-labelledby="sec-cast" className="mv-card lg:col-span-5 p-5">
          <h2 id="sec-cast" className="text-base font-semibold mb-3.5">
            Cast
          </h2>
          <div className="grid grid-cols-2 gap-2.5">
            {movie.cast.slice(0, 10).map((c) => (
              <div
                key={`${c.id}_${c.character}`}
                className="rounded-xl px-3 py-2.5"
                style={{ background: "var(--raised)" }}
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

      {/* 4. Reviews & Composer */}
      <section aria-labelledby="sec-revs" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-3.5">
          <h2 id="sec-revs" className="text-lg font-semibold">
            Reviews ({reviews.length})
          </h2>
          {reviews.length === 0 ? (
            <div className="mv-card p-6 text-xs" style={{ color: "var(--muted)" }}>
              No reviews written for {movie.title} yet. Be the first to share your thoughts.
            </div>
          ) : (
            reviews.map((r) => {
              const hidden = r.containsSpoilers && !revealedSpoilers.has(r.id);
              return (
                <article key={r.id} className="mv-card p-5">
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
                  <h3 className="mt-2 text-sm font-semibold">{r.headline}</h3>
                  {hidden ? (
                    <div
                      className="mt-2.5 rounded-xl p-3 flex items-center justify-between gap-2"
                      style={{ background: "var(--raised)" }}
                    >
                      <span className="text-xs" style={{ color: "var(--muted)" }}>
                        This review contains plot spoilers.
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
                    <p className="mt-1.5 mb-0 text-xs sm:text-sm leading-relaxed" style={{ color: "var(--ink-2)" }}>
                      {r.body}
                    </p>
                  )}
                </article>
              );
            })
          )}
        </div>

        <div className="lg:col-span-5">
          <form onSubmit={submitReview} className="mv-card p-5 space-y-3.5">
            <h3 className="text-sm font-semibold">Write a Review</h3>
            <div>
              <label htmlFor="mv-rev-score" className="mb-1 block text-xs font-medium">
                Your rating
              </label>
              <select
                id="mv-rev-score"
                value={revHalf}
                onChange={(e) => setRevHalf(Number(e.target.value))}
                className="mv-select font-mono-num"
              >
                {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((h) => (
                  <option key={h} value={h}>
                    {(h / 2).toFixed(1)} ★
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
                placeholder="A concise takeaway…"
                className="mv-input"
              />
            </div>
            <div>
              <label htmlFor="mv-rev-b" className="mb-1 block text-xs font-medium">
                Review
              </label>
              <textarea
                id="mv-rev-b"
                required
                minLength={12}
                rows={3}
                value={revBody}
                onChange={(e) => setRevBody(e.target.value)}
                placeholder="Share your thoughts on direction, performances, and story…"
                className="mv-textarea"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={revSpoilers}
                onChange={(e) => setRevSpoilers(e.target.checked)}
              />
              <span>Contains spoilers</span>
            </label>
            <button type="submit" disabled={savingRev} className="mv-btn mv-btn-primary w-full">
              {user ? "Publish Review" : "Sign In to Publish"}
            </button>
          </form>
        </div>
      </section>

      {/* 5. More Like This */}
      {movie.similar.length > 0 && (
        <section aria-labelledby="sec-sim" className="space-y-4">
          <h2 id="sec-sim" className="text-lg font-semibold">
            More Like This
          </h2>
          <PosterShelf items={movie.similar.slice(0, 6).map((m) => ({ movie: m }))} />
        </section>
      )}
    </div>
  );
}
