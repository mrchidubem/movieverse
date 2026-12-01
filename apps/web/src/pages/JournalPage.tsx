import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Download, LogOut, Plus, Sparkles, Trash2 } from "lucide-react";
import { GENRES, REGIONS, type TasteRecommendation } from "@movieverse/shared";
import { api } from "../lib/api";
import { useSession } from "../context/SessionContext";
import { FilmCard } from "../components/FilmCard";
import { PosterArtwork } from "../components/PosterArtwork";

type JournalTab = "stats" | "diary" | "watchlist" | "favorites";

export function JournalPage() {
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
    toast,
  } = useSession();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = (searchParams.get("tab") as JournalTab | null) || "stats";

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

  // Profile editor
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
      toast("Could not refresh journal data", "error");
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
      <div className="mv-container pt-10">
        <div className="mv-card mx-auto max-w-2xl p-6 sm:p-10 text-center">
          <div className="text-xs font-mono-num uppercase tracking-wider" style={{ color: "var(--accent)" }}>
            Personal Screening Archive
          </div>
          <h1 className="mt-2 mb-2 font-serif-editorial text-4xl font-normal">
            Your film diary, watchlist &amp; taste graph
          </h1>
          <p className="mx-auto mb-6 max-w-lg text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
            Log watched films with half-star precision, track regional releases, export Letterboxd-compatible CSVs, and inspect explainable cosine-similarity recommendations.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={busyAuth}
              onClick={() => void launchDemo()}
              className="mv-btn mv-btn-primary"
            >
              <Sparkles size={15} aria-hidden="true" />
              <span>Launch 1-Click Demo Journal</span>
            </button>
            <button type="button" onClick={() => setAuthModal("login")} className="mv-btn">
              Sign in with email
            </button>
            <button type="button" onClick={() => setAuthModal("register")} className="mv-btn">
              Create account
            </button>
          </div>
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
      toast("Saved profile preferences");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not update profile", "error");
    } finally {
      setSavingProf(false);
    }
  };

  const maxHist = Math.max(
    1,
    ...Object.values(analytics?.ratingHistogram || { "1": 1 })
  );

  return (
    <div className="mv-container pt-6">
      {/* Journal Header */}
      <header className="mv-card mb-6 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="mv-chip mv-chip-accent font-mono-num">
              {user.isDemo ? "Sandboxed Demo Workspace" : "Personal Archive"}
            </span>
            <span className="text-xs font-mono-num" style={{ color: "var(--muted)" }}>
              @{user.handle} · Region {user.region}
            </span>
          </div>
          <h1 className="mt-2 mb-1 font-serif-editorial text-3xl sm:text-4xl font-normal">
            {user.name}'s Film Journal
          </h1>
          {user.bio && (
            <p className="m-0 max-w-2xl text-xs sm:text-sm" style={{ color: "var(--muted)" }}>
              {user.bio}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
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

      {/* Domain Sub-Tabs */}
      <div
        role="tablist"
        aria-label="Journal sections"
        className="mb-6 flex flex-wrap gap-1.5"
      >
        {(
          [
            ["stats", "Taste & Analytics"],
            ["diary", `Film Diary (${diary.length})`],
            ["watchlist", `Watchlist (${watchlist.length})`],
            ["favorites", `Favorites & Settings (${favorites.length})`],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tabParam === k}
            onClick={() => setSearchParams({ tab: k })}
            className="mv-btn"
            style={{
              background: tabParam === k ? "var(--accent)" : "var(--surface)",
              color: tabParam === k ? "var(--on-accent)" : "var(--ink-2)",
              borderColor: tabParam === k ? "var(--accent)" : "var(--line)",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: Taste & Analytics */}
      {tabParam === "stats" && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              ["Films Logged", analytics?.totalFilmsLogged ?? 0, "Total diary entries"],
              ["Hours Watched", `${analytics?.totalHoursWatched ?? 0} h`, "Cumulative runtime"],
              ["Mean Rating", `${analytics?.averageRatingStars ?? 0} ★`, "Half-star scale"],
              ["Rewatches", analytics?.rewatchCount ?? 0, "Revisited screenings"],
              ["Favorites", analytics?.favoritesCount ?? 0, "All-time shelf"],
            ].map(([label, val, sub]) => (
              <div key={String(label)} className="mv-card p-4">
                <div className="text-xs font-medium" style={{ color: "var(--muted)" }}>
                  {label}
                </div>
                <div className="mt-1 font-mono-num text-2xl font-semibold">{val}</div>
                <div className="mt-0.5 text-[11px]" style={{ color: "var(--muted)" }}>
                  {sub}
                </div>
              </div>
            ))}
          </div>

          {/* Histogram + Genre Affinity + Top Directors */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <section aria-label="Rating distribution" className="mv-card p-5">
              <h2 className="m-0 mb-1 font-serif-editorial text-2xl font-normal">
                Rating distribution
              </h2>
              <p className="m-0 mb-4 text-xs" style={{ color: "var(--muted)" }}>
                0.5 ★ to 5.0 ★ across logged screenings
              </p>
              <div className="flex items-end gap-1.5 h-32 pt-4">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((h) => {
                  const count = analytics?.ratingHistogram?.[String(h)] || 0;
                  const pct = Math.max(6, Math.round((count / maxHist) * 100));
                  return (
                    <div key={h} className="flex-1 flex flex-col items-center gap-1">
                      <span className="text-[10px] font-mono-num" style={{ color: "var(--muted)" }}>
                        {count || ""}
                      </span>
                      <div className="w-full h-20 flex items-end rounded bg-[var(--sunk)] overflow-hidden">
                        <div
                          style={{
                            height: `${count ? pct : 4}%`,
                            width: "100%",
                            background: count ? "var(--accent)" : "transparent",
                          }}
                        />
                      </div>
                      <span className="text-[10px] font-mono-num" style={{ color: "var(--muted)" }}>
                        {(h / 2).toFixed(1)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            <section aria-label="Top genres" className="mv-card p-5">
              <h2 className="m-0 mb-1 font-serif-editorial text-2xl font-normal">
                Genre affinity
              </h2>
              <p className="m-0 mb-4 text-xs" style={{ color: "var(--muted)" }}>
                Weighted by diary frequency and rating
              </p>
              <div className="space-y-2.5">
                {(analytics?.topGenres || []).map((g) => (
                  <div key={g.id}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium">{g.name}</span>
                      <span className="font-mono-num" style={{ color: "var(--muted)" }}>
                        {g.count} films · {g.avgStars.toFixed(1)} ★
                      </span>
                    </div>
                    <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--sunk)" }}>
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, Math.round((g.count / Math.max(1, diary.length)) * 140))}%`,
                          background: "var(--accent)",
                        }}
                      />
                    </div>
                  </div>
                ))}
                {!analytics?.topGenres?.length && (
                  <p className="text-xs" style={{ color: "var(--muted)" }}>
                    Log films to compute genre vectors.
                  </p>
                )}
              </div>
            </section>

            <section aria-label="Most watched directors" className="mv-card p-5">
              <h2 className="m-0 mb-1 font-serif-editorial text-2xl font-normal">
                Recurring auteurs
              </h2>
              <p className="m-0 mb-4 text-xs" style={{ color: "var(--muted)" }}>
                Filmmakers appearing across your diary
              </p>
              <div className="space-y-2">
                {(analytics?.topDirectors || []).map((d) => (
                  <div
                    key={d.name}
                    className="flex items-center justify-between rounded-lg px-3 py-2 text-xs"
                    style={{ background: "var(--raised)", border: "1px solid var(--line)" }}
                  >
                    <span className="font-semibold">{d.name}</span>
                    <span className="mv-chip font-mono-num">{d.count} logged</span>
                  </div>
                ))}
                {!analytics?.topDirectors?.length && (
                  <p className="text-xs" style={{ color: "var(--muted)" }}>
                    Director breakdown appears once films are logged.
                  </p>
                )}
              </div>
            </section>
          </div>

          {/* Explainable Taste Recommendations */}
          {recs.length > 0 && (
            <section aria-label="Taste recommendations">
              <h2 className="m-0 mb-1 font-serif-editorial text-3xl font-normal">
                Recommended from your taste vector
              </h2>
              <p className="m-0 mb-4 text-xs" style={{ color: "var(--muted)" }}>
                Unseen titles ranked by cosine similarity against your genre, decade, and director weights
              </p>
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

      {/* TAB 2: Film Diary */}
      {tabParam === "diary" && (
        <section aria-label="Chronological film diary" className="space-y-3">
          {loading ? (
            <div className="mv-card h-40 animate-pulse" />
          ) : diary.length === 0 ? (
            <div className="mv-card p-10 text-center">
              <p className="m-0 font-serif-editorial text-2xl">Your diary is empty.</p>
              <Link to="/explore" className="mv-btn mv-btn-primary mt-3">
                Find a film to log
              </Link>
            </div>
          ) : (
            diary.map((e) => (
              <article
                key={e.id}
                className="mv-card p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4"
              >
                <Link to={`/movie/${e.movieId}`} className="w-16 shrink-0 overflow-hidden rounded-lg">
                  <PosterArtwork path={e.posterPath} title={e.title} year={e.releaseYear} />
                </Link>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num" style={{ color: "var(--muted)" }}>
                    <span>{e.watchedOn}</span>
                    {e.ratingHalf ? (
                      <span className="mv-chip mv-chip-gold">
                        {(e.ratingHalf / 2).toFixed(1)} ★
                      </span>
                    ) : null}
                    {e.rewatch && <span className="mv-chip">Rewatch</span>}
                    {e.director && <span>Dir. {e.director}</span>}
                  </div>
                  <Link
                    to={`/movie/${e.movieId}`}
                    className="mt-1 block font-serif-editorial text-2xl no-underline hover:underline"
                    style={{ color: "var(--ink)" }}
                  >
                    {e.title}{" "}
                    {e.releaseYear ? (
                      <span className="font-mono-num text-sm" style={{ color: "var(--muted)" }}>
                        ({e.releaseYear})
                      </span>
                    ) : null}
                  </Link>
                  {e.notes && (
                    <p className="mt-1 mb-0 text-xs sm:text-sm leading-relaxed" style={{ color: "var(--ink-2)" }}>
                      {e.notes}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void removeEntry(e.id)}
                  className="mv-iconbtn"
                  aria-label={`Delete diary entry for ${e.title}`}
                  title="Delete entry"
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </article>
            ))
          )}
        </section>
      )}

      {/* TAB 3: Watchlist */}
      {tabParam === "watchlist" && (
        <section aria-label="Saved watchlist">
          {watchlist.length === 0 ? (
            <div className="mv-card p-10 text-center">
              <p className="m-0 font-serif-editorial text-2xl">No films in your Watchlist yet.</p>
              <Link to="/explore" className="mv-btn mv-btn-primary mt-3">
                Explore Catalog
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {watchlist.map((w) => (
                <article key={w.movieId} className="mv-card p-4 flex items-center gap-4">
                  <Link to={`/movie/${w.movieId}`} className="w-16 shrink-0 overflow-hidden rounded-lg">
                    <PosterArtwork path={w.posterPath} title={w.title} />
                  </Link>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      {w.priority === "high" && (
                        <span className="mv-chip mv-chip-accent font-mono-num">High Priority</span>
                      )}
                      <span className="text-xs font-mono-num" style={{ color: "var(--muted)" }}>
                        {w.releaseDate?.slice(0, 4) || "—"}
                      </span>
                    </div>
                    <Link
                      to={`/movie/${w.movieId}`}
                      className="mt-1 block font-semibold truncate no-underline hover:underline"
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
                  <button
                    type="button"
                    onClick={() =>
                      setLogModalMovie({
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
                      })
                    }
                    className="mv-btn mv-btn-sm"
                  >
                    <Plus size={13} aria-hidden="true" />
                    <span>Log</span>
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: Favorites & Profile Settings */}
      {tabParam === "favorites" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section aria-label="Favorite films" className="lg:col-span-7">
            <h2 className="m-0 mb-3 font-serif-editorial text-2xl font-normal">
              All-time favorites ({favorites.length})
            </h2>
            {favorites.length === 0 ? (
              <div className="mv-card p-8 text-sm" style={{ color: "var(--muted)" }}>
                Tap the heart icon on any film to add it to your favorites shelf.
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
              <h2 className="m-0 font-serif-editorial text-2xl font-normal">
                Archive preferences
              </h2>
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
                  Bio &amp; screening notes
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
                  Preferred genres (seeds your taste vector)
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
                          background: on ? "var(--accent-soft)" : "var(--surface)",
                          color: on ? "var(--accent-ink)" : "var(--ink-2)",
                          borderColor: on ? "var(--accent)" : "var(--line)",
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
      )}
    </div>
  );
}
