import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Activity,
  Bookmark,
  BookOpen,
  Download,
  LogOut,
  PanelRightOpen,
  Plus,
  Settings,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { GENRES, REGIONS, type TasteRecommendation } from "@movieverse/shared";
import { api } from "../lib/api";
import { useSession } from "../context/SessionContext";
import { FilmCard } from "../components/FilmCard";
import { PosterArtwork } from "../components/PosterArtwork";

export type JournalTab = "diary" | "watchlist" | "favorites" | "stats";

export function JournalPage({ defaultTab = "diary" }: { defaultTab?: JournalTab }) {
  const {
    user,
    busyAuth,
    launchDemo,
    setAuthModal,
    logout,
    updateUserState,
    setRegion,
    refreshLibraryStatus,
    setLogModalMovie,
    setInspectorMovieId,
    toggleWatchlist,
    toast,
  } = useSession();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get("tab") as JournalTab | null;
  const activeTab: JournalTab =
    rawTab && ["diary", "watchlist", "favorites", "stats"].includes(rawTab)
      ? rawTab
      : defaultTab;

  const [analytics, setAnalytics] = useState<{
    totalFilmsLogged: number;
    totalHoursWatched: number;
    averageRatingStars: number;
    rewatchCount: number;
    favoritesCount: number;
    ratingHistogram: Record<string, number>;
    topGenres: { id: number; name: string; count: number; avgStars: number }[];
    topDirectors: { name: string; count: number }[];
  } | null>(null);
  const [recs, setRecs] = useState<TasteRecommendation[]>([]);
  const [diary, setDiary] = useState<Awaited<ReturnType<typeof api.diary>>["entries"]>([]);
  const [watchlist, setWatchlist] = useState<Awaited<ReturnType<typeof api.watchlist>>["items"]>([]);
  const [favorites, setFavorites] = useState<Awaited<ReturnType<typeof api.favorites>>["items"]>([]);
  const [loading, setLoading] = useState(false);

  // Profile editor state
  const [profName, setProfName] = useState("");
  const [profBio, setProfBio] = useState("");
  const [profRegion, setProfRegion] = useState("NG");
  const [profGenres, setProfGenres] = useState<number[]>([]);
  const [savingProf, setSavingProf] = useState(false);

  const loadAll = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [tasteRes, diaryRes, wlRes, favRes] = await Promise.all([
        api.taste(),
        api.diary(),
        api.watchlist(),
        api.favorites(),
      ]);
      setAnalytics(tasteRes.analytics);
      setRecs(tasteRes.recommendations);
      setDiary(diaryRes.entries);
      setWatchlist(wlRes.items);
      setFavorites(favRes.items);
    } catch {
      toast("Could not refresh library workspace", "error");
    } finally {
      setLoading(false);
    }
  }, [toast, user]);

  useEffect(() => {
    if (user) {
      setProfName(user.name);
      setProfBio(user.bio);
      setProfRegion(user.region);
      setProfGenres(user.favoriteGenres || []);
      void loadAll();
    }
  }, [user, loadAll]);

  if (!user) {
    return (
      <div className="space-y-6">
        <div className="mv-card p-6 sm:p-10">
          <div className="max-w-2xl space-y-4">
            <span className="mv-mark mv-mark-brand font-mono-num">Personal Screening Ledger</span>
            <h1 className="h-display text-2xl sm:text-4xl">
              Film Diary, Watchlist &amp; Portable CSV Ledger
            </h1>
            <p className="m-0 text-xs sm:text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
              Log theatrical and SVOD screenings with 0.5-star precision, maintain a territory-aware Watchlist, export Letterboxd-compatible CSVs, and synchronize your 6-axis Taste Radar.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={busyAuth}
                onClick={() => void launchDemo()}
                className="mv-btn mv-btn-primary"
              >
                <Sparkles size={14} aria-hidden="true" />
                <span>Launch 1-Click Demo Workspace</span>
              </button>
              <button type="button" onClick={() => setAuthModal("login")} className="mv-btn">
                Sign in with email
              </button>
              <button type="button" onClick={() => setAuthModal("register")} className="mv-btn">
                Create workspace
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            [
              "Half-Star Screening Ledger",
              "0.5 ★ – 5.0 ★ precision with screening date, rewatch flag, spoiler guard, and critical format notes.",
            ],
            [
              "Portable Letterboxd CSV",
              "Zero lock-in: 1-click standards-compliant CSV export of your entire screening history at any time.",
            ],
            [
              "Explainable Cosine Taste Sync",
              "Every logged screening updates your 6-axis genre polygon and unseen recommendation match scores.",
            ],
          ].map(([title, desc]) => (
            <div key={title} className="mv-card p-4">
              <div className="text-sm font-bold">{title}</div>
              <p className="mt-1 mb-0 text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
                {desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const removeEntry = async (id: string) => {
    try {
      await api.deleteDiary(id);
      await refreshLibraryStatus();
      await loadAll();
      toast("Removed screening entry");
    } catch {
      toast("Could not delete entry", "error");
    }
  };

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProf(true);
    try {
      const res = await api.updateProfile({
        name: profName,
        bio: profBio,
        region: profRegion,
        favoriteGenres: profGenres,
      });
      updateUserState(res.user);
      setRegion(res.user.region);
      await loadAll();
      toast("Updated workspace preferences");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not update profile", "error");
    } finally {
      setSavingProf(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Workspace Identity Header */}
      <header className="mv-card p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="mv-mark mv-mark-brand font-mono-num">
              {user.isDemo ? "Sandboxed Demo Workspace" : "Verified Archive"}
            </span>
            <span className="text-xs font-mono-num" style={{ color: "var(--muted)" }}>
              @{user.handle} · Territory {user.region}
            </span>
          </div>
          <h1 className="h-display mt-2 text-2xl sm:text-3xl">{user.name}&apos;s Screening Library</h1>
          {user.bio && (
            <p className="mt-1 mb-0 max-w-2xl text-xs sm:text-sm" style={{ color: "var(--muted)" }}>
              {user.bio}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to="/taste" className="mv-btn">
            <Activity size={14} style={{ color: "var(--brand)" }} aria-hidden="true" />
            <span>6-Axis Taste Radar</span>
          </Link>
          <a
            href="/api/v1/library/diary/export.csv"
            download="movieverse-diary.csv"
            className="mv-btn"
          >
            <Download size={14} aria-hidden="true" />
            <span>Export CSV</span>
          </a>
          <button type="button" onClick={() => void logout()} className="mv-btn">
            <LogOut size={14} aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </header>

      {/* 5-KPI Telemetry Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          ["Screenings Logged", analytics?.totalFilmsLogged ?? diary.length, "Chronological ledger"],
          ["Runtime Watched", `${analytics?.totalHoursWatched ?? 0}h`, "Cumulative hours"],
          ["Mean Score", `${analytics?.averageRatingStars ?? 0} ★`, "0.5–5.0 scale"],
          ["Watchlist Queue", watchlist.length, "Saved to screen"],
          ["All-Time Shelf", favorites.length, "Essential canon"],
        ].map(([label, val, sub]) => (
          <div key={String(label)} className="mv-card p-3.5">
            <div className="eyebrow-label">{label}</div>
            <div className="mt-1 font-mono-num text-xl font-bold">{val}</div>
            <div className="mt-0.5 text-[11px]" style={{ color: "var(--muted)" }}>
              {sub}
            </div>
          </div>
        ))}
      </div>

      {/* Segmented Domain Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Library sections" className="mv-seg flex-wrap">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "diary"}
            onClick={() => setSearchParams({ tab: "diary" })}
          >
            <BookOpen size={13} aria-hidden="true" />
            <span>Film Diary ({diary.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "watchlist"}
            onClick={() => setSearchParams({ tab: "watchlist" })}
          >
            <Bookmark size={13} aria-hidden="true" />
            <span>Watchlist ({watchlist.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "favorites" || activeTab === "stats"}
            onClick={() => setSearchParams({ tab: "favorites" })}
          >
            <Settings size={13} aria-hidden="true" />
            <span>Favorites &amp; Preferences ({favorites.length})</span>
          </button>
        </div>

        <Link to="/explore" className="mv-btn mv-btn-sm">
          <Plus size={13} aria-hidden="true" />
          <span>Find Film to Log</span>
        </Link>
      </div>

      {/* TAB 1: Enterprise Chronological Screening Ledger */}
      {activeTab === "diary" && (
        <section aria-label="Chronological film diary">
          {loading ? (
            <div className="mv-card h-44 animate-pulse" />
          ) : diary.length === 0 ? (
            <div className="mv-card p-10 text-center">
              <h2 className="text-lg font-bold">No screenings logged yet</h2>
              <p className="mt-1 mb-4 text-xs" style={{ color: "var(--muted)" }}>
                Open any film in the Catalog Studio and click + Log Screening to build your ledger.
              </p>
              <Link to="/explore" className="mv-btn mv-btn-primary">
                Open Catalog Studio
              </Link>
            </div>
          ) : (
            <div className="mv-card overflow-hidden">
              <div className="mv-table-wrap">
                <table className="mv-table">
                  <thead>
                    <tr>
                      <th>Screened On</th>
                      <th>Film</th>
                      <th>Director</th>
                      <th>Score</th>
                      <th>Critical Notes</th>
                      <th style={{ textAlign: "right" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {diary.map((e) => (
                      <tr key={e.id}>
                        <td className="font-mono-num text-xs whitespace-nowrap" style={{ color: "var(--muted)" }}>
                          <div>{e.watchedOn}</div>
                          {e.rewatch && <span className="mv-mark mt-1">Rewatch</span>}
                        </td>
                        <td>
                          <div className="flex items-center gap-3 min-w-[190px]">
                            <Link
                              to={`/movie/${e.movieId}`}
                              className="w-8 shrink-0 overflow-hidden rounded"
                              style={{ border: "1px solid var(--line)" }}
                            >
                              <PosterArtwork path={e.posterPath} title={e.title} year={e.releaseYear} />
                            </Link>
                            <div className="min-w-0">
                              <Link
                                to={`/movie/${e.movieId}`}
                                className="font-semibold block truncate no-underline hover:underline"
                                style={{ color: "var(--ink)" }}
                              >
                                {e.title}
                              </Link>
                              <span className="font-mono-num text-[11px]" style={{ color: "var(--muted)" }}>
                                {e.releaseYear || "—"}
                                {e.runtimeMins ? ` · ${e.runtimeMins}m` : ""}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="text-xs whitespace-nowrap" style={{ color: "var(--ink-2)" }}>
                          {e.director || "—"}
                        </td>
                        <td>
                          {e.ratingHalf ? (
                            <span className="mv-mark mv-mark-warn font-mono-num">
                              <Star size={11} fill="currentColor" aria-hidden="true" />
                              {(e.ratingHalf / 2).toFixed(1)}
                            </span>
                          ) : (
                            <span className="text-xs" style={{ color: "var(--muted)" }}>
                              Logged
                            </span>
                          )}
                        </td>
                        <td>
                          <p
                            className="m-0 max-w-[320px] text-xs line-clamp-2"
                            style={{ color: "var(--ink-2)" }}
                          >
                            {e.notes || "—"}
                          </p>
                        </td>
                        <td>
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setInspectorMovieId(e.movieId)}
                              className="mv-btn mv-btn-sm"
                              aria-label={`Inspect ${e.title}`}
                            >
                              <PanelRightOpen size={12} aria-hidden="true" />
                              <span>Inspect</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void removeEntry(e.id)}
                              className="mv-iconbtn"
                              style={{ width: 30, height: 30 }}
                              aria-label={`Delete diary entry for ${e.title}`}
                              title="Delete entry"
                            >
                              <Trash2 size={14} aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: Territory-Aware Watchlist Queue */}
      {activeTab === "watchlist" && (
        <section aria-label="Saved watchlist">
          {watchlist.length === 0 ? (
            <div className="mv-card p-10 text-center">
              <h2 className="text-lg font-bold">Your Watchlist queue is empty</h2>
              <p className="mt-1 mb-4 text-xs" style={{ color: "var(--muted)" }}>
                Bookmark upcoming theatrical or SVOD titles from the Streaming Radar or Catalog Studio.
              </p>
              <Link to="/radar" className="mv-btn mv-btn-primary">
                Open 6-Territory Streaming Radar
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {watchlist.map((w) => {
                const asSummary = {
                  id: w.movieId,
                  title: w.title,
                  overview: "",
                  posterPath: w.posterPath,
                  backdropPath: w.backdropPath,
                  releaseDate: w.releaseDate,
                  releaseYear: w.releaseDate ? Number(w.releaseDate.slice(0, 4)) : null,
                  voteAverage: w.voteAverage,
                  voteCount: 0,
                  genreIds: w.genreIds,
                  originalLanguage: "en",
                  director: w.director,
                };
                return (
                  <article key={w.movieId} className="mv-card p-4 flex items-center gap-4">
                    <Link
                      to={`/movie/${w.movieId}`}
                      className="w-14 shrink-0 overflow-hidden rounded-lg"
                      style={{ border: "1px solid var(--line)" }}
                    >
                      <PosterArtwork path={w.posterPath} title={w.title} />
                    </Link>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {w.priority === "high" && (
                          <span className="mv-mark mv-mark-brand font-mono-num">High Priority</span>
                        )}
                        <span className="text-xs font-mono-num" style={{ color: "var(--muted)" }}>
                          {w.releaseDate?.slice(0, 4) || "—"}
                          {w.director ? ` · Dir. ${w.director}` : ""}
                        </span>
                      </div>
                      <Link
                        to={`/movie/${w.movieId}`}
                        className="mt-1 block font-bold truncate no-underline hover:underline"
                        style={{ color: "var(--ink)" }}
                      >
                        {w.title}
                      </Link>
                      {w.note && (
                        <p className="mt-0.5 mb-0 text-xs truncate" style={{ color: "var(--muted)" }}>
                          {w.note}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setInspectorMovieId(w.movieId)}
                        className="mv-btn mv-btn-sm"
                        aria-label={`Inspect ${w.title}`}
                      >
                        Inspect
                      </button>
                      <button
                        type="button"
                        onClick={() => setLogModalMovie(asSummary)}
                        className="mv-btn mv-btn-sm mv-btn-primary"
                        aria-label={`Log ${w.title}`}
                      >
                        <Plus size={12} aria-hidden="true" />
                        <span>Log</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void toggleWatchlist(asSummary).then(() => loadAll())
                        }
                        className="mv-iconbtn"
                        style={{ width: 30, height: 30 }}
                        aria-label={`Remove ${w.title} from Watchlist`}
                        title="Remove from Watchlist"
                      >
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: All-Time Favorites, Taste Preview & Workspace Settings */}
      {(activeTab === "favorites" || activeTab === "stats") && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section aria-label="Favorite films" className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold">All-Time Favorites Shelf ({favorites.length})</h2>
                <Link to="/taste" className="text-xs font-semibold no-underline hover:underline" style={{ color: "var(--brand-ink)" }}>
                  View Full Taste Radar →
                </Link>
              </div>
              {favorites.length === 0 ? (
                <div className="mv-card p-8 text-xs" style={{ color: "var(--muted)" }}>
                  Click the heart icon on any film card to pin it to your permanent shelf.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {favorites.map((f) => (
                    <FilmCard
                      key={f.movieId}
                      movie={{
                        id: f.movieId,
                        title: f.title,
                        overview: "",
                        posterPath: f.posterPath,
                        backdropPath: f.backdropPath,
                        releaseDate: f.releaseDate,
                        releaseYear: f.releaseDate ? Number(f.releaseDate.slice(0, 4)) : null,
                        voteAverage: f.voteAverage,
                        voteCount: 0,
                        genreIds: f.genreIds,
                        originalLanguage: "en",
                        director: f.director,
                      }}
                    />
                  ))}
                </div>
              )}
            </section>

            <section aria-label="Profile preferences" className="lg:col-span-5">
              <form onSubmit={saveProfile} className="mv-card p-5 space-y-4">
                <div>
                  <div className="eyebrow-label">Workspace Configuration</div>
                  <h2 className="mt-1 text-lg font-bold">Territory &amp; Taste Seed</h2>
                </div>

                <div>
                  <label htmlFor="mv-prof-name" className="mb-1 block text-xs font-medium">
                    Display name
                  </label>
                  <input
                    id="mv-prof-name"
                    required
                    minLength={2}
                    value={profName}
                    onChange={(e) => setProfName(e.target.value)}
                    className="mv-input"
                  />
                </div>

                <div>
                  <label htmlFor="mv-prof-region" className="mb-1 block text-xs font-medium">
                    Default streaming territory
                  </label>
                  <select
                    id="mv-prof-region"
                    value={profRegion}
                    onChange={(e) => setProfRegion(e.target.value)}
                    className="mv-select font-mono-num"
                  >
                    {REGIONS.map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.code} · {r.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="mv-prof-bio" className="mb-1 block text-xs font-medium">
                    Curatorial bio &amp; notes
                  </label>
                  <textarea
                    id="mv-prof-bio"
                    rows={3}
                    maxLength={280}
                    value={profBio}
                    onChange={(e) => setProfBio(e.target.value)}
                    className="mv-textarea"
                  />
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-medium">
                    Seed genres (weights your cosine-similarity radar)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {GENRES.slice(0, 12).map((g) => {
                      const on = profGenres.includes(g.id);
                      return (
                        <button
                          key={g.id}
                          type="button"
                          aria-pressed={on}
                          onClick={() =>
                            setProfGenres((prev) =>
                              on ? prev.filter((x) => x !== g.id) : [...prev, g.id].slice(0, 8)
                            )
                          }
                          className="mv-btn mv-btn-sm"
                          style={{
                            background: on ? "var(--brand-soft)" : "var(--surface)",
                            color: on ? "var(--brand-ink)" : "var(--ink-2)",
                            borderColor: on ? "var(--brand-line)" : "var(--line)",
                          }}
                        >
                          {g.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button type="submit" disabled={savingProf} className="mv-btn mv-btn-primary w-full">
                  Save Workspace Preferences
                </button>
              </form>
            </section>
          </div>

          {recs.length > 0 && (
            <section aria-label="Taste recommendations" className="space-y-3">
              <div>
                <div className="eyebrow-label">Cosine-Similarity Engine</div>
                <h2 className="mt-0.5 text-lg font-bold">Unseen Matches From Your Ledger</h2>
              </div>
              <div className="mv-film-grid">
                {recs.slice(0, 6).map((r) => (
                  <FilmCard
                    key={r.movie.id}
                    movie={r.movie}
                    matchScore={r.matchScore}
                    reasons={r.reasons}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
