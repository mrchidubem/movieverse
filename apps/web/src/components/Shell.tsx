import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Compass,
  Film,
  Globe,
  ListOrdered,
  Moon,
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
 * 1. Calm Slide-Over Film Quick-Preview Sheet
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
            Quick Preview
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
                    <span>{detail.releaseYear || "—"}</span>
                    {detail.runtime ? <span>· {formatRuntime(detail.runtime)}</span> : null}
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

                {/* Where to Watch Across 6 Countries */}
                <div
                  className="rounded-xl p-3.5"
                  style={{ background: "var(--raised)", border: "1px solid var(--line)" }}
                >
                  <div className="text-xs font-semibold mb-2">Where to watch</div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {(detail.providerMatrix || []).slice(0, 6).map((pm) => {
                      const top = pm.flatrate[0]?.providerName || pm.rent[0]?.providerName;
                      const isSub = Boolean(pm.flatrate[0]);
                      return (
                        <div
                          key={pm.region}
                          className="flex items-center justify-between rounded-lg px-2.5 py-1.5"
                          style={{ background: "var(--surface)", border: "1px solid var(--line)" }}
                        >
                          <span className="font-mono-num font-semibold">{pm.region}</span>
                          {top ? (
                            <span
                              className="truncate max-w-[120px] text-[11.5px]"
                              style={{ color: isSub ? "var(--up)" : "var(--ink-2)" }}
                            >
                              {top.replace(/ Store$/i, "")}
                            </span>
                          ) : (
                            <span className="text-[11px]" style={{ color: "var(--muted)" }}>
                              In cinemas
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {detail.cast.length > 0 && (
                  <div>
                    <div className="text-xs font-semibold mb-2">Cast</div>
                    <div className="flex flex-wrap gap-1.5">
                      {detail.cast.slice(0, 6).map((c) => (
                        <span key={`${c.id}_${c.character}`} className="mv-mark">
                          {c.name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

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
 * 2. Instant Film & Command Search Palette (Ctrl+K)
 * ============================================================================ */
function CommandPalette() {
  const { paletteOpen, setPaletteOpen, launchDemo, toggleTheme, user, setAuthModal } = useSession();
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
    }, 160);
    return () => clearTimeout(t);
  }, [q, paletteOpen]);

  if (!paletteOpen) return null;

  const staticCmds = [
    { label: "Discover Featured Cinema", hint: "Home", run: () => navigate("/") },
    { label: "Browse All Films by Genre & Decade", hint: "Catalog", run: () => navigate("/explore") },
    { label: "Where to Watch Across 6 Countries", hint: "Streaming", run: () => navigate("/radar") },
    { label: "Curated Editorial Collections", hint: "Programs", run: () => navigate("/collections") },
    { label: "Upcoming Release Calendar", hint: "Schedule", run: () => navigate("/calendar") },
    { label: "Curated & Ranked Film Lists", hint: "Lists", run: () => navigate("/lists") },
    { label: "Your Film Diary & Watchlist", hint: "Library", run: () => navigate("/journal") },
    { label: "Your Taste Profile & Recommendations", hint: "Taste", run: () => navigate("/taste") },
    ...(!user
      ? [
          {
            label: "Open 1-Click Demo Library (Adaeze)",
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
        role="dialog"
        aria-modal="true"
        aria-label="Search films and navigation"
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
            placeholder="Search films, directors, or jump anywhere…"
            aria-label="Search films, directors, or commands"
            className="w-full border-0 bg-transparent text-sm focus:outline-none"
            style={{ color: "var(--ink)" }}
          />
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
          className="m-0 max-h-[380px] list-none overflow-y-auto p-2"
        >
          {films.map((m, i) => (
            <li key={`f_${m.id}`} role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={activeIdx === i}
                onClick={() => executeAt(i)}
                className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm cursor-pointer border-0"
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

          {totalItems === 0 && (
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
 * 3. Calm Account & 1-Click Demo Modal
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
              Try a live demo profile with logged films, watchlist titles, ranked lists, and personalized recommendations.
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
 * 4. Log or Rate Film Modal (0.5 ★ – 5.0 ★ Precision)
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
 * 6. Calm Horizon Shell (Sticky Frosted Header + Mobile Native Dock)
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
            <span className="font-semibold text-[15.5px] tracking-tight">MovieVerse</span>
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

          {/* Right Cluster: Search + Territory + Theme + Library/Account */}
          <div className="ml-auto flex items-center gap-2">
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
              <span className="sr-only sm:not-sr-only text-xs pr-2">Search films…</span>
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
            <select
              id="mv-top-region"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="font-mono-num text-xs rounded-full px-2.5 h-8.5 cursor-pointer"
              style={{
                background: "var(--surface)",
                color: "var(--ink)",
                border: "1px solid var(--line)",
              }}
              title="Streaming country"
            >
              {REGIONS.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.code}
                </option>
              ))}
            </select>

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
                className="mv-btn mv-btn-sm"
                style={{
                  height: 34,
                  background: libraryActive ? "var(--brand)" : "var(--surface)",
                  color: libraryActive ? "var(--on-brand)" : "var(--ink)",
                  borderColor: libraryActive ? "var(--brand)" : "var(--line-strong)",
                }}
              >
                <BookOpen size={13} aria-hidden="true" />
                <span>Library</span>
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
                <div className="hidden sm:block">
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
      <footer
        className="hidden md:block"
        style={{ borderTop: "1px solid var(--line)" }}
      >
        <div
          className="mx-auto flex max-w-[1320px] items-center justify-between px-7 py-6 text-xs"
          style={{ color: "var(--muted)" }}
        >
          <span>MovieVerse · Cinema discovery, streaming availability &amp; personal film diary.</span>
          <div className="flex items-center gap-5">
            <Link to="/collections" className="no-underline hover:underline" style={{ color: "var(--muted)" }}>
              Collections
            </Link>
            <Link to="/calendar" className="no-underline hover:underline" style={{ color: "var(--muted)" }}>
              Release Calendar
            </Link>
            <Link to="/radar" className="no-underline hover:underline" style={{ color: "var(--muted)" }}>
              Where to Watch
            </Link>
            <Link to="/taste" className="no-underline hover:underline" style={{ color: "var(--muted)" }}>
              Taste Profile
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
