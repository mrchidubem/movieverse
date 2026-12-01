import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  BookOpen,
  Calendar,
  Compass,
  Film,
  Layers,
  ListOrdered,
  LogOut,
  Moon,
  Search,
  Sparkles,
  Sun,
  User,
  X,
} from "lucide-react";
import { REGIONS, type MovieSummary } from "@movieverse/shared";
import { api } from "../lib/api";
import { useSession } from "../context/SessionContext";

/* ============================================================================
 * 1. Command & Live Film Search Palette (Ctrl+K)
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
    }, 200);
    return () => clearTimeout(t);
  }, [q, paletteOpen]);

  if (!paletteOpen) return null;

  const staticCmds = [
    { label: "Go to Discover (Spotlight & Feed)", hint: "Route", run: () => navigate("/") },
    { label: "Open Multi-Facet Explore Studio", hint: "Route", run: () => navigate("/explore") },
    { label: "Browse Editorial Curated Archives", hint: "Route", run: () => navigate("/collections") },
    { label: "Open Release & Streaming Calendar", hint: "Route", run: () => navigate("/calendar") },
    { label: "Open Film Journal, Diary & Taste Stats", hint: "Workspace", run: () => navigate("/journal") },
    { label: "Browse Ranked Film Lists", hint: "Lists", run: () => navigate("/lists") },
    ...(!user
      ? [
          {
            label: "Launch 1-Click Cinephile Demo Sandbox",
            hint: "Instant Demo",
            run: () => {
              void launchDemo().then(() => navigate("/journal"));
            },
          },
          { label: "Sign in to your account", hint: "Account", run: () => setAuthModal("login") },
        ]
      : []),
    { label: "Switch Light / Dark appearance", hint: "Theme", run: () => toggleTheme() },
  ].filter((c) => !q.trim() || c.label.toLowerCase().includes(q.trim().toLowerCase()));

  const totalItems = films.length + staticCmds.length;
  const activeIdx = Math.min(idx, Math.max(0, totalItems - 1));

  const executeAt = (i: number) => {
    setPaletteOpen(false);
    if (i < films.length) {
      navigate(`/movie/${films[i].id}`);
    } else {
      const cmd = staticCmds[i - films.length];
      cmd?.run();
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
        <div className="flex items-center gap-2.5 px-4 py-3" style={{ borderBottom: "1px solid var(--line)" }}>
          <Search size={17} style={{ color: "var(--muted)" }} aria-hidden="true" />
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
            placeholder="Search films, directors, or jump to any view…"
            aria-label="Search films, directors, or commands"
            className="w-full border-0 bg-transparent text-sm focus:outline-none"
            style={{ color: "var(--ink)" }}
          />
          <button
            type="button"
            onClick={() => setPaletteOpen(false)}
            className="mv-iconbtn"
            style={{ width: 30, height: 30 }}
            aria-label="Close command palette"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        <ul
          role="listbox"
          aria-label="Search results and commands"
          className="m-0 max-h-[380px] list-none overflow-y-auto p-2"
        >
          {films.map((m, i) => (
            <li key={`f_${m.id}`} role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={activeIdx === i}
                onClick={() => executeAt(i)}
                className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm cursor-pointer border-0"
                style={{
                  background: activeIdx === i ? "var(--sunk)" : "transparent",
                  color: "var(--ink)",
                }}
              >
                <span className="truncate font-medium">
                  {m.title}{" "}
                  <span className="font-mono-num text-xs" style={{ color: "var(--muted)" }}>
                    ({m.releaseYear || "—"})
                  </span>
                </span>
                <span className="mv-chip font-mono-num">Film · {m.voteAverage.toFixed(1)}</span>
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
                  className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm cursor-pointer border-0"
                  style={{
                    background: activeIdx === pos ? "var(--sunk)" : "transparent",
                    color: "var(--ink)",
                  }}
                >
                  <span>{c.label}</span>
                  <span className="text-xs font-mono-num" style={{ color: "var(--muted)" }}>
                    {c.hint}
                  </span>
                </button>
              </li>
            );
          })}

          {totalItems === 0 && (
            <li role="presentation" className="py-8 text-center text-sm" style={{ color: "var(--muted)" }}>
              No matching films or commands.
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. Auth & 1-Click Demo Modal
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
        style={{ maxWidth: 440 }}
        role="dialog"
        aria-modal="true"
        aria-label={isReg ? "Create your MovieVerse account" : "Sign in to MovieVerse"}
      >
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: "1px solid var(--line)" }}>
          <div>
            <div className="text-xs font-mono-num uppercase tracking-wider" style={{ color: "var(--muted)" }}>
              Personal Film Journal
            </div>
            <h2 className="m-0 font-serif-editorial text-2xl font-normal">
              {isReg ? "Create your archive" : "Welcome back"}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setAuthModal(null)}
            className="mv-iconbtn"
            aria-label="Close sign in dialog"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="p-5">
          {/* 1-Click Demo Sandbox Banner */}
          <div
            className="mb-4 rounded-xl p-3.5"
            style={{ background: "var(--accent-soft)", border: "1px solid var(--accent-line)" }}
          >
            <div className="text-xs font-semibold" style={{ color: "var(--accent-ink)" }}>
              Visiting from Joseph's portfolio?
            </div>
            <p className="mt-0.5 mb-2.5 text-xs leading-relaxed" style={{ color: "var(--ink-2)" }}>
              Open an isolated demo journal pre-seeded with 7 logged films, half-star ratings, lists, and live taste-vector recommendations in one click.
            </p>
            <button
              type="button"
              disabled={busyAuth}
              onClick={() => void launchDemo()}
              className="mv-btn mv-btn-primary w-full"
            >
              <Sparkles size={15} aria-hidden="true" />
              <span>Launch 1-Click Demo Journal</span>
            </button>
          </div>

          <form onSubmit={onSubmit} className="space-y-3">
            {isReg && (
              <div>
                <label htmlFor="mv-auth-name" className="mb-1 block text-xs font-medium" style={{ color: "var(--ink-2)" }}>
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
              <label htmlFor="mv-auth-email" className="mb-1 block text-xs font-medium" style={{ color: "var(--ink-2)" }}>
                Email address
              </label>
              <input
                id="mv-auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mv-input"
              />
            </div>

            <div>
              <label htmlFor="mv-auth-pass" className="mb-1 block text-xs font-medium" style={{ color: "var(--ink-2)" }}>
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
              {isReg ? "Create account" : "Sign in with email"}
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
              {isReg ? "Sign in" : "Create an account"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. Log Film in Diary Modal (Half-Star 0.5–5.0 Selector)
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
      toast(`Logged "${logModalMovie.title}" (${(ratingHalf / 2).toFixed(1)} ★) in your Diary`);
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
        style={{ maxWidth: 500 }}
        role="dialog"
        aria-modal="true"
        aria-label={`Log ${logModalMovie.title} in Film Diary`}
      >
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: "1px solid var(--line)" }}>
          <div>
            <div className="text-xs font-mono-num uppercase tracking-wider" style={{ color: "var(--muted)" }}>
              Film Diary Entry
            </div>
            <h2 className="m-0 font-serif-editorial text-2xl font-normal">{logModalMovie.title}</h2>
          </div>
          <button
            type="button"
            onClick={() => setLogModalMovie(null)}
            className="mv-iconbtn"
            aria-label="Close diary modal"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={submit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="mv-log-date" className="mb-1 block text-xs font-medium" style={{ color: "var(--ink-2)" }}>
                Watched date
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
              <span className="mb-1 block text-xs font-medium" style={{ color: "var(--ink-2)" }}>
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
                      height: 32,
                      padding: "0 8px",
                      background: ratingHalf === h ? "var(--gold-soft)" : "var(--surface)",
                      color: ratingHalf === h ? "var(--gold)" : "var(--ink-2)",
                      borderColor: ratingHalf === h ? "var(--gold-line)" : "var(--line)",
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
              <input
                type="checkbox"
                checked={rewatch}
                onChange={(e) => setRewatch(e.target.checked)}
              />
              <span>Rewatch</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={liked}
                onChange={(e) => setLiked(e.target.checked)}
              />
              <span>Loved this screening</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={containsSpoilers}
                onChange={(e) => setContainsSpoilers(e.target.checked)}
              />
              <span>Notes contain spoilers</span>
            </label>
          </div>

          <div>
            <label htmlFor="mv-log-notes" className="mb-1 block text-xs font-medium" style={{ color: "var(--ink-2)" }}>
              Screening notes (optional)
            </label>
            <textarea
              id="mv-log-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Cinematography, sound, theatre or home screening notes…"
              className="mv-textarea"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setLogModalMovie(null)} className="mv-btn">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="mv-btn mv-btn-primary">
              Save to Diary
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. Privacy-Enhanced YouTube Trailer Lightbox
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
        <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: "1px solid var(--line)" }}>
          <strong className="truncate text-sm">{trailerModal.video.name || trailerModal.title}</strong>
          <button
            type="button"
            onClick={() => setTrailerModal(null)}
            className="mv-iconbtn"
            style={{ width: 32, height: 32 }}
            aria-label="Close trailer"
          >
            <X size={16} aria-hidden="true" />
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
 * 5. Main Adaptive Shell (Desktop Header + 5-Tab Mobile Bar + Footer)
 * ============================================================================ */
export function Shell({ children }: { children: ReactNode }) {
  const {
    user,
    theme,
    toggleTheme,
    region,
    setRegion,
    launchDemo,
    logout,
    busyAuth,
    setAuthModal,
    setPaletteOpen,
    toasts,
  } = useSession();
  const location = useLocation();

  return (
    <div className="flex min-h-screen flex-col">
      {/* Sticky Editorial Topbar */}
      <header className="mv-topbar">
        <div className="mv-container flex h-full items-center gap-3">
          <Link
            to="/"
            className="flex items-center gap-2.5 no-underline shrink-0"
            style={{ color: "var(--ink)" }}
          >
            <span
              className="grid h-8 w-8 place-items-center rounded-lg"
              style={{ background: "var(--accent)", color: "var(--on-accent)" }}
              aria-hidden="true"
            >
              <Film size={17} />
            </span>
            <span className="font-serif-editorial text-[22px] leading-none tracking-tight">
              MovieVerse
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav aria-label="Primary navigation" className="mv-desktop-nav ml-3 flex items-center gap-1">
            <NavLink to="/" end className="mv-navlink">
              Discover
            </NavLink>
            <NavLink to="/explore" className="mv-navlink">
              Explore
            </NavLink>
            <NavLink to="/collections" className="mv-navlink">
              Collections
            </NavLink>
            <NavLink to="/calendar" className="mv-navlink">
              Calendar
            </NavLink>
            <NavLink to="/journal" className="mv-navlink">
              Journal
            </NavLink>
            <NavLink to="/lists" className="mv-navlink">
              Lists
            </NavLink>
          </nav>

          <div className="ml-auto flex items-center gap-2">
            {/* Search & Command Palette Trigger */}
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="mv-btn"
              style={{ height: 36, padding: "0 11px" }}
            >
              <Search size={15} style={{ color: "var(--muted)" }} aria-hidden="true" />
              <span className="sr-only sm:not-sr-only text-xs" style={{ color: "var(--muted)" }}>
                Search films…
              </span>
              <kbd
                className="hidden lg:inline font-mono-num text-[11px] rounded px-1.5 py-0.5"
                style={{ background: "var(--sunk)", color: "var(--muted)", border: "1px solid var(--line)" }}
              >
                Ctrl K
              </kbd>
            </button>

            {/* Regional Streaming Selector */}
            <select
              aria-label="Streaming region"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="hidden md:block mv-select font-mono-num text-xs"
              style={{ width: 74, minHeight: 36, height: 36, padding: "0 8px" }}
              title="Where-to-watch region"
            >
              {REGIONS.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.code}
                </option>
              ))}
            </select>

            {/* Theme Switch */}
            <button
              type="button"
              onClick={toggleTheme}
              className="mv-iconbtn"
              style={{ width: 36, height: 36 }}
              aria-label={theme === "dark" ? "Dark mode active, switch to light" : "Light mode active, switch to dark"}
              title={theme === "dark" ? "Switch to Archival Paper (Light)" : "Switch to Screening Room (Dark)"}
            >
              {theme === "dark" ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
            </button>

            {/* Account or Instant Demo */}
            {user ? (
              <div className="flex items-center gap-1.5">
                <Link
                  to="/journal"
                  className="mv-btn"
                  style={{ height: 36, padding: "0 11px" }}
                >
                  <User size={14} aria-hidden="true" />
                  <span className="sr-only sm:not-sr-only max-w-[110px] truncate text-xs font-semibold">
                    {user.isDemo ? "Demo · Adaeze" : user.name.split(" ")[0]}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="mv-iconbtn hidden sm:inline-grid"
                  style={{ width: 36, height: 36 }}
                  aria-label="Sign out"
                  title="Sign out"
                >
                  <LogOut size={15} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={busyAuth}
                  onClick={() => void launchDemo()}
                  className="mv-btn mv-btn-primary"
                  style={{ height: 36, padding: "0 12px" }}
                >
                  <Sparkles size={14} aria-hidden="true" />
                  <span>Try Demo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAuthModal("login")}
                  className="mv-btn hidden sm:inline-flex"
                  style={{ height: 36, padding: "0 12px" }}
                >
                  Sign in
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mv-main flex-1">{children}</main>

      {/* Editorial Footer */}
      <footer
        className="mt-16 py-10 text-xs"
        style={{ borderTop: "1px solid var(--line)", color: "var(--muted)" }}
      >
        <div className="mv-container flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-serif-editorial text-lg" style={{ color: "var(--ink)" }}>
              MovieVerse
            </span>
            <span>· Cinema Discovery, Taste Graph &amp; Film Journal</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/collections" className="no-underline hover:underline" style={{ color: "var(--ink-2)" }}>
              Curated Archives
            </Link>
            <Link to="/calendar" className="no-underline hover:underline" style={{ color: "var(--ink-2)" }}>
              Release Calendar
            </Link>
            <a href="/openapi.json" target="_blank" rel="noreferrer" className="font-mono-num no-underline hover:underline" style={{ color: "var(--ink-2)" }}>
              OpenAPI 3.1
            </a>
            <span>Film metadata courtesy of TMDB · Dual-Runtime Workers + Node</span>
          </div>
        </div>
      </footer>

      {/* 5-Tab Persistent Mobile Bottom Bar (< 768px) */}
      <nav className="mv-mbar" aria-label="Mobile navigation">
        <NavLink to="/" end>
          <Compass size={18} aria-hidden="true" />
          <span>Discover</span>
        </NavLink>
        <NavLink to="/explore">
          <Search size={18} aria-hidden="true" />
          <span>Explore</span>
        </NavLink>
        <NavLink to="/collections">
          <Layers size={18} aria-hidden="true" />
          <span>Archives</span>
        </NavLink>
        <NavLink to="/journal">
          <BookOpen size={18} aria-hidden="true" />
          <span>Journal</span>
        </NavLink>
        {user ? (
          <NavLink to="/lists">
            <ListOrdered size={18} aria-hidden="true" />
            <span>Lists</span>
          </NavLink>
        ) : (
          <button
            type="button"
            data-active={location.pathname === "/lists" ? "true" : "false"}
            onClick={() => setAuthModal("login")}
          >
            <Calendar size={18} aria-hidden="true" />
            <span>Sign in</span>
          </button>
        )}
      </nav>

      {/* Live Toasts */}
      <div
        aria-live="polite"
        className="fixed right-4 bottom-20 md:bottom-5 z-50 flex flex-col gap-2 max-w-[calc(100vw-32px)]"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="rounded-xl px-4 py-2.5 text-xs font-medium shadow-lg"
            style={{
              background: t.tone === "error" ? "var(--danger-soft)" : "var(--ink)",
              color: t.tone === "error" ? "var(--danger)" : "var(--bg)",
              border: "1px solid var(--line)",
            }}
          >
            {t.text}
          </div>
        ))}
      </div>

      <CommandPalette />
      <AuthDialog />
      <LogFilmDialog />
      <TrailerLightbox />
    </div>
  );
}
