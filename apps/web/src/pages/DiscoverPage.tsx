import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Bookmark,
  Globe,
  Grid,
  List as ListIcon,
  PanelRightOpen,
  Play,
  Plus,
  Sparkles,
} from "lucide-react";
import {
  GENRE_BY_ID,
  REGIONS,
  type EditorialCollection,
  type MovieSummary,
  type TasteRecommendation,
} from "@movieverse/shared";
import { api, tmdbImg } from "../lib/api";
import { useSession } from "../context/SessionContext";
import { CatalogCollection, type EnrichedMovieItem } from "../components/FilmCard";

/** Precision SVG Circular Score Gauge */
function ScoreRing({ score }: { score: number }) {
  const pct = Math.min(100, Math.max(0, Math.round(score * 10)));
  const r = 18;
  const c = 2 * Math.PI * r;
  const dash = (pct / 100) * c;
  return (
    <div className="relative inline-grid h-12 w-12 place-items-center shrink-0">
      <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r={r} fill="rgba(15,23,42,0.7)" stroke="rgba(148,163,184,0.25)" strokeWidth="3.2" />
        <circle
          cx="24"
          cy="24"
          r={r}
          fill="none"
          stroke={score >= 7.5 ? "#34D399" : "#60A5FA"}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeDasharray={`${dash.toFixed(1)} ${c.toFixed(1)}`}
          transform="rotate(-90 24 24)"
        />
      </svg>
      <span className="absolute font-mono-num text-xs font-bold text-white">
        {score > 0 ? score.toFixed(1) : "NR"}
      </span>
    </div>
  );
}

type BoardTab = "recommended" | "trending" | "theatres" | "canon";

export function DiscoverPage() {
  const {
    user,
    region,
    viewMode,
    setViewMode,
    watchlistSet,
    diaryRatings,
    toggleWatchlist,
    setLogModalMovie,
    setInspectorMovieId,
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
  const [boardTab, setBoardTab] = useState<BoardTab>("trending");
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
        if (alive) toast("Could not load catalog telemetry", "error");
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
      if (boardTab === "recommended") setBoardTab("trending");
      return;
    }
    let alive = true;
    api
      .taste()
      .then((res) => {
        if (!alive) return;
        setTasteRecs(res.recommendations);
        if (res.recommendations.length > 0) setBoardTab("recommended");
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [user]);

  const active = spotlight[spotIdx] || spotlight[0] || null;
  const regionLabel = REGIONS.find((r) => r.code === region)?.name || region;
  const diaryCount = Object.keys(diaryRatings).length;
  const highestScore = Math.max(
    0,
    ...[...trending, ...topRated].map((m) => m.voteAverage || 0)
  );

  const playActiveTrailer = async (movie: MovieSummary) => {
    setOpeningTrailer(true);
    try {
      const res = await api.movieDetail(movie.id, region);
      if (res.movie.trailer) {
        setTrailerModal({ title: movie.title, video: res.movie.trailer });
      } else {
        toast("No official YouTube trailer indexed for this title yet");
      }
    } catch {
      toast("Could not fetch trailer metadata", "error");
    } finally {
      setOpeningTrailer(false);
    }
  };

  const activeTabItems: EnrichedMovieItem[] =
    boardTab === "recommended" && tasteRecs.length > 0
      ? tasteRecs.map((r) => ({
          movie: r.movie,
          matchScore: r.matchScore,
          reasons: r.reasons,
        }))
      : boardTab === "theatres"
        ? nowPlaying.map((movie) => ({ movie }))
        : boardTab === "canon"
          ? topRated.map((movie) => ({ movie }))
          : trending.map((movie) => ({ movie }));

  return (
    <div className="space-y-5">
      {/* 1. Executive Board Header (Beacon / Enuona Precision Cadence) */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="h-display text-2xl sm:text-[28px]">
            Cinema Intelligence · {regionLabel} ({region})
          </h1>
          <p className="mt-1 text-xs sm:text-[13.5px]" style={{ color: "var(--muted)" }}>
            Edge-cached TMDB catalog, 6-territory SVOD availability radar, and cosine-similarity taste vectors.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to="/radar" className="mv-btn">
            <Globe size={14} aria-hidden="true" />
            <span>6-Region Radar</span>
          </Link>
          {user ? (
            <Link to="/taste" className="mv-btn mv-btn-primary">
              <Activity size={14} aria-hidden="true" />
              <span>Taste Vector Lab</span>
            </Link>
          ) : (
            <button
              type="button"
              disabled={busyAuth}
              onClick={() => void launchDemo()}
              className="mv-btn mv-btn-primary"
            >
              <Sparkles size={14} aria-hidden="true" />
              <span>Open Demo Workspace</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. 5-Card Enterprise Telemetry KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="mv-card p-3.5">
          <div className="text-xs font-medium" style={{ color: "var(--muted)" }}>
            Active Territory
          </div>
          <div className="mt-1 font-mono-num text-xl font-bold" style={{ color: "var(--up)" }}>
            {region} · Live
          </div>
          <div className="mt-0.5 text-[11px]" style={{ color: "var(--muted)" }}>
            {regionLabel} SVOD &amp; Cinema
          </div>
        </div>

        <div className="mv-card p-3.5">
          <div className="text-xs font-medium" style={{ color: "var(--muted)" }}>
            Titles in Window
          </div>
          <div className="mt-1 font-mono-num text-xl font-bold">
            {trending.length + nowPlaying.length || 30}
          </div>
          <div className="mt-0.5 text-[11px]" style={{ color: "var(--muted)" }}>
            Trending &amp; theatrical cycle
          </div>
        </div>

        <div className="mv-card p-3.5">
          <div className="text-xs font-medium" style={{ color: "var(--muted)" }}>
            Peak Consensus
          </div>
          <div className="mt-1 font-mono-num text-xl font-bold">
            {highestScore ? `${highestScore.toFixed(1)} / 10` : "8.5 / 10"}
          </div>
          <div className="mt-0.5 text-[11px]" style={{ color: "var(--muted)" }}>
            Verified audience index
          </div>
        </div>

        <div className="mv-card p-3.5">
          <div className="text-xs font-medium" style={{ color: "var(--muted)" }}>
            Screenings Logged
          </div>
          <div className="mt-1 font-mono-num text-xl font-bold">
            {user ? diaryCount : "Demo Ready"}
          </div>
          <div className="mt-0.5 text-[11px]" style={{ color: "var(--muted)" }}>
            {user ? "Half-star diary entries" : "1-click sandbox available"}
          </div>
        </div>

        <div className="mv-card p-3.5 col-span-2 sm:col-span-1">
          <div className="text-xs font-medium" style={{ color: "var(--muted)" }}>
            Watchlist Queue
          </div>
          <div className="mt-1 font-mono-num text-xl font-bold">
            {watchlistSet.size}
          </div>
          <div className="mt-0.5 text-[11px]" style={{ color: "var(--muted)" }}>
            Saved across territories
          </div>
        </div>
      </div>

      {/* 3. Widescreen Obsidian Cinema Stage (.cinema-stage — Dark Island in Both Light & Dark Modes) */}
      {active ? (
        <section aria-label="Featured Cinema Stage" className="cinema-stage">
          {tmdbImg(active.backdropPath || active.posterPath, "w1280") && (
            <img
              src={tmdbImg(active.backdropPath || active.posterPath, "w1280")!}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover object-center opacity-75"
            />
          )}
          <div className="cinema-stage-scrim relative z-10 p-5 sm:p-7 lg:p-8">
            <div className="max-w-2xl space-y-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono-num text-[11px] font-semibold"
                  style={{
                    background: "rgba(37, 87, 214, 0.32)",
                    color: "#BFDBFE",
                    border: "1px solid rgba(96, 165, 250, 0.4)",
                  }}
                >
                  STAGE 0{spotIdx + 1} / 0{spotlight.length}
                </span>
                <span
                  className="rounded-md px-2.5 py-1 font-mono-num text-[11px] font-medium"
                  style={{
                    background: "rgba(15, 23, 42, 0.78)",
                    color: "#CBD5E1",
                    border: "1px solid rgba(148, 163, 184, 0.25)",
                  }}
                >
                  {active.releaseYear || "2026"} · {regionLabel} Window
                </span>
                {active.genreIds.slice(0, 3).map((gid) =>
                  GENRE_BY_ID[gid] ? (
                    <span
                      key={gid}
                      className="rounded-md px-2 py-1 text-[11px] font-medium"
                      style={{
                        background: "rgba(15, 23, 42, 0.78)",
                        color: "#E2E8F0",
                        border: "1px solid rgba(148, 163, 184, 0.22)",
                      }}
                    >
                      {GENRE_BY_ID[gid]}
                    </span>
                  ) : null
                )}
              </div>

              <div className="flex items-center gap-3.5">
                <ScoreRing score={active.voteAverage} />
                <h2
                  className="h-display text-white"
                  style={{ fontSize: "clamp(26px, 3.6vw, 42px)" }}
                >
                  {active.title}
                </h2>
              </div>

              <p
                className="text-xs sm:text-[14px] leading-relaxed line-clamp-3"
                style={{ color: "#CBD5E1" }}
              >
                {active.overview}
              </p>

              <div className="pt-1 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={openingTrailer}
                  onClick={() => void playActiveTrailer(active)}
                  className="inline-flex items-center gap-2 rounded-lg px-4 h-9 text-xs font-semibold cursor-pointer border-0"
                  style={{ background: "#2557D6", color: "#FFFFFF" }}
                >
                  <Play size={13} fill="currentColor" aria-hidden="true" />
                  <span>Watch Trailer</span>
                </button>

                <Link
                  to={`/movie/${active.id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3.5 h-9 text-xs font-semibold no-underline"
                  style={{
                    background: "rgba(255,255,255,0.12)",
                    color: "#FFFFFF",
                    border: "1px solid rgba(255,255,255,0.22)",
                  }}
                >
                  <span>Full Dossier</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </Link>

                <button
                  type="button"
                  onClick={() => setInspectorMovieId(active.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 h-9 text-xs font-medium cursor-pointer"
                  style={{
                    background: "rgba(15,23,42,0.78)",
                    color: "#E2E8F0",
                    border: "1px solid rgba(148,163,184,0.28)",
                  }}
                >
                  <PanelRightOpen size={13} aria-hidden="true" />
                  <span>Quick Inspect</span>
                </button>

                <button
                  type="button"
                  onClick={() => (user ? setLogModalMovie(active) : setAuthModal("login"))}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 h-9 text-xs font-medium cursor-pointer"
                  style={{
                    background: "rgba(15,23,42,0.78)",
                    color: "#E2E8F0",
                    border: "1px solid rgba(148,163,184,0.28)",
                  }}
                >
                  <Plus size={13} aria-hidden="true" />
                  <span>Log</span>
                </button>

                <button
                  type="button"
                  onClick={() => void toggleWatchlist(active)}
                  aria-pressed={watchlistSet.has(active.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 h-9 text-xs font-medium cursor-pointer"
                  style={{
                    background: watchlistSet.has(active.id)
                      ? "rgba(37,87,214,0.38)"
                      : "rgba(15,23,42,0.78)",
                    color: "#FFFFFF",
                    border: "1px solid rgba(148,163,184,0.28)",
                  }}
                >
                  <Bookmark
                    size={13}
                    fill={watchlistSet.has(active.id) ? "currentColor" : "none"}
                    aria-hidden="true"
                  />
                  <span>{watchlistSet.has(active.id) ? "Saved" : "Watchlist"}</span>
                </button>
              </div>
            </div>

            {/* 5-Slot Interactive Filmstrip Dock */}
            <div
              className="mt-6 pt-4 grid grid-cols-2 sm:grid-cols-5 gap-2"
              style={{ borderTop: "1px solid rgba(148,163,184,0.18)" }}
              role="tablist"
              aria-label="Cinema stage selections"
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
                    className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left cursor-pointer transition-colors"
                    style={{
                      background: selected ? "rgba(37, 87, 214, 0.34)" : "rgba(15, 23, 42, 0.72)",
                      border: selected
                        ? "1px solid rgba(96, 165, 250, 0.65)"
                        : "1px solid rgba(148, 163, 184, 0.18)",
                      color: "#F8FAFC",
                    }}
                  >
                    <span className="font-mono-num text-[11px] font-bold" style={{ color: selected ? "#93C5FD" : "#94A3B8" }}>
                      0{idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold truncate">{s.title}</div>
                      <div className="font-mono-num text-[10.5px]" style={{ color: "#94A3B8" }}>
                        {s.releaseYear || "—"} · ★ {s.voteAverage.toFixed(1)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      ) : loading ? (
        <div className="mv-card h-[340px] animate-pulse" aria-label="Loading cinema stage" />
      ) : null}

      {/* 4. Interactive Workspace Board (Segmented Feed Tabs + Matrix/Table Switch) */}
      <section aria-label="Catalog board" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="mv-seg overflow-x-auto max-w-full" role="tablist" aria-label="Catalog feed">
            {user && tasteRecs.length > 0 && (
              <button
                type="button"
                role="tab"
                aria-selected={boardTab === "recommended"}
                onClick={() => setBoardTab("recommended")}
              >
                Taste Matches ({tasteRecs.length})
              </button>
            )}
            <button
              type="button"
              role="tab"
              aria-selected={boardTab === "trending"}
              onClick={() => setBoardTab("trending")}
            >
              Trending ({trending.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={boardTab === "theatres"}
              onClick={() => setBoardTab("theatres")}
            >
              In Theatres ({nowPlaying.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={boardTab === "canon"}
              onClick={() => setBoardTab("canon")}
            >
              Top Canon ({topRated.length})
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="sm:hidden mv-seg" role="group" aria-label="Mobile layout switch">
              <button
                type="button"
                aria-pressed={viewMode === "grid"}
                onClick={() => setViewMode("grid")}
              >
                <Grid size={13} aria-hidden="true" />
                <span>Matrix</span>
              </button>
              <button
                type="button"
                aria-pressed={viewMode === "table"}
                onClick={() => setViewMode("table")}
              >
                <ListIcon size={13} aria-hidden="true" />
                <span>Table</span>
              </button>
            </div>
            <Link to="/explore" className="mv-btn mv-btn-sm">
              <span>Full Catalog Studio</span>
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>
        </div>

        {activeTabItems.length > 0 && (
          <CatalogCollection items={activeTabItems.slice(0, 12)} mode={viewMode} />
        )}
      </section>

      {/* 5. Repertory Programs & Curated Archives Strip */}
      {collections.length > 0 && (
        <section aria-labelledby="sec-programs" className="pt-2 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="eyebrow-label">Curated Repertory</div>
              <h2 id="sec-programs" className="mt-0.5 text-lg font-bold">
                Thematic film programs
              </h2>
            </div>
            <Link to="/collections" className="mv-btn mv-btn-sm">
              <span>Open All Programs</span>
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
            {collections.map((col) => (
              <Link
                key={col.slug}
                to={`/collections#${col.slug}`}
                className="mv-card p-4 no-underline flex flex-col justify-between hover:border-[var(--line-strong)] transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="mv-mark mv-mark-brand font-mono-num">{col.accentTag}</span>
                    <span className="font-mono-num text-[11px]" style={{ color: "var(--muted)" }}>
                      {col.movies.length} titles
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-sm font-bold">{col.title}</h3>
                  <p className="mt-1 text-xs line-clamp-2" style={{ color: "var(--muted)" }}>
                    {col.subtitle}
                  </p>
                </div>
                <div className="mt-3 pt-2.5 flex flex-wrap gap-1" style={{ borderTop: "1px solid var(--line)" }}>
                  {col.movies.slice(0, 3).map((m) => (
                    <span key={m.id} className="mv-mark text-[10.5px]">
                      {m.title}
                    </span>
                  ))}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
