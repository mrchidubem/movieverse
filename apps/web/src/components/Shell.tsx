import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Bookmark,
  BookOpen,
  Check,
  Compass,
  Film,
  Globe,
  ListOrdered,
  Moon,
  Play,
  Plus,
  Search,
  Settings,
  Sparkles,
  Star,
  Sun,
  X,
} from "lucide-react";
import { REGIONS, type MovieDetail, type MovieSummary } from "@movieverse/shared";
import {
  api,
  cinemaShowtimesUrl,
  formatRuntime,
  providerWatchUrl,
  tmdbImg,
} from "../lib/api";
import { useSession } from "../context/SessionContext";
import { PosterArtwork } from "./PosterArtwork";

/* ============================================================================
 * 1. Slide-Over Quick Preview & Direct "How to Watch" Sheet
 * ============================================================================ */
function FilmInspectorDrawer() {
  const {
    inspectorMovieId,
    setInspectorMovieId,
    region,
    user,
    watchlistSet,
    alertSet,
    toggleWatchlist,
    toggleFilmAlert,
    setLogModalMovie,
    setAuthModal,
    setTrailerModal,
  } = useSession();
  const [detail, setDetail] = useState<MovieDetail | null>(null);
  const [watchRegion, setWatchRegion] = useState(region);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setWatchRegion(region);
  }, [region]);

  useEffect(() => {
    if (!inspectorMovieId) {
      setDetail(null);
      return;
    }
    let alive = true;
    setLoading(true);
    api
      .movieDetail(inspectorMovieId, watchRegion)
      .then((res) => {
        if (alive) setDetail(res.movie);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [inspectorMovieId, watchRegion]);

  if (!inspectorMovieId) return null;

  const activeProviders =
    detail?.providerMatrix.find((pm) => pm.region === watchRegion) || detail?.providers || null;
  const watchableList = [
    ...(activeProviders?.flatrate || []).map((p) => ({ ...p, kind: "Stream" })),
    ...(activeProviders?.free || []).map((p) => ({ ...p, kind: "Free" })),
    ...(activeProviders?.rent || []).slice(0, 2).map((p) => ({ ...p, kind: "Rent" })),
  ];
  const regionName = REGIONS.find((r) => r.code === watchRegion)?.name || watchRegion;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[3px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) setInspectorMovieId(null);
      }}
    >
      <aside
        className="mv-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={detail ? `Film preview: ${detail.title}` : "Film preview"}
      >
        <div
          className="flex items-center justify-between px-5 py-3.5"
          style={{ borderBottom: "1px solid var(--line)" }}
        >
          <span className="text-xs font-medium" style={{ color: "var(--muted)" }}>
            Quick Preview &amp; How to Watch
          </span>
          <button
            type="button"
            onClick={() => setInspectorMovieId(null)}
            className="mv-iconbtn"
            style={{ width: 30, height: 30 }}
            aria-label="Close film preview"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {loading || !detail ? (
            <div className="p-5 space-y-4">
              <div className="aspect-[16/9] rounded-xl bg-[var(--raised)] animate-pulse" />
              <div className="h-6 w-2/3 rounded bg-[var(--raised)] animate-pulse" />
              <div className="h-20 rounded bg-[var(--raised)] animate-pulse" />
            </div>
          ) : (
            <div>
              <div className="relative">
                <PosterArtwork
                  path={detail.backdropPath || detail.posterPath}
                  title={detail.title}
                  year={detail.releaseYear}
                  aspect="backdrop"
                />
                {detail.trailer && (
                  <button
                    type="button"
                    onClick={() => setTrailerModal({ title: detail.title, video: detail.trailer! })}
                    className="mv-btn mv-btn-primary"
                    style={{ position: "absolute", bottom: 14, left: 14 }}
                  >
                    <Play size={13} fill="currentColor" aria-hidden="true" />
                    <span>Play Trailer</span>
                  </button>
                )}
              </div>

              <div className="p-5 space-y-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num" style={{ color: "var(--muted)" }}>
                    <span>{detail.releaseDate || detail.releaseYear || "—"}</span>
                    {detail.runtime ? <span>· {formatRuntime(detail.runtime)}</span> : null}
                    <span className="uppercase">· {detail.originalLanguage}</span>
                    {detail.voteAverage > 0 && (
                      <span className="inline-flex items-center gap-1 font-semibold" style={{ color: "var(--ink)" }}>
                        · <Star size={11} fill="currentColor" style={{ color: "var(--warn)" }} aria-hidden="true" />
                        {detail.voteAverage.toFixed(1)}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-1.5 text-xl font-semibold">{detail.title}</h2>
                  {detail.directors[0] && (
                    <div className="mt-0.5 text-xs" style={{ color: "var(--muted)" }}>
                      Directed by <strong style={{ color: "var(--ink-2)" }}>{detail.directors[0].name}</strong>
                    </div>
                  )}
                </div>

                <p className="m-0 text-xs sm:text-[13.5px] leading-relaxed" style={{ color: "var(--ink-2)" }}>
                  {detail.overview}
                </p>

                {/* Direct How to Watch Now Hub */}
                <div
                  className="rounded-xl p-3.5 space-y-3"
                  style={{ background: "var(--raised)", border: "1px solid var(--line)" }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">Watch in {regionName}</span>
                    <label htmlFor="mv-insp-reg" className="sr-only-clip">
                      Check another country
                    </label>
                    <select
                      id="mv-insp-reg"
                      value={watchRegion}
                      onChange={(e) => setWatchRegion(e.target.value)}
                      className="rounded-full px-2.5 py-1 text-xs font-mono-num"
                      style={{
                        background: "var(--surface)",
                        color: "var(--ink)",
                        border: "1px solid var(--line)",
                      }}
                    >
                      {REGIONS.map((r) => (
                        <option key={r.code} value={r.code}>
                          {r.name} ({r.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  {watchableList.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {watchableList.map((p) => (
                        <a
                          key={`${p.kind}_${p.providerId}`}
                          href={providerWatchUrl(p.providerName, detail.title, activeProviders?.link)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mv-watch-chip"
                        >
                          {p.logoPath ? (
                            <img
                              src={tmdbImg(p.logoPath, "w92")!}
                              alt=""
                              aria-hidden="true"
                              className="h-4.5 w-4.5 rounded-[4px] object-cover"
                            />
                          ) : null}
                          <span>{p.providerName.replace(/ Store$/i, "")}</span>
                          <span className="text-[10.5px]" style={{ color: "var(--muted)" }}>
                            {p.kind}
                          </span>
                          <ArrowUpRight size={11} style={{ color: "var(--muted)" }} aria-hidden="true" />
                        </a>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs" style={{ color: "var(--muted)" }}>
                        {detail.releaseDate && detail.releaseDate > new Date().toISOString().slice(0, 10)
                          ? `Releases ${detail.releaseDate} — turn on Notify Me to hear when it lands in ${regionName}.`
                          : `In cinemas or awaiting digital release in ${regionName}.`}
                      </span>
                      <a
                        href={cinemaShowtimesUrl(detail.title, regionName)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mv-btn mv-btn-sm"
                      >
                        <span>Showtimes</span>
                        <ArrowUpRight size={12} aria-hidden="true" />
                      </a>
                    </div>
                  )}
                </div>

                {/* Release / Streaming Drop Alert Button */}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void toggleFilmAlert(detail)}
                    aria-pressed={alertSet.has(detail.id)}
                    className="mv-btn mv-btn-sm"
                    style={
                      alertSet.has(detail.id)
                        ? {
                            background: "var(--up-soft)",
                            color: "var(--up)",
                            borderColor: "var(--up-line)",
                          }
                        : undefined
                    }
                  >
                    <Bell
                      size={13}
                      fill={alertSet.has(detail.id) ? "currentColor" : "none"}
                      aria-hidden="true"
                    />
                    <span>
                      {alertSet.has(detail.id)
                        ? `Alert active (${watchRegion})`
                        : `Notify me on streaming / release`}
                    </span>
                  </button>
                </div>

                <div className="pt-3 flex flex-wrap gap-2" style={{ borderTop: "1px solid var(--line)" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setInspectorMovieId(null);
                      user ? setLogModalMovie(detail) : setAuthModal("login");
                    }}
                    className="mv-btn mv-btn-primary flex-1"
                  >
                    <Plus size={14} aria-hidden="true" />
                    <span>Log or Rate</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleWatchlist(detail)}
                    aria-pressed={watchlistSet.has(detail.id)}
                    className="mv-btn"
                  >
                    <Bookmark
                      size={14}
                      fill={watchlistSet.has(detail.id) ? "currentColor" : "none"}
                      aria-hidden="true"
                    />
                    <span>{watchlistSet.has(detail.id) ? "Saved" : "Watchlist"}</span>
                  </button>
                  <Link
                    to={`/movie/${detail.id}`}
                    onClick={() => setInspectorMovieId(null)}
                    className="mv-btn w-full"
                  >
                    <span>Open Full Film Page</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

/* ============================================================================
 * 2. Release & Streaming Drop Notification Center (Updates + Settings)
 * ============================================================================ */
function NotificationCenterPopover() {
  const {
    user,
    notifications,
    unreadCount,
    notificationPrefs,
    filmAlerts,
    updateNotificationPrefs,
    markAllNotificationsRead,
    markNotificationRead,
    launchDemo,
    busyAuth,
    setAuthModal,
  } = useSession();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"updates" | "settings">("updates");
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="mv-iconbtn relative"
        style={{ width: 34, height: 34 }}
        aria-label={
          unreadCount > 0
            ? `Release notifications (${unreadCount} unread)`
            : "Release notifications"
        }
        aria-expanded={open}
        title="Release & streaming notifications"
      >
        <Bell size={15} aria-hidden="true" />
        {user && unreadCount > 0 && (
          <span
            className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full"
            style={{ background: "var(--up)", boxShadow: "0 0 0 2px var(--bg)" }}
            aria-hidden="true"
          />
        )}
      </button>

      {open && (
        <div className="mv-popover" role="dialog" aria-label="Release and streaming notifications">
          <div
            className="flex items-center justify-between px-4 py-3"
            style={{ borderBottom: "1px solid var(--line)" }}
          >
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTab("updates")}
                className="rounded-full px-2.5 py-1 text-xs font-medium border-0 cursor-pointer"
                style={{
                  background: tab === "updates" ? "var(--brand-soft)" : "transparent",
                  color: tab === "updates" ? "var(--ink)" : "var(--muted)",
                }}
              >
                Updates {user && unreadCount > 0 ? `(${unreadCount})` : ""}
              </button>
              <button
                type="button"
                onClick={() => setTab("settings")}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium border-0 cursor-pointer"
                style={{
                  background: tab === "settings" ? "var(--brand-soft)" : "transparent",
                  color: tab === "settings" ? "var(--ink)" : "var(--muted)",
                }}
              >
                <Settings size={12} aria-hidden="true" />
                <span>Settings</span>
              </button>
            </div>

            {user && tab === "updates" && unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllNotificationsRead()}
                className="inline-flex items-center gap-1 border-0 bg-transparent text-[11.5px] font-medium cursor-pointer"
                style={{ color: "var(--muted)" }}
              >
                <Check size={12} aria-hidden="true" />
                <span>Mark read</span>
              </button>
            )}
          </div>

          {!user ? (
            <div className="p-5 text-center space-y-3">
              <div className="text-sm font-semibold">Never miss a film drop</div>
              <p className="m-0 text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
                Get notified the day a movie releases in cinemas or arrives on streaming in your country.
              </p>
              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  disabled={busyAuth}
                  onClick={() => {
                    void launchDemo();
                    setOpen(false);
                  }}
                  className="mv-btn mv-btn-sm mv-btn-primary"
                >
                  Open Demo Alerts
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setAuthModal("login");
                  }}
                  className="mv-btn mv-btn-sm"
                >
                  Sign in
                </button>
              </div>
            </div>
          ) : tab === "updates" ? (
            <div className="max-h-[360px] overflow-y-auto divide-y divide-[var(--line)]">
              {notifications.length === 0 ? (
                <div className="p-6 text-center text-xs" style={{ color: "var(--muted)" }}>
                  You&apos;re caught up on new releases and streaming arrivals.
                </div>
              ) : (
                notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      void markNotificationRead(n.id);
                      setOpen(false);
                      navigate(`/movie/${n.movieId}`);
                    }}
                    className="flex w-full items-start gap-3 p-3.5 text-left border-0 cursor-pointer transition-colors hover:bg-[var(--raised)]"
                    style={{
                      background: n.isRead ? "transparent" : "var(--brand-soft)",
                      color: "var(--ink)",
                    }}
                  >
                    <div
                      className="w-9 shrink-0 overflow-hidden rounded-md"
                      style={{ border: "1px solid var(--line)" }}
                    >
                      <PosterArtwork path={n.posterPath} title={n.title} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold truncate">{n.title}</span>
                        {!n.isRead && (
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ background: "var(--up)" }}
                            aria-hidden="true"
                          />
                        )}
                      </div>
                      <p className="mt-0.5 mb-0 text-[11.5px] leading-snug" style={{ color: "var(--muted)" }}>
                        {n.body}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          ) : (
            <div className="p-4 space-y-3.5 text-xs">
              <div className="font-semibold">Notify me when:</div>

              {[
                [
                  "notifyDailyDrops",
                  "New movies drop today",
                  "Major theatrical & digital premieres releasing today",
                  notificationPrefs.notifyDailyDrops,
                ],
                [
                  "notifyStreamingArrivals",
                  "Streaming arrivals in my country",
                  "Films arriving on Netflix, Prime Video, Apple TV, Showmax & more",
                  notificationPrefs.notifyStreamingArrivals,
                ],
                [
                  "notifyWatchlistDrops",
                  "Watchlist releases",
                  "Saved Watchlist films reaching their release date",
                  notificationPrefs.notifyWatchlistDrops,
                ],
                [
                  "browserPushEnabled",
                  "Browser desktop / mobile alerts",
                  "Allow instant browser notification banners",
                  notificationPrefs.browserPushEnabled,
                ],
              ].map(([key, title, sub, checked]) => (
                <label
                  key={String(key)}
                  className="flex items-start justify-between gap-3 cursor-pointer py-1"
                >
                  <div>
                    <div className="font-medium" style={{ color: "var(--ink)" }}>
                      {String(title)}
                    </div>
                    <div className="text-[11px]" style={{ color: "var(--muted)" }}>
                      {String(sub)}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(checked)}
                    onChange={(e) =>
                      void updateNotificationPrefs({
                        [key as string]: e.target.checked,
                      })
                    }
                    className="mt-0.5"
                  />
                </label>
              ))}

              {filmAlerts.length > 0 && (
                <div className="pt-2.5" style={{ borderTop: "1px solid var(--line)" }}>
                  <div className="font-medium mb-1.5" style={{ color: "var(--muted)" }}>
                    Active film alerts ({filmAlerts.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {filmAlerts.slice(0, 5).map((a) => (
                      <Link
                        key={a.movieId}
                        to={`/movie/${a.movieId}`}
                        onClick={() => setOpen(false)}
                        className="mv-mark no-underline"
                      >
                        {a.title} ({a.targetRegion})
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 3. Global Universal Movie Search Palette (Ctrl+K or /)
 *    Searches ANY movie in the world with poster art, language & release status
 * ============================================================================ */
function CommandPalette() {
  const { paletteOpen, setPaletteOpen, launchDemo, toggleTheme, user, setAuthModal } = useSession();
  const [q, setQ] = useState("");
  const [films, setFilms] = useState<MovieSummary[]>([]);
  const [searching, setSearching] = useState(false);
  const [idx, setIdx] = useState(0);
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const todayIso = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    if (!paletteOpen) {
      setQ("");
      setFilms([]);
      setIdx(0);
      return;
    }
    setTimeout(() => inputRef.current?.focus(), 20);
  }, [paletteOpen]);

  useEffect(() => {
    if (!paletteOpen) return;
    const trimmed = q.trim();
    if (trimmed.length < 2) {
      setFilms([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const res = await api.discover({ q: trimmed, page: 1 });
        setFilms(res.results.slice(0, 8));
      } catch {
        setFilms([]);
      } finally {
        setSearching(false);
      }
    }, 150);
    return () => clearTimeout(t);
  }, [q, paletteOpen]);

  if (!paletteOpen) return null;

  const staticCmds = [
    { label: "Discover Featured & Just-Dropped Cinema", hint: "Home", run: () => navigate("/") },
    { label: "Browse Movies Dropping Today & This Week", hint: "New Drops", run: () => navigate("/explore?releaseWindow=today") },
    { label: "Browse Global Cinema by Country & Language", hint: "Catalog", run: () => navigate("/explore") },
    { label: "Where to Watch Across Countries", hint: "Streaming", run: () => navigate("/radar") },
    { label: "Curated Editorial Collections", hint: "Programs", run: () => navigate("/collections") },
    { label: "Upcoming Release Calendar", hint: "Schedule", run: () => navigate("/calendar") },
    { label: "Curated & Ranked Film Lists", hint: "Lists", run: () => navigate("/lists") },
    { label: "Your Film Diary, Watchlist & Taste Profile", hint: "Library", run: () => navigate("/journal") },
    ...(!user
      ? [
          {
            label: "Open 1-Click Demo Profile (Adaeze)",
            hint: "Demo",
            run: () => {
              void launchDemo().then(() => navigate("/taste"));
            },
          },
          { label: "Sign in to your account", hint: "Account", run: () => setAuthModal("login") },
        ]
      : []),
    { label: "Switch Light / Dark Appearance", hint: "Theme", run: () => toggleTheme() },
  ].filter((c) => !q.trim() || c.label.toLowerCase().includes(q.trim().toLowerCase()));

  const totalItems = films.length + staticCmds.length;
  const activeIdx = Math.min(idx, Math.max(0, totalItems - 1));

  const executeAt = (i: number) => {
    setPaletteOpen(false);
    if (i < films.length) {
      navigate(`/movie/${films[i].id}`);
    } else {
      staticCmds[i - films.length]?.run();
    }
  };

  return (
    <div
      className="mv-scrim"
      onClick={(e) => {
        if (e.target === e.currentTarget) setPaletteOpen(false);
      }}
    >
      <div
        className="mv-dialog"
        style={{ maxWidth: 560 }}
        role="dialog"
        aria-modal="true"
        aria-label="Global film search"
      >
        <div
          className="flex items-center gap-2.5 px-4 py-3.5"
          style={{ borderBottom: "1px solid var(--line)" }}
        >
          <Search size={16} style={{ color: "var(--muted)" }} aria-hidden="true" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setIdx((p) => Math.min(totalItems - 1, p + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setIdx((p) => Math.max(0, p - 1));
              } else if (e.key === "Enter" && totalItems > 0) {
                e.preventDefault();
                executeAt(activeIdx);
              }
            }}
            placeholder="Search any movie in the world, any language, or jump…"
            aria-label="Search any movie in the world"
            className="w-full border-0 bg-transparent text-sm focus:outline-none"
            style={{ color: "var(--ink)" }}
          />
          {q.trim().length >= 2 && (
            <button
              type="button"
              onClick={() => {
                const term = q.trim();
                setPaletteOpen(false);
                navigate(`/explore?q=${encodeURIComponent(term)}`);
              }}
              className="mv-btn mv-btn-sm"
            >
              All results
            </button>
          )}
          <button
            type="button"
            onClick={() => setPaletteOpen(false)}
            className="mv-iconbtn"
            style={{ width: 28, height: 28 }}
            aria-label="Close search"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>

        <ul
          role="listbox"
          aria-label="Search results"
          className="m-0 max-h-[410px] list-none overflow-y-auto p-2"
        >
          {films.map((m, i) => {
            const isToday = m.releaseDate === todayIso;
            const isFuture = Boolean(m.releaseDate && m.releaseDate > todayIso);
            return (
              <li key={`f_${m.id}`} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={activeIdx === i}
                  onClick={() => executeAt(i)}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm cursor-pointer border-0"
                  style={{
                    background: activeIdx === i ? "var(--raised)" : "transparent",
                    color: "var(--ink)",
                  }}
                >
                  <div
                    className="w-8 shrink-0 overflow-hidden rounded"
                    style={{ border: "1px solid var(--line)" }}
                  >
                    <PosterArtwork path={m.posterPath} title={m.title} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{m.title}</div>
                    <div className="flex items-center gap-1.5 text-[11.5px] font-mono-num" style={{ color: "var(--muted)" }}>
                      <span>{m.releaseDate || m.releaseYear || "TBA"}</span>
                      <span className="uppercase">· {m.originalLanguage}</span>
                      {isToday && (
                        <span className="font-sans font-semibold" style={{ color: "var(--up)" }}>
                          · Drops today
                        </span>
                      )}
                      {isFuture && (
                        <span className="font-sans" style={{ color: "var(--ink-2)" }}>
                          · Upcoming
                        </span>
                      )}
                    </div>
                  </div>
                  {m.voteAverage > 0 && (
                    <span className="font-mono-num text-xs" style={{ color: "var(--muted)" }}>
                      ★ {m.voteAverage.toFixed(1)}
                    </span>
                  )}
                </button>
              </li>
            );
          })}

          {staticCmds.map((c, j) => {
            const pos = films.length + j;
            return (
              <li key={c.label} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={activeIdx === pos}
                  onClick={() => executeAt(pos)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm cursor-pointer border-0"
                  style={{
                    background: activeIdx === pos ? "var(--raised)" : "transparent",
                    color: "var(--ink)",
                  }}
                >
                  <span>{c.label}</span>
                  <span className="text-xs" style={{ color: "var(--muted)" }}>
                    {c.hint}
                  </span>
                </button>
              </li>
            );
          })}

          {totalItems === 0 && !searching && (
            <li
              role="presentation"
              className="py-8 text-center text-xs"
              style={{ color: "var(--muted)" }}
            >
              No matching films found.
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. Calm Account & 1-Click Demo Modal
 * ============================================================================ */
function AuthDialog() {
  const { authModal, setAuthModal, login, register, launchDemo, busyAuth } = useSession();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  if (!authModal) return null;
  const isReg = authModal === "register";

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isReg) await register(name, email, password);
    else await login(email, password);
  };

  return (
    <div
      className="mv-scrim"
      onClick={(e) => {
        if (e.target === e.currentTarget) setAuthModal(null);
      }}
    >
      <div
        className="mv-dialog"
        style={{ maxWidth: 420 }}
        role="dialog"
        aria-modal="true"
        aria-label={isReg ? "Create MovieVerse account" : "Sign in to MovieVerse"}
      >
        <div
          className="flex items-center justify-between px-5 py-4"
          style={{ borderBottom: "1px solid var(--line)" }}
        >
          <h2 className="text-base font-semibold">
            {isReg ? "Create your account" : "Sign in to MovieVerse"}
          </h2>
          <button
            type="button"
            onClick={() => setAuthModal(null)}
            className="mv-iconbtn"
            style={{ width: 30, height: 30 }}
            aria-label="Close sign in dialog"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        <div className="p-5">
          <div
            className="mb-5 rounded-xl p-4"
            style={{ background: "var(--raised)", border: "1px solid var(--line)" }}
          >
            <div className="text-xs font-semibold">Explore with a pre-filled film diary</div>
            <p className="mt-1 mb-3 text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
              Try a live demo profile with logged films, release notifications, watchlist titles, ranked lists, and taste recommendations.
            </p>
            <button
              type="button"
              disabled={busyAuth}
              onClick={() => void launchDemo()}
              className="mv-btn mv-btn-primary w-full"
            >
              <Sparkles size={14} aria-hidden="true" />
              <span>Open Demo Profile</span>
            </button>
          </div>

          <form onSubmit={onSubmit} className="space-y-3">
            {isReg && (
              <div>
                <label htmlFor="mv-auth-name" className="mb-1 block text-xs font-medium">
                  Name
                </label>
                <input
                  id="mv-auth-name"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Adaeze Okafor"
                  className="mv-input"
                />
              </div>
            )}

            <div>
              <label htmlFor="mv-auth-email" className="mb-1 block text-xs font-medium">
                Email
              </label>
              <input
                id="mv-auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="mv-input"
              />
            </div>

            <div>
              <label htmlFor="mv-auth-pass" className="mb-1 block text-xs font-medium">
                Password {isReg ? "(8+ characters)" : ""}
              </label>
              <input
                id="mv-auth-pass"
                type="password"
                required
                minLength={isReg ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mv-input"
              />
            </div>

            <button type="submit" disabled={busyAuth} className="mv-btn w-full mt-1">
              {isReg ? "Create Account" : "Sign in"}
            </button>
          </form>

          <div className="mt-4 text-center text-xs" style={{ color: "var(--muted)" }}>
            {isReg ? "Already have an account? " : "New to MovieVerse? "}
            <button
              type="button"
              onClick={() => setAuthModal(isReg ? "login" : "register")}
              className="border-0 bg-transparent p-0 font-semibold underline cursor-pointer"
              style={{ color: "var(--ink)" }}
            >
              {isReg ? "Sign in" : "Create account"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 5. Log or Rate Film Modal (0.5 ★ – 5.0 ★ Precision)
 * ============================================================================ */
function LogFilmDialog() {
  const { logModalMovie, setLogModalMovie, refreshLibraryStatus, toast } = useSession();
  const [watchedOn, setWatchedOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [ratingHalf, setRatingHalf] = useState<number>(9);
  const [rewatch, setRewatch] = useState(false);
  const [liked, setLiked] = useState(true);
  const [containsSpoilers, setContainsSpoilers] = useState(false);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  if (!logModalMovie) return null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.logDiary({
        movieId: logModalMovie.id,
        title: logModalMovie.title,
        posterPath: logModalMovie.posterPath,
        backdropPath: logModalMovie.backdropPath,
        releaseYear: logModalMovie.releaseYear,
        runtimeMins: logModalMovie.runtime ?? null,
        genreIds: logModalMovie.genreIds || [],
        director: logModalMovie.director || "",
        watchedOn,
        ratingHalf,
        rewatch,
        liked,
        notes,
        containsSpoilers,
      });
      await refreshLibraryStatus();
      toast(`Logged "${logModalMovie.title}" (${(ratingHalf / 2).toFixed(1)} ★)`);
      setLogModalMovie(null);
      setNotes("");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not save diary entry", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="mv-scrim"
      onClick={(e) => {
        if (e.target === e.currentTarget) setLogModalMovie(null);
      }}
    >
      <div
        className="mv-dialog"
        style={{ maxWidth: 480 }}
        role="dialog"
        aria-modal="true"
        aria-label={`Log ${logModalMovie.title}`}
      >
        <div
          className="flex items-center justify-between px-5 py-4"
          style={{ borderBottom: "1px solid var(--line)" }}
        >
          <div>
            <div className="text-xs" style={{ color: "var(--muted)" }}>
              Add to Film Diary
            </div>
            <h2 className="mt-0.5 text-base font-semibold">{logModalMovie.title}</h2>
          </div>
          <button
            type="button"
            onClick={() => setLogModalMovie(null)}
            className="mv-iconbtn"
            style={{ width: 30, height: 30 }}
            aria-label="Close diary modal"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={submit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="mv-log-date" className="mb-1 block text-xs font-medium">
                Watched on
              </label>
              <input
                id="mv-log-date"
                type="date"
                required
                value={watchedOn}
                onChange={(e) => setWatchedOn(e.target.value)}
                className="mv-input font-mono-num"
              />
            </div>

            <div>
              <span className="mb-1 block text-xs font-medium">
                Rating · <strong className="font-mono-num">{(ratingHalf / 2).toFixed(1)} / 5.0 ★</strong>
              </span>
              <div className="flex flex-wrap gap-1" role="group" aria-label="Half-star rating">
                {[2, 4, 6, 7, 8, 9, 10].map((h) => (
                  <button
                    key={h}
                    type="button"
                    aria-pressed={ratingHalf === h}
                    onClick={() => setRatingHalf(h)}
                    className="mv-btn mv-btn-sm font-mono-num"
                    style={{
                      height: 30,
                      padding: "0 8px",
                      background: ratingHalf === h ? "var(--brand)" : "var(--surface)",
                      color: ratingHalf === h ? "var(--on-brand)" : "var(--ink-2)",
                      borderColor: ratingHalf === h ? "var(--brand)" : "var(--line)",
                    }}
                  >
                    {(h / 2).toFixed(1)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-4 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={rewatch} onChange={(e) => setRewatch(e.target.checked)} />
              <span>Watched before</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={liked} onChange={(e) => setLiked(e.target.checked)} />
              <span>Loved this film</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={containsSpoilers}
                onChange={(e) => setContainsSpoilers(e.target.checked)}
              />
              <span>Contains spoilers</span>
            </label>
          </div>

          <div>
            <label htmlFor="mv-log-notes" className="mb-1 block text-xs font-medium">
              Notes or review (optional)
            </label>
            <textarea
              id="mv-log-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Thoughts on the story, direction, or screening…"
              className="mv-textarea"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setLogModalMovie(null)} className="mv-btn">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="mv-btn mv-btn-primary">
              Save Entry
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ============================================================================
 * 6. Privacy-Enhanced YouTube Screening Player
 * ============================================================================ */
function TrailerLightbox() {
  const { trailerModal, setTrailerModal } = useSession();
  if (!trailerModal) return null;

  return (
    <div
      className="mv-scrim"
      onClick={(e) => {
        if (e.target === e.currentTarget) setTrailerModal(null);
      }}
    >
      <div
        className="mv-dialog"
        style={{ maxWidth: 880 }}
        role="dialog"
        aria-modal="true"
        aria-label={`${trailerModal.title} player`}
      >
        <div
          className="flex items-center justify-between px-4 py-3"
          style={{ borderBottom: "1px solid var(--line)" }}
        >
          <strong className="truncate text-sm">{trailerModal.video.name || trailerModal.title}</strong>
          <button
            type="button"
            onClick={() => setTrailerModal(null)}
            className="mv-iconbtn"
            style={{ width: 30, height: 30 }}
            aria-label="Close player"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
        <div className="aspect-[16/9] w-full bg-black">
          <iframe
            title={`${trailerModal.title} official video`}
            src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(trailerModal.video.key)}?autoplay=1&rel=0`}
            className="h-full w-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 7. Calm Horizon Shell (Sticky Frosted Header + Notification Bell + Mobile Dock)
 * ============================================================================ */
export function Shell({ children }: { children: ReactNode }) {
  const {
    user,
    theme,
    toggleTheme,
    region,
    setRegion,
    launchDemo,
    busyAuth,
    setAuthModal,
    setPaletteOpen,
    toasts,
  } = useSession();
  const location = useLocation();
  const libraryActive =
    location.pathname.startsWith("/journal") ||
    location.pathname.startsWith("/watchlist") ||
    location.pathname.startsWith("/taste");

  return (
    <div className="mv-shell">
      <header className="mv-horizon">
        <div className="mv-horizon-inner">
          {/* Brand Wordmark */}
          <Link
            to="/"
            aria-label="MovieVerse home"
            className="inline-flex items-center gap-2 no-underline shrink-0"
            style={{ color: "var(--ink)" }}
          >
            <span
              className="grid h-7 w-7 place-items-center rounded-lg"
              style={{ background: "var(--brand)", color: "var(--on-brand)" }}
              aria-hidden="true"
            >
              <Film size={14} />
            </span>
            <span
              className={`font-semibold text-[15.5px] tracking-tight ${user ? "" : "hidden min-[400px]:inline"}`}
            >
              MovieVerse
            </span>
          </Link>

          {/* Calm Primary Horizon Links (Desktop >= 961px) */}
          <nav className="mv-nav-links" aria-label="Primary navigation">
            <NavLink to="/" end className="mv-nav-link">
              Discover
            </NavLink>
            <NavLink to="/explore" className="mv-nav-link">
              Browse
            </NavLink>
            <NavLink to="/radar" className="mv-nav-link">
              Where to Watch
            </NavLink>
            <NavLink to="/collections" className="mv-nav-link">
              Collections
            </NavLink>
            <NavLink to="/calendar" className="mv-nav-link">
              Calendar
            </NavLink>
            <NavLink to="/lists" className="mv-nav-link">
              Lists
            </NavLink>
          </nav>

          {/* Right Cluster: Global Search + Country + Notifications + Theme + Library */}
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="flex items-center gap-2 rounded-full px-3 h-8.5 text-left cursor-pointer"
              style={{
                background: "var(--raised)",
                border: "1px solid var(--line)",
                color: "var(--muted)",
              }}
            >
              <Search size={14} aria-hidden="true" />
              <span className="sr-only sm:not-sr-only text-xs pr-2">Search any movie…</span>
              <kbd
                aria-hidden="true"
                className="hidden lg:inline font-mono-num text-[10.5px] rounded-full px-1.5 py-0.5"
                style={{ background: "var(--surface)", border: "1px solid var(--line)" }}
              >
                ⌘K
              </kbd>
            </button>

            <label htmlFor="mv-top-region" className="sr-only-clip">
              Streaming country
            </label>
            {/* Compact country pill: visible label is decorative; the native select overlays it
                for full keyboard, screen-reader, and mobile OS picker support. */}
            <div
              className="relative inline-flex shrink-0 items-center gap-1.5 rounded-full h-8.5 px-2.5 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2"
              style={{
                background: "var(--surface)",
                color: "var(--ink)",
                border: "1px solid var(--line)",
                outlineColor: "var(--ink)",
              }}
              title="Streaming country"
            >
              <Globe size={14} aria-hidden="true" style={{ color: "var(--muted)" }} />
              <span aria-hidden="true" className="font-mono-num text-xs font-semibold">
                {region}
              </span>
              <span aria-hidden="true" className="hidden xl:inline text-xs" style={{ color: "var(--muted)" }}>
                {REGIONS.find((r) => r.code === region)?.name}
              </span>
              <select
                id="mv-top-region"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                style={{ outline: "none" }}
              >
                {REGIONS.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name} ({r.code})
                  </option>
                ))}
              </select>
            </div>

            <NotificationCenterPopover />

            <button
              type="button"
              onClick={toggleTheme}
              className="mv-iconbtn"
              style={{ width: 34, height: 34 }}
              aria-label={
                theme === "dark" ? "Dark mode active, switch to light" : "Light mode active, switch to dark"
              }
              title={theme === "dark" ? "Switch to Light mode" : "Switch to Dark mode"}
            >
              {theme === "dark" ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
            </button>

            {user ? (
              <Link
                to="/journal"
                className="mv-btn mv-btn-sm hidden sm:inline-flex"
                style={{
                  height: 34,
                  background: libraryActive ? "var(--brand)" : "var(--surface)",
                  color: libraryActive ? "var(--on-brand)" : "var(--ink)",
                  borderColor: libraryActive ? "var(--brand)" : "var(--line-strong)",
                }}
              >
                <BookOpen size={13} aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">Library</span>
              </Link>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={busyAuth}
                  onClick={() => void launchDemo()}
                  className="mv-btn mv-btn-primary mv-btn-sm"
                  style={{ height: 34 }}
                >
                  <span>Try Demo</span>
                </button>
                <div className="hidden md:block">
                  <button
                    type="button"
                    onClick={() => setAuthModal("login")}
                    className="mv-btn mv-btn-sm"
                    style={{ height: 34 }}
                  >
                    Sign in
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="mv-work">{children}</main>

      {/* Quiet Editorial Footer (Desktop) */}
      <footer className="hidden md:block" style={{ borderTop: "1px solid var(--line)" }}>
        <div
          className="mx-auto flex max-w-[1320px] items-center justify-between px-7 py-6 text-xs"
          style={{ color: "var(--muted)" }}
        >
          <span>MovieVerse · Global cinema search, live release alerts, streaming guide &amp; film diary.</span>
          <div className="flex items-center gap-5">
            <Link to="/explore?releaseWindow=today" className="no-underline hover:underline" style={{ color: "var(--muted)" }}>
              Dropping Today
            </Link>
            <Link to="/collections" className="no-underline hover:underline" style={{ color: "var(--muted)" }}>
              Collections
            </Link>
            <Link to="/calendar" className="no-underline hover:underline" style={{ color: "var(--muted)" }}>
              Release Calendar
            </Link>
            <Link to="/radar" className="no-underline hover:underline" style={{ color: "var(--muted)" }}>
              Where to Watch
            </Link>
          </div>
        </div>
      </footer>

      {/* Persistent 5-Tab Mobile/Tablet Dock (< 960px) */}
      <nav className="mv-mbar" aria-label="Mobile navigation">
        <NavLink to="/" end>
          <Film size={18} aria-hidden="true" />
          <span>Discover</span>
        </NavLink>
        <NavLink to="/explore">
          <Compass size={18} aria-hidden="true" />
          <span>Browse</span>
        </NavLink>
        <NavLink to="/radar">
          <Globe size={18} aria-hidden="true" />
          <span>Streaming</span>
        </NavLink>
        <NavLink to="/lists">
          <ListOrdered size={18} aria-hidden="true" />
          <span>Lists</span>
        </NavLink>
        <NavLink to="/journal">
          <BookOpen size={18} aria-hidden="true" />
          <span>Library</span>
        </NavLink>
      </nav>

      {/* Calm Floating Toast */}
      <div
        aria-live="polite"
        className="fixed right-4 bottom-20 lg:bottom-5 z-50 flex flex-col gap-2 max-w-[calc(100vw-32px)]"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="rounded-full px-4 py-2 text-xs font-medium shadow-lg"
            style={{
              background: t.tone === "error" ? "var(--down-soft)" : "var(--ink)",
              color: t.tone === "error" ? "var(--down)" : "var(--bg)",
              border: "1px solid var(--line)",
            }}
          >
            {t.text}
          </div>
        ))}
      </div>

      <FilmInspectorDrawer />
      <CommandPalette />
      <AuthDialog />
      <LogFilmDialog />
      <TrailerLightbox />
    </div>
  );
}
