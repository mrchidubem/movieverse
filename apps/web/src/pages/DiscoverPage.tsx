import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Bookmark, Play, Plus, Sparkles, Star } from "lucide-react";
import {
  GENRE_BY_ID,
  REGIONS,
  type EditorialCollection,
  type MovieSummary,
  type TasteRecommendation,
} from "@movieverse/shared";
import { api, tmdbImg } from "../lib/api";
import { useSession } from "../context/SessionContext";
import { PosterShelf } from "../components/FilmCard";

export function DiscoverPage() {
  const {
    user,
    region,
    watchlistSet,
    toggleWatchlist,
    setLogModalMovie,
    setAuthModal,
    setTrailerModal,
    launchDemo,
    busyAuth,
    toast,
  } = useSession();

  const [loading, setLoading] = useState(true);
  const [spotlight, setSpotlight] = useState<MovieSummary[]>([]);
  const [spotIdx, setSpotIdx] = useState(0);
  const [trending, setTrending] = useState<MovieSummary[]>([]);
  const [nowPlaying, setNowPlaying] = useState<MovieSummary[]>([]);
  const [topRated, setTopRated] = useState<MovieSummary[]>([]);
  const [collections, setCollections] = useState<EditorialCollection[]>([]);
  const [tasteRecs, setTasteRecs] = useState<TasteRecommendation[]>([]);
  const [openingTrailer, setOpeningTrailer] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .homeFeed(region)
      .then((res) => {
        if (!alive) return;
        setSpotlight(res.spotlight);
        setSpotIdx(0);
        setTrending(res.trending);
        setNowPlaying(res.nowPlaying);
        setTopRated(res.topRated);
        setCollections(res.collections);
      })
      .catch(() => {
        if (alive) toast("Could not load catalog", "error");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [region, toast]);

  useEffect(() => {
    if (!user) {
      setTasteRecs([]);
      return;
    }
    let alive = true;
    api
      .taste()
      .then((res) => {
        if (alive) setTasteRecs(res.recommendations);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [user]);

  const active = spotlight[spotIdx] || spotlight[0] || null;
  const regionLabel = REGIONS.find((r) => r.code === region)?.name || region;

  const playActiveTrailer = async (movie: MovieSummary) => {
    setOpeningTrailer(true);
    try {
      const res = await api.movieDetail(movie.id, region);
      if (res.movie.trailer) {
        setTrailerModal({ title: movie.title, video: res.movie.trailer });
      } else {
        toast("No official trailer available yet for this title");
      }
    } catch {
      toast("Could not load trailer", "error");
    } finally {
      setOpeningTrailer(false);
    }
  };

  return (
    <div className="space-y-10 sm:space-y-12">
      {/* 1. Direct Widescreen Feature Cinema Stage (Zero Stat Boxes Above) */}
      {active ? (
        <section aria-label="Featured film" className="cinema-stage">
          {tmdbImg(active.backdropPath || active.posterPath, "w1280") && (
            <img
              src={tmdbImg(active.backdropPath || active.posterPath, "w1280")!}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover object-center opacity-75"
            />
          )}

          <div className="cinema-stage-scrim relative z-10 flex min-h-[370px] sm:min-h-[440px] flex-col justify-end p-5 sm:p-8 lg:p-10">
            <div className="max-w-2xl space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                <span className="font-medium text-white">Featured in {regionLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">{active.releaseYear || "2026"}</span>
                {active.genreIds.slice(0, 2).map((gid) =>
                  GENRE_BY_ID[gid] ? (
                    <span key={gid}>· {GENRE_BY_ID[gid]}</span>
                  ) : null
                )}
                {active.voteAverage > 0 && (
                  <span className="inline-flex items-center gap-1 font-mono-num text-amber-300 font-semibold">
                    · <Star size={11} fill="currentColor" aria-hidden="true" />
                    {active.voteAverage.toFixed(1)}
                  </span>
                )}
              </div>

              <h1
                className="h-display text-white"
                style={{ fontSize: "clamp(26px, 4vw, 46px)" }}
              >
                {active.title}
              </h1>

              <p className="m-0 text-xs sm:text-[14.5px] leading-relaxed line-clamp-2 sm:line-clamp-3 text-slate-200/90 max-w-xl">
                {active.overview}
              </p>

              <div className="pt-1.5 flex flex-wrap items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  disabled={openingTrailer}
                  onClick={() => void playActiveTrailer(active)}
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 sm:px-4.5 h-9 sm:h-9.5 text-xs sm:text-[13px] font-semibold cursor-pointer border-0"
                  style={{ background: "#FFFFFF", color: "#0B0D11" }}
                >
                  <Play size={12} fill="currentColor" aria-hidden="true" />
                  <span>Trailer</span>
                </button>

                <Link
                  to={`/movie/${active.id}`}
                  className="inline-flex items-center gap-1 rounded-full px-3.5 sm:px-4 h-9 sm:h-9.5 text-xs sm:text-[13px] font-medium no-underline"
                  style={{
                    background: "rgba(255, 255, 255, 0.14)",
                    color: "#FFFFFF",
                    border: "1px solid rgba(255, 255, 255, 0.22)",
                    backdropFilter: "blur(8px)",
                  }}
                >
                  <span>Details</span>
                  <ArrowRight size={12} aria-hidden="true" />
                </Link>

                <button
                  type="button"
                  onClick={() => void toggleWatchlist(active)}
                  aria-pressed={watchlistSet.has(active.id)}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 sm:px-3.5 h-9 sm:h-9.5 text-xs sm:text-[13px] font-medium cursor-pointer"
                  style={{
                    background: watchlistSet.has(active.id)
                      ? "rgba(255, 255, 255, 0.26)"
                      : "rgba(15, 20, 25, 0.65)",
                    color: "#FFFFFF",
                    border: "1px solid rgba(255, 255, 255, 0.2)",
                  }}
                >
                  <Bookmark
                    size={12}
                    fill={watchlistSet.has(active.id) ? "currentColor" : "none"}
                    aria-hidden="true"
                  />
                  <span>{watchlistSet.has(active.id) ? "Saved" : "Watchlist"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => (user ? setLogModalMovie(active) : setAuthModal("login"))}
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-full px-3.5 h-9.5 text-[13px] font-medium cursor-pointer"
                  style={{
                    background: "rgba(15, 20, 25, 0.65)",
                    color: "#E2E8F0",
                    border: "1px solid rgba(255, 255, 255, 0.2)",
                  }}
                >
                  <Plus size={13} aria-hidden="true" />
                  <span>Log Film</span>
                </button>
              </div>
            </div>

            {/* Desktop Sleek Selection Strip / Mobile Clean Pill Dots */}
            <div className="mt-6 pt-4" style={{ borderTop: "1px solid rgba(255,255,255,0.12)" }}>
              <div
                className="hidden sm:grid sm:grid-cols-5 gap-2.5"
                role="tablist"
                aria-label="Featured films"
              >
                {spotlight.map((s, idx) => {
                  const selected = spotIdx === idx;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setSpotIdx(idx)}
                      className="rounded-xl px-3 py-2 text-left cursor-pointer transition-colors"
                      style={{
                        background: selected ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.04)",
                        border: selected
                          ? "1px solid rgba(255,255,255,0.38)"
                          : "1px solid rgba(255,255,255,0.08)",
                        color: "#FFFFFF",
                      }}
                    >
                      <div className="text-xs font-medium truncate">{s.title}</div>
                      <div className="mt-0.5 text-[11px] font-mono-num text-slate-300/85">
                        {s.releaseYear || "—"}
                        {s.voteAverage > 0 ? ` · ★ ${s.voteAverage.toFixed(1)}` : ""}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div
                className="flex sm:hidden items-center gap-1"
                role="tablist"
                aria-label="Featured films"
              >
                {spotlight.map((s, idx) => {
                  const selected = spotIdx === idx;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-label={`Show ${s.title}`}
                      onClick={() => setSpotIdx(idx)}
                      className="inline-flex items-center justify-center border-0 bg-transparent cursor-pointer p-0"
                      style={{ minWidth: 28, minHeight: 28 }}
                    >
                      <span
                        className="block rounded-full transition-all"
                        style={{
                          width: selected ? 22 : 7,
                          height: 5,
                          background: selected ? "#FFFFFF" : "rgba(255,255,255,0.34)",
                        }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      ) : loading ? (
        <div className="mv-card h-[380px] animate-pulse" aria-label="Loading featured film" />
      ) : null}

      {/* 2. Calm Quick-Discovery Ribbon */}
      <nav
        aria-label="Quick discovery filters"
        className="flex items-center gap-2 overflow-x-auto pb-1"
        style={{ scrollbarWidth: "none" }}
      >
        <Link to="/radar" className="mv-btn mv-btn-sm">
          Streaming in {region}
        </Link>
        <Link to="/explore?genre=878" className="mv-btn mv-btn-sm">
          Science Fiction
        </Link>
        <Link to="/explore?genre=18" className="mv-btn mv-btn-sm">
          Drama
        </Link>
        <Link to="/explore?genre=53" className="mv-btn mv-btn-sm">
          Thrillers
        </Link>
        <Link to="/explore?minRating=8" className="mv-btn mv-btn-sm">
          8.0+ Acclaimed
        </Link>
        <Link to="/calendar" className="mv-btn mv-btn-sm">
          Release Calendar
        </Link>
        <Link to="/collections" className="mv-btn mv-btn-sm">
          Curated Collections
        </Link>
      </nav>

      {/* 3. Personalized Taste Shelf (Or Quiet 1-Line Demo Invitation) */}
      {user && tasteRecs.length > 0 ? (
        <section aria-labelledby="sec-taste-shelf" className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <h2 id="sec-taste-shelf" className="text-lg sm:text-xl font-semibold">
                Picked for Your Taste
              </h2>
              <p className="mt-0.5 mb-0 text-xs" style={{ color: "var(--muted)" }}>
                Matched from your logged ratings, favorite genres, and directors
              </p>
            </div>
            <Link
              to="/taste"
              className="inline-flex items-center gap-1 text-xs font-medium no-underline hover:underline shrink-0"
              style={{ color: "var(--muted)" }}
            >
              <span>Taste profile</span>
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>

          <PosterShelf
            items={tasteRecs.slice(0, 6).map((r) => ({
              movie: r.movie,
              matchScore: r.matchScore,
              reasons: r.reasons,
            }))}
          />
        </section>
      ) : !user ? (
        <div
          className="mv-card px-5 py-4 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="text-xs sm:text-sm" style={{ color: "var(--ink-2)" }}>
            <strong style={{ color: "var(--ink)" }}>Personalize your cinema guide.</strong>{" "}
            Keep a half-star film diary, track watchlists, and unlock tailored recommendations.
          </div>
          <button
            type="button"
            disabled={busyAuth}
            onClick={() => void launchDemo()}
            className="mv-btn mv-btn-sm mv-btn-primary"
          >
            <Sparkles size={13} aria-hidden="true" />
            <span>Open Demo Profile</span>
          </button>
        </div>
      ) : null}

      {/* 4. Trending This Week */}
      {trending.length > 0 && (
        <section aria-labelledby="sec-trending" className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="sec-trending" className="text-lg sm:text-xl font-semibold">
              Trending This Week
            </h2>
            <Link
              to="/explore?sort=popularity.desc"
              className="inline-flex items-center gap-1 text-xs font-medium no-underline hover:underline shrink-0"
              style={{ color: "var(--muted)" }}
            >
              <span>Browse all</span>
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>
          <PosterShelf items={trending.slice(0, 6).map((movie) => ({ movie }))} />
        </section>
      )}

      {/* 5. In Cinemas & Streaming Now */}
      {nowPlaying.length > 0 && (
        <section aria-labelledby="sec-cinemas" className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <h2 id="sec-cinemas" className="text-lg sm:text-xl font-semibold">
                In Cinemas &amp; New Releases
              </h2>
              <p className="mt-0.5 mb-0 text-xs" style={{ color: "var(--muted)" }}>
                Current theatrical and digital windows in {regionLabel}
              </p>
            </div>
            <Link
              to="/calendar"
              className="inline-flex items-center gap-1 text-xs font-medium no-underline hover:underline shrink-0"
              style={{ color: "var(--muted)" }}
            >
              <span>Full calendar</span>
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>
          <PosterShelf items={nowPlaying.slice(0, 6).map((movie) => ({ movie }))} />
        </section>
      )}

      {/* 6. Curated Editorial Collections (Photographic Cinema Cards) */}
      {collections.length > 0 && (
        <section aria-labelledby="sec-collections" className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <h2 id="sec-collections" className="text-lg sm:text-xl font-semibold">
                Curated Collections
              </h2>
              <p className="mt-0.5 mb-0 text-xs" style={{ color: "var(--muted)" }}>
                Hand-picked programs across West African cinema, speculative sci-fi, and festival winners
              </p>
            </div>
            <Link
              to="/collections"
              className="inline-flex items-center gap-1 text-xs font-medium no-underline hover:underline shrink-0"
              style={{ color: "var(--muted)" }}
            >
              <span>All collections</span>
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {collections.slice(0, 4).map((col) => {
              const lead = col.movies[0];
              const bg = lead ? tmdbImg(lead.backdropPath || lead.posterPath, "w780") : null;
              return (
                <Link
                  key={col.slug}
                  to={`/collections#${col.slug}`}
                  className="cinema-stage group block no-underline"
                  style={{ minHeight: 196 }}
                >
                  {bg && (
                    <img
                      src={bg}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 h-full w-full object-cover opacity-55 transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  )}
                  <div
                    className="relative z-10 flex h-full min-h-[196px] flex-col justify-end p-5 sm:p-6"
                    style={{
                      background:
                        "linear-gradient(180deg, rgba(9,11,16,0.18) 0%, rgba(9,11,16,0.88) 100%)",
                    }}
                  >
                    <div className="text-[11px] font-medium text-slate-300">
                      {col.accentTag} · {col.movies.length} films
                    </div>
                    <h3 className="mt-1 text-lg sm:text-xl font-semibold text-white">
                      {col.title}
                    </h3>
                    <p className="mt-1 mb-0 text-xs text-slate-300 line-clamp-2 max-w-lg">
                      {col.subtitle}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* 7. Highest-Rated Essential Canon */}
      {topRated.length > 0 && (
        <section aria-labelledby="sec-canon" className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="sec-canon" className="text-lg sm:text-xl font-semibold">
              Essential All-Time Canon
            </h2>
            <Link
              to="/explore?sort=vote_average.desc"
              className="inline-flex items-center gap-1 text-xs font-medium no-underline hover:underline shrink-0"
              style={{ color: "var(--muted)" }}
            >
              <span>Explore top rated</span>
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>
          <PosterShelf items={topRated.slice(0, 6).map((movie) => ({ movie }))} />
        </section>
      )}
    </div>
  );
}
