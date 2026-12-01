import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Download, LogOut, Plus, Sparkles, Star, Trash2 } from "lucide-react";
import { GENRES, REGIONS, type TasteRecommendation } from "@movieverse/shared";
import { api } from "../lib/api";
import { useSession } from "../context/SessionContext";
import { FilmCard, PosterShelf } from "../components/FilmCard";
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
  } | null>(null);
  const [recs, setRecs] = useState<TasteRecommendation[]>([]);
  const [diary, setDiary] = useState<Awaited<ReturnType<typeof api.diary>>["entries"]>([]);
  const [watchlist, setWatchlist] = useState<Awaited<ReturnType<typeof api.watchlist>>["items"]>([]);
  const [favorites, setFavorites] = useState<Awaited<ReturnType<typeof api.favorites>>["items"]>([]);
  const [loading, setLoading] = useState(false);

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
      toast("Could not refresh library", "error");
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
      <div className="mv-card mx-auto max-w-xl p-8 sm:p-10 text-center space-y-4 mt-4">
        <h1 className="h-display text-2xl sm:text-3xl">Your Film Library</h1>
        <p className="mx-auto max-w-md text-xs sm:text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
          Keep a half-star film diary, save titles to your Watchlist, export Letterboxd CSVs, and see recommendations shaped around your taste.
        </p>
        <div className="pt-1 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            disabled={busyAuth}
            onClick={() => void launchDemo()}
            className="mv-btn mv-btn-primary"
          >
            <Sparkles size={14} aria-hidden="true" />
            <span>Open Demo Profile</span>
          </button>
          <button type="button" onClick={() => setAuthModal("login")} className="mv-btn">
            Sign in
          </button>
          <button type="button" onClick={() => setAuthModal("register")} className="mv-btn">
            Create account
          </button>
        </div>
      </div>
    );
  }

  const removeEntry = async (id: string) => {
    try {
      await api.deleteDiary(id);
      await refreshLibraryStatus();
      await loadAll();
      toast("Removed diary entry");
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
      toast("Saved preferences");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not update profile", "error");
    } finally {
      setSavingProf(false);
    }
  };

  return (
    <div className="space-y-7">
      {/* Calm Single-Header Summary (Zero KPI Boxes) */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="h-display text-2xl sm:text-3xl">{user.name}</h1>
          <div
            className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono-num"
            style={{ color: "var(--muted)" }}
          >
            <span>@{user.handle}</span>
            <span>·</span>
            <span>{analytics?.totalFilmsLogged ?? diary.length} films logged</span>
            <span>·</span>
            <span>{analytics?.totalHoursWatched ?? 0}h watched</span>
            {analytics?.averageRatingStars ? (
              <>
                <span>·</span>
                <span>{analytics.averageRatingStars} ★ avg</span>
              </>
            ) : null}
          </div>
          {user.bio && (
            <p className="mt-2 mb-0 max-w-xl text-xs sm:text-sm font-sans" style={{ color: "var(--ink-2)" }}>
              {user.bio}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/v1/library/diary/export.csv"
            download="movieverse-diary.csv"
            className="mv-btn mv-btn-sm"
          >
            <Download size={13} aria-hidden="true" />
            <span>Export CSV</span>
          </a>
          <button type="button" onClick={() => void logout()} className="mv-btn mv-btn-sm">
            <LogOut size={13} aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </header>

      {/* Clean Underline Tabs */}
      <nav className="mv-tabs" aria-label="Library sections">
        <button
          type="button"
          aria-current={activeTab === "diary" ? "page" : undefined}
          onClick={() => setSearchParams({ tab: "diary" })}
        >
          Diary ({diary.length})
        </button>
        <button
          type="button"
          aria-current={activeTab === "watchlist" ? "page" : undefined}
          onClick={() => setSearchParams({ tab: "watchlist" })}
        >
          Watchlist ({watchlist.length})
        </button>
        <Link to="/taste">Taste Profile</Link>
        <button
          type="button"
          aria-current={activeTab === "favorites" || activeTab === "stats" ? "page" : undefined}
          onClick={() => setSearchParams({ tab: "favorites" })}
        >
          Favorites &amp; Settings ({favorites.length})
        </button>
      </nav>

      {/* TAB 1: Chronological Film Diary */}
      {activeTab === "diary" && (
        <section aria-label="Film diary">
          {loading ? (
            <div className="mv-card h-44 animate-pulse" />
          ) : diary.length === 0 ? (
            <div className="mv-card p-10 text-center">
              <h2 className="text-base font-semibold">Your film diary is empty</h2>
              <p className="mt-1 mb-4 text-xs" style={{ color: "var(--muted)" }}>
                Browse the catalog and log your first film with a half-star rating.
              </p>
              <Link to="/explore" className="mv-btn mv-btn-primary">
                Browse Films
              </Link>
            </div>
          ) : (
            <div className="mv-card overflow-hidden">
              <div className="mv-table-wrap">
                <table className="mv-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Film</th>
                      <th>Director</th>
                      <th>Rating</th>
                      <th>Notes</th>
                      <th style={{ textAlign: "right" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {diary.map((e) => (
                      <tr key={e.id}>
                        <td className="font-mono-num text-xs whitespace-nowrap" style={{ color: "var(--muted)" }}>
                          <div>{e.watchedOn}</div>
                          {e.rewatch && (
                            <span className="text-[10.5px]" style={{ color: "var(--muted)" }}>
                              Rewatch
                            </span>
                          )}
                        </td>
                        <td>
                          <div className="flex items-center gap-3 min-w-[190px]">
                            <Link
                              to={`/movie/${e.movieId}`}
                              className="w-8 shrink-0 overflow-hidden rounded-md"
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
                              Watched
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
                              aria-label={`Preview ${e.title}`}
                            >
                              Preview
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

      {/* TAB 2: Watchlist */}
      {activeTab === "watchlist" && (
        <section aria-label="Saved watchlist">
          {watchlist.length === 0 ? (
            <div className="mv-card p-10 text-center">
              <h2 className="text-base font-semibold">Nothing in your Watchlist yet</h2>
              <p className="mt-1 mb-4 text-xs" style={{ color: "var(--muted)" }}>
                Save upcoming releases or streaming picks from any poster.
              </p>
              <Link to="/explore" className="mv-btn mv-btn-primary">
                Browse Films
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
                      className="w-13 shrink-0 overflow-hidden rounded-lg"
                      style={{ border: "1px solid var(--line)" }}
                    >
                      <PosterArtwork path={w.posterPath} title={w.title} />
                    </Link>
                    <div className="flex-1 min-w-0">
                      <Link
                        to={`/movie/${w.movieId}`}
                        className="block font-semibold truncate no-underline hover:underline"
                        style={{ color: "var(--ink)" }}
                      >
                        {w.title}
                      </Link>
                      <div className="mt-0.5 text-xs font-mono-num" style={{ color: "var(--muted)" }}>
                        {w.releaseDate?.slice(0, 4) || "—"}
                        {w.director ? ` · ${w.director}` : ""}
                      </div>
                      {w.note && (
                        <p className="mt-1 mb-0 text-xs truncate" style={{ color: "var(--ink-2)" }}>
                          {w.note}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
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
                        onClick={() => void toggleWatchlist(asSummary).then(() => loadAll())}
                        className="mv-iconbtn"
                        style={{ width: 30, height: 30 }}
                        aria-label={`Remove ${w.title} from Watchlist`}
                        title="Remove"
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

      {/* TAB 3: Favorites & Profile Settings */}
      {(activeTab === "favorites" || activeTab === "stats") && (
        <div className="space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <section aria-label="Favorite films" className="lg:col-span-7 space-y-4">
              <h2 className="text-base font-semibold">All-Time Favorites ({favorites.length})</h2>
              {favorites.length === 0 ? (
                <div className="mv-card p-8 text-xs" style={{ color: "var(--muted)" }}>
                  Mark any film as a Favorite on its film page to keep it on your shelf.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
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
                <h2 className="text-base font-semibold">Profile &amp; Preferences</h2>

                <div>
                  <label htmlFor="mv-prof-name" className="mb-1 block text-xs font-medium">
                    Name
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
                    Home country
                  </label>
                  <select
                    id="mv-prof-region"
                    value={profRegion}
                    onChange={(e) => setProfRegion(e.target.value)}
                    className="mv-select"
                  >
                    {REGIONS.map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.name} ({r.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="mv-prof-bio" className="mb-1 block text-xs font-medium">
                    Bio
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
                  <span className="mb-1.5 block text-xs font-medium">Favorite genres</span>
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
                            background: on ? "var(--brand)" : "var(--surface)",
                            color: on ? "var(--on-brand)" : "var(--ink-2)",
                            borderColor: on ? "var(--brand)" : "var(--line)",
                          }}
                        >
                          {g.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button type="submit" disabled={savingProf} className="mv-btn mv-btn-primary w-full">
                  Save Preferences
                </button>
              </form>
            </section>
          </div>

          {recs.length > 0 && (
            <section aria-label="Taste recommendations" className="space-y-4">
              <h2 className="text-base font-semibold">Recommended for You</h2>
              <PosterShelf
                items={recs.slice(0, 6).map((r) => ({
                  movie: r.movie,
                  matchScore: r.matchScore,
                  reasons: r.reasons,
                }))}
              />
            </section>
          )}
        </div>
      )}
    </div>
  );
}
