import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Bell, Bookmark, Play, Plus, Sparkles, Star } from "lucide-react";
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

const ORIGIN_FILTERS: readonly { code: string; label: string }[] = [
  { code: "", label: "Worldwide" },
  { code: "en", label: "English" },
  { code: "yo", label: "Nigerian / Yoruba" },
  { code: "ko", label: "Korean" },
  { code: "ja", label: "Japanese" },
  { code: "hi", label: "Indian / Hindi" },
  { code: "fr", label: "French" },
  { code: "es", label: "Spanish" },
] as const;

export function DiscoverPage() {
  const {
    user,
    region,
    watchlistSet,
    alertSet,
    toggleWatchlist,
    toggleFilmAlert,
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
  const [topRated, setTopRated] = useState<MovieSummary[]>([]);
  const [collections, setCollections] = useState<EditorialCollection[]>([]);
  const [tasteRecs, setTasteRecs] = useState<TasteRecommendation[]>([]);

  // Live Global Drops state
  const [dropTab, setDropTab] = useState<"dropped" | "soon">("dropped");
  const [dropLang, setDropLang] = useState<string>("");
  const [justDropped, setJustDropped] = useState<MovieSummary[]>([]);
  const [droppingSoon, setDroppingSoon] = useState<MovieSummary[]>([]);
  const [todayIso, setTodayIso] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [dropsState, setDropsState] = useState<"idle" | "loading" | "ready" | "error">("idle");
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
    let alive = true;
    setDropsState("loading");
    api
      .drops(region, dropLang || undefined)
      .then((res) => {
        if (!alive) return;
        setTodayIso(res.todayIso);
        setJustDropped(res.justDropped);
        setDroppingSoon(res.droppingSoon);
        setDropsState("ready");
      })
      .catch(() => {
        if (alive) setDropsState("error");
      });
    return () => {
      alive = false;
    };
  }, [region, dropLang]);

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
  const activeIsUpcoming = Boolean(active?.releaseDate && active.releaseDate > todayIso);

  const playActiveTrailer = async (movie: MovieSummary) => {
    setOpeningTrailer(true);
    try {
      const res = await api.movieDetail(movie.id, region);
      if (res.movie.trailer) {
        setTrailerModal({ title: movie.title, video: res.movie.trailer });
      } else {
        toast("No official trailer uploaded yet for this title");
      }
    } catch {
      toast("Could not load trailer", "error");
    } finally {
      setOpeningTrailer(false);
    }
  };

  const activeDrops = dropTab === "dropped" ? justDropped : droppingSoon;

  const formatDropDate = (d: string | null) => {
    if (!d) return "New";
    if (d === todayIso) return "Drops today";
    const parsed = new Date(`${d}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime())) return d;
    return parsed.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  };

  return (
    <div className="space-y-11 sm:space-y-13">
      {/* 1. Widescreen Feature Cinema Stage */}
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
                <span className="mv-backdrop-tag">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ background: activeIsUpcoming ? "#FBBF24" : "#34D399" }}
                    aria-hidden="true"
                  />
                  <span>{activeIsUpcoming ? `Coming to ${regionLabel}` : `Featured in ${regionLabel}`}</span>
                </span>
                <span className="font-mono-num text-slate-200/90">
                  {active.releaseYear || "2026"}
                </span>
                {active.genreIds.slice(0, 2).map((gid) =>
                  GENRE_BY_ID[gid] ? (
                    <span key={gid} className="text-slate-300">
                      · {GENRE_BY_ID[gid]}
                    </span>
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
                    backdropFilter: "blur(10px)",
                  }}
                >
                  <span>Watch Options</span>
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

                {activeIsUpcoming ? (
                  <button
                    type="button"
                    onClick={() => void toggleFilmAlert(active)}
                    aria-pressed={alertSet.has(active.id)}
                    className="hidden sm:inline-flex items-center gap-1.5 rounded-full px-3.5 h-9.5 text-[13px] font-medium cursor-pointer"
                    style={{
                      background: alertSet.has(active.id)
                        ? "rgba(52, 211, 153, 0.28)"
                        : "rgba(15, 20, 25, 0.65)",
                      color: "#FFFFFF",
                      border: "1px solid rgba(255, 255, 255, 0.2)",
                    }}
                  >
                    <Bell
                      size={12}
                      fill={alertSet.has(active.id) ? "currentColor" : "none"}
                      aria-hidden="true"
                    />
                    <span>{alertSet.has(active.id) ? "Alert Active" : "Notify Me"}</span>
                  </button>
                ) : (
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
                )}
              </div>
            </div>

            {/* Desktop Sleek Selection Strip / Mobile Clean 28x28 Touch Dots */}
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
                          ? "1px solid rgba(255,255,255,0.36)"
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

      {/* 2. Just Dropped & Coming Soon Worldwide (Any Country, Any Language, Live Drops) */}
      {dropsState !== "idle" && (
        <section aria-labelledby="sec-drops" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="sec-drops" className="text-lg sm:text-xl font-semibold">
                {dropTab === "dropped" ? "Just Dropped & Out Now" : "Dropping Soon"}
              </h2>
              <p className="mt-0.5 mb-0 text-xs" style={{ color: "var(--muted)" }}>
                Live releases from every cinema market — tap the bell on any upcoming film to get notified
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="mv-seg" role="group" aria-label="Release window">
                <button
                  type="button"
                  aria-pressed={dropTab === "dropped"}
                  onClick={() => setDropTab("dropped")}
                >
                  Out Now
                </button>
                <button
                  type="button"
                  aria-pressed={dropTab === "soon"}
                  onClick={() => setDropTab("soon")}
                >
                  Coming Soon
                </button>
              </div>
              <Link
                to={`/explore?releaseWindow=${dropTab === "dropped" ? "today" : "upcoming"}${dropLang ? `&language=${dropLang}` : ""}`}
                className="inline-flex items-center gap-1 text-xs font-medium no-underline hover:underline shrink-0"
                style={{ color: "var(--muted)" }}
              >
                <span>See all</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* World Cinema Origin Filter Bar */}
          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-1"
            role="group"
            aria-label="Filter drops by cinema language"
            style={{ scrollbarWidth: "none" }}
          >
            {ORIGIN_FILTERS.map((orig) => {
              const on = dropLang === orig.code;
              return (
                <button
                  key={orig.label}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setDropLang(orig.code)}
                  className="mv-btn mv-btn-sm"
                  style={{
                    background: on ? "var(--brand)" : "var(--surface)",
                    color: on ? "var(--on-brand)" : "var(--ink-2)",
                    borderColor: on ? "var(--brand)" : "var(--line)",
                  }}
                >
                  {orig.label}
                </button>
              );
            })}
          </div>

          {dropsState === "loading" ? (
            <div className="mv-film-grid" aria-busy="true" aria-label="Loading releases">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="aspect-[2/3] rounded-xl bg-[var(--raised)] animate-pulse" />
              ))}
            </div>
          ) : activeDrops.length > 0 ? (
            <PosterShelf
              items={activeDrops.slice(0, 6).map((movie) => ({
                movie,
                releaseBadge: formatDropDate(movie.releaseDate),
              }))}
            />
          ) : (
            <div
              className="rounded-2xl px-6 py-10 text-center"
              style={{ background: "var(--raised)", border: "1px solid var(--line)" }}
              role="status"
            >
              <p className="m-0 text-sm font-medium" style={{ color: "var(--ink)" }}>
                {dropsState === "error"
                  ? "Release data is temporarily unavailable."
                  : dropTab === "dropped"
                    ? "No recent releases in this language yet."
                    : "No announced releases in this language yet."}
              </p>
              <p className="mt-1 mb-0 text-xs" style={{ color: "var(--muted)" }}>
                {dropsState === "error"
                  ? "Try again in a moment, or browse the full catalogue."
                  : "Switch language or window, or follow films with Notify Me to hear the moment they drop."}
              </p>
            </div>
          )}
        </section>
      )}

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
        <div className="mv-card px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs sm:text-sm" style={{ color: "var(--ink-2)" }}>
            <strong style={{ color: "var(--ink)" }}>Track releases &amp; build your film diary.</strong>{" "}
            Get notified when movies drop in {regionLabel} and unlock tailored recommendations.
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

      {/* 4. Trending Worldwide */}
      {trending.length > 0 && (
        <section aria-labelledby="sec-trending" className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="sec-trending" className="text-lg sm:text-xl font-semibold">
              Trending Worldwide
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

      {/* 5. Curated Editorial Collections (100% Real HD Cinema Photography) */}
      {collections.length > 0 && (
        <section aria-labelledby="sec-collections" className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <h2 id="sec-collections" className="text-lg sm:text-xl font-semibold">
                Curated Collections
              </h2>
              <p className="mt-0.5 mb-0 text-xs" style={{ color: "var(--muted)" }}>
                Hand-picked programs across Nigerian &amp; West African cinema, speculative sci-fi, and festival winners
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
              const lead = col.movies.find((m) => m.backdropPath) || col.movies[0];
              const bg = lead ? tmdbImg(lead.backdropPath || lead.posterPath, "w780") : null;
              return (
                <Link
                  key={col.slug}
                  to={`/collections#${col.slug}`}
                  className="cinema-stage group block no-underline"
                  style={{ minHeight: 204 }}
                >
                  {bg && (
                    <img
                      src={bg}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 h-full w-full object-cover opacity-60 transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  )}
                  <div
                    className="relative z-10 flex h-full min-h-[204px] flex-col justify-end p-5 sm:p-6"
                    style={{
                      background:
                        "linear-gradient(180deg, rgba(9,11,16,0.12) 0%, rgba(9,11,16,0.88) 100%)",
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <span className="mv-backdrop-tag">{col.accentTag}</span>
                      <span className="text-xs font-mono-num text-slate-300">
                        {col.movies.length} films
                      </span>
                    </div>
                    <h3 className="mt-2 text-lg sm:text-xl font-semibold text-white">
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

      {/* 6. Essential All-Time Canon */}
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
