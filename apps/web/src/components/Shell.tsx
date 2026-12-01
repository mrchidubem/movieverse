import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Bookmark,
  BookOpen,
  Calendar,
  Compass,
  Film,
  Globe,
  Grid,
  Layers,
  LayoutGrid,
  List as ListIcon,
  ListOrdered,
  LogOut,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Plus,
  Search,
  Sparkles,
  Star,
  Sun,
  X,
} from "lucide-react";
import { REGIONS, type MovieDetail, type MovieSummary } from "@movieverse/shared";
import { api, formatRuntime } from "../lib/api";
import { useSession } from "../context/SessionContext";
import { PosterArtwork } from "./PosterArtwork";

/* ============================================================================
 * 1. Non-Destructive Right-Hand Split Film Inspector Drawer
 * ============================================================================ */
function FilmInspectorDrawer() {
  const {
    inspectorMovieId,
    setInspectorMovieId,
    region,
    user,
    watchlistSet,
    toggleWatchlist,
    setLogModalMovie,
    setAuthModal,
    setTrailerModal,
  } = useSession();
  const [detail, setDetail] = useState<MovieDetail | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!inspectorMovieId) {
      setDetail(null);
      return;
    }
    let alive = true;
    setLoading(true);
    api
      .movieDetail(inspectorMovieId, region)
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
  }, [inspectorMovieId, region]);

  if (!inspectorMovieId) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) setInspectorMovieId(null);
      }}
    >
      <aside
        className="mv-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={detail ? `Quick inspector: ${detail.title}` : "Film quick inspector"}
      >
        <div
          className="flex items-center justify-between px-4 py-3"
          style={{ borderBottom: "1px solid var(--line)" }}
        >
          <span className="eyebrow-label">Quick Inspector · Split View</span>
          <button
            type="button"
            onClick={() => setInspectorMovieId(null)}
            className="mv-iconbtn"
            style={{ width: 30, height: 30 }}
            aria-label="Close quick inspector"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {loading || !detail ? (
            <div className="p-5 space-y-4">
              <div className="aspect-[16/9] rounded-lg bg-[var(--raised)] animate-pulse" />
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
                    onClick={() => {
                      setTrailerModal({ title: detail.title, video: detail.trailer! });
                    }}
                    className="mv-btn mv-btn-primary"
                    style={{ position: "absolute", bottom: 12, left: 12 }}
                  >
                    <Play size={13} fill="currentColor" aria-hidden="true" />
                    <span>Play Trailer</span>
                  </button>
                )}
              </div>

              <div className="p-5 space-y-4">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 font-mono-num text-xs">
                    <span className="mv-mark">{detail.releaseYear || "—"}</span>
                    {detail.runtime ? (
                      <span className="mv-mark">{formatRuntime(detail.runtime)}</span>
                    ) : null}
                    {detail.voteAverage > 0 && (
                      <span className="mv-mark mv-mark-warn">
                        <Star size={11} fill="currentColor" aria-hidden="true" />
                        {detail.voteAverage.toFixed(1)}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-2.5 text-xl font-bold">{detail.title}</h2>
                  {detail.directors[0] && (
                    <div className="mt-0.5 text-xs" style={{ color: "var(--muted)" }}>
                      Directed by <strong style={{ color: "var(--ink-2)" }}>{detail.directors[0].name}</strong>
                    </div>
                  )}
                </div>

                <p className="m-0 text-xs leading-relaxed" style={{ color: "var(--ink-2)" }}>
                  {detail.overview}
                </p>

                {/* 6-Territory Live Provider Matrix inside Drawer */}
                <div
                  className="rounded-xl p-3.5"
                  style={{ background: "var(--raised)", border: "1px solid var(--line)" }}
                >
                  <div className="eyebrow-label mb-2">6-Territory Streaming Radar</div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {(detail.providerMatrix || []).slice(0, 6).map((pm) => {
                      const top = pm.flatrate[0]?.providerName || pm.rent[0]?.providerName;
                      const kind = pm.flatrate[0] ? "SVOD" : pm.rent[0] ? "Rent" : null;
                      return (
                        <div
                          key={pm.region}
                          className="flex items-center justify-between rounded-md px-2.5 py-1.5"
                          style={{ background: "var(--surface)", border: "1px solid var(--line)" }}
                        >
                          <span className="font-mono-num font-semibold">{pm.region}</span>
                          {top ? (
                            <span className="truncate max-w-[115px] text-[11px]" style={{ color: "var(--up)" }}>
                              {top} ({kind})
                            </span>
                          ) : (
                            <span className="text-[11px]" style={{ color: "var(--muted)" }}>
                              Theatrical
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Principal Cast */}
                {detail.cast.length > 0 && (
                  <div>
                    <div className="eyebrow-label mb-1.5">Cast</div>
                    <div className="flex flex-wrap gap-1.5">
                      {detail.cast.slice(0, 6).map((c) => (
                        <span key={`${c.id}_${c.character}`} className="mv-mark">
                          {c.name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-2 flex flex-wrap gap-2" style={{ borderTop: "1px solid var(--line)" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setInspectorMovieId(null);
                      user ? setLogModalMovie(detail) : setAuthModal("login");
                    }}
                    className="mv-btn mv-btn-primary flex-1"
                  >
                    <Plus size={14} aria-hidden="true" />
                    <span>Log Screening</span>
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
                    <span>Open Full Film Dossier</span>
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
 * 2. Command & Live Film Search Palette (Ctrl+K)
 * ============================================================================ */
function CommandPalette() {
  const { paletteOpen, setPaletteOpen, launchDemo, toggleTheme, toggleRail, user, setAuthModal } =
    useSession();
  const [q, setQ] = useState("");
  const [films, setFilms] = useState<MovieSummary[]>([]);
  const [idx, setIdx] = useState(0);
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement | null>(null);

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
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await api.discover({ q: trimmed, page: 1 });
        setFilms(res.results.slice(0, 6));
      } catch {
        setFilms([]);
      }
    }, 180);
    return () => clearTimeout(t);
  }, [q, paletteOpen]);

  if (!paletteOpen) return null;

  const staticCmds = [
    { label: "Go to Overview (Cinema Board)", hint: "Discovery", run: () => navigate("/") },
    { label: "Open Catalog Studio (Multi-Facet Grid & Table)", hint: "Discovery", run: () => navigate("/explore") },
    { label: "Open 6-Territory Streaming Radar", hint: "Discovery", run: () => navigate("/radar") },
    { label: "Open Release & Theatrical Calendar", hint: "Discovery", run: () => navigate("/calendar") },
    { label: "Open Taste Intelligence & 6-Axis Radar", hint: "Intelligence", run: () => navigate("/taste") },
    { label: "Open Curated Repertory Archives", hint: "Intelligence", run: () => navigate("/collections") },
    { label: "Open Film Diary & CSV Export", hint: "Library", run: () => navigate("/journal?tab=diary") },
    { label: "Open SHA-256 Sealed Ranked Ballots", hint: "Library", run: () => navigate("/lists") },
    ...(!user
      ? [
          {
            label: "Launch 1-Click Demo Screening Workspace",
            hint: "Sandbox",
            run: () => {
              void launchDemo().then(() => navigate("/taste"));
            },
          },
          { label: "Sign in to your account", hint: "Account", run: () => setAuthModal("login") },
        ]
      : []),
    { label: "Toggle Sidebar Icon Rail ([)", hint: "Layout", run: () => toggleRail() },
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
        role="dialog"
        aria-modal="true"
        aria-label="Search films and commands"
      >
        <div
          className="flex items-center gap-2.5 px-4 py-3"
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
            placeholder="Search films, directors, streaming radar, or jump…"
            aria-label="Search films, directors, or commands"
            className="w-full border-0 bg-transparent text-sm focus:outline-none"
            style={{ color: "var(--ink)" }}
          />
          <button
            type="button"
            onClick={() => setPaletteOpen(false)}
            className="mv-iconbtn"
            style={{ width: 28, height: 28 }}
            aria-label="Close command palette"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>

        <ul
          role="listbox"
          aria-label="Matching films and workspace commands"
          className="m-0 max-h-[380px] list-none overflow-y-auto p-2"
        >
          {films.map((m, i) => (
            <li key={`f_${m.id}`} role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={activeIdx === i}
                onClick={() => executeAt(i)}
                className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm cursor-pointer border-0"
                style={{
                  background: activeIdx === i ? "var(--raised)" : "transparent",
                  color: "var(--ink)",
                }}
              >
                <span className="truncate font-medium">
                  {m.title}{" "}
                  <span className="font-mono-num text-xs" style={{ color: "var(--muted)" }}>
                    ({m.releaseYear || "—"})
                  </span>
                </span>
                <span className="mv-mark font-mono-num">★ {m.voteAverage.toFixed(1)}</span>
              </button>
            </li>
          ))}

          {staticCmds.map((c, j) => {
            const pos = films.length + j;
            return (
              <li key={c.label} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={activeIdx === pos}
                  onClick={() => executeAt(pos)}
                  className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm cursor-pointer border-0"
                  style={{
                    background: activeIdx === pos ? "var(--raised)" : "transparent",
                    color: "var(--ink)",
                  }}
                >
                  <span>{c.label}</span>
                  <span className="text-[11px] font-mono-num" style={{ color: "var(--muted)" }}>
                    {c.hint}
                  </span>
                </button>
              </li>
            );
          })}

          {totalItems === 0 && (
            <li
              role="presentation"
              className="py-8 text-center text-xs"
              style={{ color: "var(--muted)" }}
            >
              No matching films or workspace commands.
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. Auth & 1-Click Demo Sandbox Modal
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
        style={{ maxWidth: 430 }}
        role="dialog"
        aria-modal="true"
        aria-label={isReg ? "Create MovieVerse workspace" : "Sign in to MovieVerse"}
      >
        <div
          className="flex items-center justify-between px-5 py-4"
          style={{ borderBottom: "1px solid var(--line)" }}
        >
          <div>
            <div className="eyebrow-label">Workspace Identity</div>
            <h2 className="mt-0.5 text-lg font-bold">
              {isReg ? "Create screening workspace" : "Sign in to MovieVerse"}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setAuthModal(null)}
            className="mv-iconbtn"
            aria-label="Close sign in dialog"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        <div className="p-5">
          <div
            className="mb-4 rounded-xl p-3.5"
            style={{ background: "var(--brand-soft)", border: "1px solid var(--brand-line)" }}
          >
            <div className="text-xs font-semibold" style={{ color: "var(--brand-ink)" }}>
              1-Click Live Demo Workspace
            </div>
            <p className="mt-1 mb-2.5 text-xs leading-relaxed" style={{ color: "var(--ink-2)" }}>
              Provision an isolated workspace pre-seeded with 7 logged screenings, a 6-axis taste radar, watchlist, and SHA-256 sealed ballot.
            </p>
            <button
              type="button"
              disabled={busyAuth}
              onClick={() => void launchDemo()}
              className="mv-btn mv-btn-primary w-full"
            >
              <Sparkles size={14} aria-hidden="true" />
              <span>Open Demo Workspace</span>
            </button>
          </div>

          <form onSubmit={onSubmit} className="space-y-3">
            {isReg && (
              <div>
                <label htmlFor="mv-auth-name" className="mb-1 block text-xs font-medium">
                  Full name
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
                Email address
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
              {isReg ? "Create Workspace" : "Sign in"}
            </button>
          </form>

          <div className="mt-4 text-center text-xs" style={{ color: "var(--muted)" }}>
            {isReg ? "Already have an account? " : "Need a workspace? "}
            <button
              type="button"
              onClick={() => setAuthModal(isReg ? "login" : "register")}
              className="border-0 bg-transparent p-0 font-semibold underline cursor-pointer"
              style={{ color: "var(--ink)" }}
            >
              {isReg ? "Sign in" : "Register"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. Log Screening Modal (Half-Star 0.5–5.0 Precision)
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
        style={{ maxWidth: 490 }}
        role="dialog"
        aria-modal="true"
        aria-label={`Log ${logModalMovie.title}`}
      >
        <div
          className="flex items-center justify-between px-5 py-4"
          style={{ borderBottom: "1px solid var(--line)" }}
        >
          <div>
            <div className="eyebrow-label">Screening Log</div>
            <h2 className="mt-0.5 text-lg font-bold">{logModalMovie.title}</h2>
          </div>
          <button
            type="button"
            onClick={() => setLogModalMovie(null)}
            className="mv-iconbtn"
            aria-label="Close screening modal"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={submit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="mv-log-date" className="mb-1 block text-xs font-medium">
                Screening date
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
                Score · <strong className="font-mono-num">{(ratingHalf / 2).toFixed(1)} / 5.0 ★</strong>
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
                      padding: "0 7px",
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
              <span>Rewatch</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={liked} onChange={(e) => setLiked(e.target.checked)} />
              <span>Essential screening</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={containsSpoilers}
                onChange={(e) => setContainsSpoilers(e.target.checked)}
              />
              <span>Spoiler warning</span>
            </label>
          </div>

          <div>
            <label htmlFor="mv-log-notes" className="mb-1 block text-xs font-medium">
              Critical notes (optional)
            </label>
            <textarea
              id="mv-log-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Format (IMAX / DCP / SVOD), pacing, direction, or sound notes…"
              className="mv-textarea"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setLogModalMovie(null)} className="mv-btn">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="mv-btn mv-btn-primary">
              Commit to Diary
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ============================================================================
 * 5. Privacy-Enhanced YouTube Trailer Lightbox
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
        aria-label={`${trailerModal.title} trailer`}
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
            aria-label="Close trailer"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
        <div className="aspect-[16/9] w-full bg-black">
          <iframe
            title={`${trailerModal.title} official trailer`}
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
 * 6. Enterprise Workspace Shell (244px Collapsible Sidebar + Top Command Bar)
 * ============================================================================ */
export function Shell({ children }: { children: ReactNode }) {
  const {
    user,
    theme,
    toggleTheme,
    rail,
    toggleRail,
    viewMode,
    setViewMode,
    region,
    setRegion,
    watchlistSet,
    diaryRatings,
    launchDemo,
    logout,
    busyAuth,
    setAuthModal,
    setPaletteOpen,
    toasts,
  } = useSession();
  const location = useLocation();
  const diaryCount = Object.keys(diaryRatings).length;
  const wlCount = watchlistSet.size;
  const regionName = REGIONS.find((r) => r.code === region)?.name || region;
  const supportsViewSwitch =
    location.pathname === "/" ||
    location.pathname === "/explore" ||
    location.pathname === "/collections" ||
    location.pathname === "/calendar";

  const initials = user
    ? user.name
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0])
        .join("")
        .toUpperCase()
    : "MV";

  return (
    <div className="mv-os">
      {/* Left Collapsible Enterprise Sidebar */}
      <aside className="mv-sidebar" aria-label="Workspace navigation">
        <div className="flex items-center justify-between gap-2 px-1.5 pb-3">
          <Link
            to="/"
            aria-label="MovieVerse home"
            className="flex items-center gap-2.5 no-underline min-w-0"
          >
            <span
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg"
              style={{ background: "var(--brand)", color: "#FFFFFF" }}
              aria-hidden="true"
            >
              <Film size={16} />
            </span>
            <span className="mv-rail-hide font-bold text-[16.5px] tracking-tight truncate">
              movieverse
            </span>
          </Link>

          <button
            type="button"
            onClick={toggleRail}
            className="mv-iconbtn mv-rail-toggle"
            style={{ width: 28, height: 28 }}
            aria-label={rail ? "Expand sidebar ([)" : "Collapse sidebar ([)"}
            title={rail ? "Expand sidebar ([)" : "Collapse sidebar ([)"}
          >
            {rail ? <PanelLeftOpen size={14} aria-hidden="true" /> : <PanelLeftClose size={14} aria-hidden="true" />}
          </button>
        </div>

        {/* Active Territory Market Card */}
        <div
          className="mv-rail-hide mb-2 rounded-xl p-2.5"
          style={{ background: "var(--surface)", border: "1px solid var(--line)" }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="grid h-7 w-7 shrink-0 place-items-center rounded-md font-mono-num text-[11px] font-bold"
                style={{ background: "var(--brand-soft)", color: "var(--brand-ink)" }}
              >
                {region}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{regionName}</div>
                <div className="text-[10.5px]" style={{ color: "var(--muted)" }}>
                  SVOD &amp; Cinema Index
                </div>
              </div>
            </div>
          </div>
          <label htmlFor="mv-side-region" className="sr-only-clip">
            Switch streaming territory
          </label>
          <select
            id="mv-side-region"
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            className="mv-select mt-2 font-mono-num text-xs"
            style={{ minHeight: 30, height: 30, padding: "0 8px" }}
          >
            {REGIONS.map((r) => (
              <option key={r.code} value={r.code}>
                {r.code} · {r.name}
              </option>
            ))}
          </select>
        </div>

        {/* Pillar Group 1: Discovery */}
        <div className="mv-nav-group">Discovery</div>
        <NavLink to="/" end className="mv-side-link" title="Overview">
          <LayoutGrid size={16} aria-hidden="true" />
          <span className="mv-lbl">Overview</span>
        </NavLink>
        <NavLink to="/explore" className="mv-side-link" title="Catalog Studio">
          <Compass size={16} aria-hidden="true" />
          <span className="mv-lbl">Catalog Studio</span>
        </NavLink>
        <NavLink to="/radar" className="mv-side-link" title="Streaming Radar">
          <Globe size={16} aria-hidden="true" />
          <span className="mv-lbl">Streaming Radar</span>
        </NavLink>
        <NavLink to="/calendar" className="mv-side-link" title="Release Calendar">
          <Calendar size={16} aria-hidden="true" />
          <span className="mv-lbl">Release Calendar</span>
        </NavLink>

        {/* Pillar Group 2: Intelligence */}
        <div className="mv-nav-group">Intelligence</div>
        <NavLink to="/taste" className="mv-side-link" title="Taste Graph">
          <Activity size={16} aria-hidden="true" />
          <span className="mv-lbl">Taste Graph</span>
        </NavLink>
        <NavLink to="/collections" className="mv-side-link" title="Repertory Archives">
          <Layers size={16} aria-hidden="true" />
          <span className="mv-lbl">Curated Archives</span>
        </NavLink>

        {/* Pillar Group 3: Personal Library */}
        <div className="mv-nav-group">Library</div>
        <NavLink to="/journal" className="mv-side-link" title="Film Diary">
          <BookOpen size={16} aria-hidden="true" />
          <span className="mv-lbl">Film Diary</span>
          {diaryCount > 0 && <span className="mv-side-count mv-rail-hide"> {diaryCount}</span>}
        </NavLink>
        <NavLink to="/watchlist" className="mv-side-link" title="Watchlist">
          <Bookmark size={16} aria-hidden="true" />
          <span className="mv-lbl">Watchlist</span>
          {wlCount > 0 && <span className="mv-side-count mv-rail-hide"> {wlCount}</span>}
        </NavLink>
        <NavLink to="/lists" className="mv-side-link" title="Sealed Ballots">
          <ListOrdered size={16} aria-hidden="true" />
          <span className="mv-lbl">Sealed Ballots</span>
        </NavLink>

        {/* Bottom Operational Telemetry + Theme + Identity */}
        <div className="mt-auto pt-4 space-y-2.5" style={{ borderTop: "1px solid var(--line)" }}>
          <div className="flex items-center justify-between px-1">
            <span className="mv-rail-hide inline-flex items-center gap-1.5 text-[11.5px] font-medium" style={{ color: "var(--muted)" }}>
              <span className="h-2 w-2 rounded-full" style={{ background: "var(--up)" }} aria-hidden="true" />
              Edge D1 · 6 regions
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              className="mv-iconbtn"
              style={{ width: 32, height: 32 }}
              aria-label={theme === "dark" ? "Dark mode active, switch to light" : "Light mode active, switch to dark"}
              title={theme === "dark" ? "Switch to Light mode" : "Switch to Dark mode"}
            >
              {theme === "dark" ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
            </button>
          </div>

          {user ? (
            <div
              className="mv-rail-hide flex items-center gap-2.5 rounded-xl p-2"
              style={{ background: "var(--surface)", border: "1px solid var(--line)" }}
            >
              <span
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold"
                style={{ background: "var(--brand)", color: "#FFFFFF" }}
              >
                {initials}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold truncate">{user.name}</div>
                <div className="text-[11px] truncate" style={{ color: "var(--muted)" }}>
                  {user.isDemo ? "Demo Sandbox" : `@${user.handle}`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void logout()}
                className="mv-iconbtn"
                style={{ width: 28, height: 28 }}
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut size={13} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={busyAuth}
              onClick={() => void launchDemo()}
              className="mv-rail-hide mv-btn mv-btn-primary w-full"
            >
              <Sparkles size={14} aria-hidden="true" />
              <span>Try Live Demo</span>
            </button>
          )}
        </div>
      </aside>

      {/* Right Main Workspace Column */}
      <div className="flex min-h-screen flex-col min-w-0">
        <header className="mv-topbar">
          {/* Mobile Brand */}
          <Link to="/" className="mv-mob-brand items-center gap-2 no-underline shrink-0">
            <span
              className="grid h-7 w-7 place-items-center rounded-lg"
              style={{ background: "var(--brand)", color: "#FFFFFF" }}
              aria-hidden="true"
            >
              <Film size={14} />
            </span>
            <span className="font-bold text-sm tracking-tight">movieverse</span>
          </Link>

          {/* Wide Command Search Bar (Beacon/Ajo Pattern) */}
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="flex items-center gap-2.5 rounded-lg px-3 h-9 text-left cursor-pointer flex-1 max-w-[460px]"
            style={{
              background: "var(--bg)",
              border: "1px solid var(--line)",
              color: "var(--muted)",
            }}
          >
            <Search size={14} aria-hidden="true" />
            <span className="sr-only sm:not-sr-only text-xs truncate flex-1">
              Search films, directors, streaming availability, or jump…
            </span>
            <kbd
              className="hidden md:inline font-mono-num text-[10.5px] rounded px-1.5 py-0.5"
              style={{ background: "var(--surface)", border: "1px solid var(--line)" }}
            >
              Ctrl K
            </kbd>
          </button>

          <div className="ml-auto flex items-center gap-2">
            {/* Contextual Grid / Table Switcher */}
            {supportsViewSwitch && (
              <div className="hidden sm:block">
                <div className="mv-seg" role="group" aria-label="Catalog layout">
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
              </div>
            )}

            <div className="hidden lg:block">
              <span className="mv-mark mv-mark-up font-mono-num">
                <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
                {region} · Operational
              </span>
            </div>

            {/* Mobile Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="mv-iconbtn md:hidden"
              style={{ width: 34, height: 34 }}
              aria-label={theme === "dark" ? "Dark mode active, switch to light" : "Light mode active, switch to dark"}
            >
              {theme === "dark" ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
            </button>

            {user ? (
              <Link to="/taste" className="mv-btn" style={{ height: 34 }}>
                <Activity size={14} style={{ color: "var(--brand)" }} aria-hidden="true" />
                <span className="sr-only sm:not-sr-only text-xs font-semibold">
                  {user.isDemo ? "Demo · Adaeze" : user.name.split(" ")[0]}
                </span>
              </Link>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={busyAuth}
                  onClick={() => void launchDemo()}
                  className="mv-btn mv-btn-primary"
                  style={{ height: 34 }}
                >
                  <Sparkles size={13} aria-hidden="true" />
                  <span>Try Demo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAuthModal("login")}
                  className="mv-btn hidden sm:inline-flex"
                  style={{ height: 34 }}
                >
                  Sign in
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="mv-work flex-1">{children}</main>
      </div>

      {/* 5-Tab Persistent Mobile Bottom Bar (< 768px) */}
      <nav className="mv-mbar" aria-label="Mobile workspace navigation">
        <NavLink to="/" end>
          <LayoutGrid size={18} aria-hidden="true" />
          <span>Overview</span>
        </NavLink>
        <NavLink to="/explore">
          <Compass size={18} aria-hidden="true" />
          <span>Catalog</span>
        </NavLink>
        <NavLink to="/radar">
          <Globe size={18} aria-hidden="true" />
          <span>Radar</span>
        </NavLink>
        <NavLink to="/taste">
          <Activity size={18} aria-hidden="true" />
          <span>Taste</span>
        </NavLink>
        <NavLink to="/journal">
          <BookOpen size={18} aria-hidden="true" />
          <span>Library</span>
        </NavLink>
      </nav>

      {/* Live Toasts */}
      <div
        aria-live="polite"
        className="fixed right-4 bottom-20 md:bottom-5 z-50 flex flex-col gap-2 max-w-[calc(100vw-32px)]"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="rounded-lg px-3.5 py-2 text-xs font-medium shadow-lg"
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
