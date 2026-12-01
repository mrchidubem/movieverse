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
import { api } from "../lib/api";
import { useSession } from "../context/SessionContext";
import { FilmCard } from "../components/FilmCard";
import { PosterArtwork } from "../components/PosterArtwork";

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
        if (alive) toast("Could not load catalog feed", "error");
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
        if (alive) setTasteRecs(res.recommendations.slice(0, 6));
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
        toast("No official YouTube trailer listed for this title yet");
      }
    } catch {
      toast("Could not load trailer metadata", "error");
    } finally {
      setOpeningTrailer(false);
    }
  };

  return (
    <div className="mv-container pt-6">
      {/* 1. Editorial Split Marquee (WCAG AAA Contrast in Both Light & Dark) */}
      {active ? (
        <section aria-label="Featured Cinema Spotlight" className="mb-10">
          <div className="mv-marquee">
            <div className="flex flex-col justify-between p-6 sm:p-8">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mv-chip mv-chip-accent font-mono-num">
                    0{spotIdx + 1} / 0{spotlight.length} · Featured Selection
                  </span>
                  {active.voteAverage > 0 && (
                    <span className="mv-chip mv-chip-gold font-mono-num">
                      <Star size={12} fill="currentColor" aria-hidden="true" />
                      {active.voteAverage.toFixed(1)}
                    </span>
                  )}
                  <span className="mv-chip font-mono-num">
                    {active.releaseYear || "Cinema"} · {regionLabel}
                  </span>
                </div>

                <h1
                  className="mt-4 mb-3 font-serif-editorial font-normal leading-[1.04]"
                  style={{ fontSize: "clamp(32px, 4.2vw, 50px)", color: "var(--ink)" }}
                >
                  {active.title}
                </h1>

                <div className="mb-3 flex flex-wrap gap-1.5">
                  {active.genreIds.slice(0, 3).map((gid) =>
                    GENRE_BY_ID[gid] ? (
                      <Link
                        key={gid}
                        to={`/explore?genre=${gid}`}
                        className="mv-chip no-underline hover:underline"
                      >
                        {GENRE_BY_ID[gid]}
                      </Link>
                    ) : null
                  )}
                </div>

                <p
                  className="m-0 text-sm sm:text-[15px] leading-relaxed line-clamp-4"
                  style={{ color: "var(--ink-2)" }}
                >
                  {active.overview}
                </p>
              </div>

              <div className="mt-6 pt-5" style={{ borderTop: "1px solid var(--line)" }}>
                <div className="flex flex-wrap items-center gap-2.5">
                  <Link to={`/movie/${active.id}`} className="mv-btn mv-btn-primary">
                    <span>Open Dossier</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    disabled={openingTrailer}
                    onClick={() => void playActiveTrailer(active)}
                    className="mv-btn"
                  >
                    <Play size={14} fill="currentColor" aria-hidden="true" />
                    <span>Watch Trailer</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => (user ? setLogModalMovie(active) : setAuthModal("login"))}
                    className="mv-btn"
                  >
                    <Plus size={15} aria-hidden="true" />
                    <span>Log Film</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleWatchlist(active)}
                    aria-pressed={watchlistSet.has(active.id)}
                    className="mv-btn"
                  >
                    <Bookmark
                      size={14}
                      fill={watchlistSet.has(active.id) ? "currentColor" : "none"}
                      aria-hidden="true"
                    />
                    <span>{watchlistSet.has(active.id) ? "In Watchlist" : "Watchlist"}</span>
                  </button>
                </div>

                {/* Calm 5-Film Selector Strip (Replaces 20-dot auto-jumping carousel) */}
                <div
                  className="mt-4 flex flex-wrap gap-1.5"
                  role="tablist"
                  aria-label="Spotlight selections"
                >
                  {spotlight.map((s, i) => (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      aria-selected={spotIdx === i}
                      onClick={() => setSpotIdx(i)}
                      className="rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors"
                      style={{
                        border: "1px solid",
                        borderColor: spotIdx === i ? "var(--accent)" : "var(--line)",
                        background: spotIdx === i ? "var(--accent-soft)" : "var(--raised)",
                        color: spotIdx === i ? "var(--accent-ink)" : "var(--muted)",
                      }}
                    >
                      <span className="font-mono-num mr-1.5">0{i + 1}</span>
                      <span className="truncate max-w-[130px] inline-block align-bottom">
                        {s.title}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <Link
              to={`/movie/${active.id}`}
              className="relative block min-h-[240px]"
              style={{ background: "var(--sunk)" }}
            >
              <PosterArtwork
                path={active.backdropPath || active.posterPath}
                title={active.title}
                year={active.releaseYear}
                director={active.director}
                aspect="backdrop"
                eager
                className="h-full"
              />
            </Link>
          </div>
        </section>
      ) : loading ? (
        <div className="mv-card mb-10 h-[360px] animate-pulse" aria-label="Loading spotlight" />
      ) : null}

      {/* 2. Explainable Cosine-Vector Taste Recommendations (or Instant Demo Invitation) */}
      {user && tasteRecs.length > 0 ? (
        <section aria-labelledby="sec-taste" className="mb-12">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <div className="text-xs font-mono-num uppercase tracking-wider" style={{ color: "var(--accent)" }}>
                Explainable Taste Vector · {user.name}
              </div>
              <h2 id="sec-taste" className="m-0 font-serif-editorial text-3xl font-normal">
                Matched to your film diary
              </h2>
            </div>
            <Link to="/journal" className="mv-btn mv-btn-sm">
              <span>Inspect Taste Graph</span>
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>
          <div className="mv-film-grid">
            {tasteRecs.map((rec) => (
              <FilmCard
                key={rec.movie.id}
                movie={rec.movie}
                matchScore={rec.matchScore}
                reasons={rec.reasons}
              />
            ))}
          </div>
        </section>
      ) : !user ? (
        <section
          aria-label="Interactive journal demo"
          className="mv-card mb-12 flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6"
          style={{ background: "var(--raised)" }}
        >
          <div className="max-w-2xl">
            <div className="text-xs font-mono-num uppercase tracking-wider" style={{ color: "var(--accent)" }}>
              Interactive Taste Graph &amp; Diary
            </div>
            <h2 className="mt-1 mb-1 font-serif-editorial text-2xl font-normal">
              See explainable film recommendations, half-star logs, and ranked lists live
            </h2>
            <p className="m-0 text-xs sm:text-sm" style={{ color: "var(--muted)" }}>
              Open an isolated demo workspace pre-loaded with 7 watched films, spoiler-gated reviews, and Letterboxd CSV export — no sign-up required.
            </p>
          </div>
          <button
            type="button"
            disabled={busyAuth}
            onClick={() => void launchDemo()}
            className="mv-btn mv-btn-primary"
          >
            <Sparkles size={15} aria-hidden="true" />
            <span>Open Demo Film Journal</span>
          </button>
        </section>
      ) : null}

      {/* 3. Now Playing & Theatrical Window */}
      {nowPlaying.length > 0 && (
        <section aria-labelledby="sec-now" className="mb-12">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <div className="text-xs font-mono-num uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                Regional Window · {regionLabel}
              </div>
              <h2 id="sec-now" className="m-0 font-serif-editorial text-3xl font-normal">
                In theatres &amp; new releases
              </h2>
            </div>
            <Link to="/calendar" className="mv-btn mv-btn-sm">
              <span>Release Calendar</span>
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>
          <div className="mv-film-grid">
            {nowPlaying.slice(0, 6).map((m) => (
              <FilmCard key={m.id} movie={m} />
            ))}
          </div>
        </section>
      )}

      {/* 4. Editorial Curated Collections */}
      {collections.length > 0 && (
        <section aria-labelledby="sec-archives" className="mb-12">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <div className="text-xs font-mono-num uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                Curatorial Dispatches
              </div>
              <h2 id="sec-archives" className="m-0 font-serif-editorial text-3xl font-normal">
                Editorial collections
              </h2>
            </div>
            <Link to="/collections" className="mv-btn mv-btn-sm">
              <span>All 4 Archives</span>
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {collections.map((col) => (
              <Link
                key={col.slug}
                to={`/collections#${col.slug}`}
                className="mv-card p-5 no-underline transition-colors hover:border-[var(--line-strong)]"
                style={{ color: "var(--ink)" }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="mv-chip mv-chip-accent font-mono-num">{col.accentTag}</span>
                  <span className="text-xs font-mono-num" style={{ color: "var(--muted)" }}>
                    {col.movies.length} films
                  </span>
                </div>
                <h3 className="mt-3 mb-1 font-serif-editorial text-2xl font-normal">{col.title}</h3>
                <p className="m-0 text-xs sm:text-sm line-clamp-2" style={{ color: "var(--muted)" }}>
                  {col.subtitle}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {col.movies.slice(0, 4).map((m) => (
                    <span key={m.id} className="mv-chip text-[11px]">
                      {m.title}
                    </span>
                  ))}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 5. Trending Worldwide */}
      {trending.length > 0 && (
        <section aria-labelledby="sec-trending" className="mb-12">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <div className="text-xs font-mono-num uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                Global Pulse
              </div>
              <h2 id="sec-trending" className="m-0 font-serif-editorial text-3xl font-normal">
                Trending this week
              </h2>
            </div>
            <Link to="/explore" className="mv-btn mv-btn-sm">
              <span>Filter Full Catalog</span>
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>
          <div className="mv-film-grid">
            {trending.slice(0, 12).map((m) => (
              <FilmCard key={m.id} movie={m} />
            ))}
          </div>
        </section>
      )}

      {/* 6. Acclaimed All-Time Canon */}
      {topRated.length > 0 && (
        <section aria-labelledby="sec-canon">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <div className="text-xs font-mono-num uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                Essential Sight &amp; Sound
              </div>
              <h2 id="sec-canon" className="m-0 font-serif-editorial text-3xl font-normal">
                Highest-rated canon
              </h2>
            </div>
            <Link to="/explore?sort=vote_average.desc" className="mv-btn mv-btn-sm">
              <span>Explore Top Rated</span>
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>
          <div className="mv-film-grid">
            {topRated.slice(0, 6).map((m) => (
              <FilmCard key={m.id} movie={m} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
