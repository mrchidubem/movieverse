import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { MovieSummary, UserPublic, VideoItem } from "@movieverse/shared";
import { api, setCsrfToken } from "../lib/api";

export interface ToastItem {
  id: number;
  text: string;
  tone: "default" | "error";
}

interface SessionContextValue {
  user: UserPublic | null;
  ready: boolean;
  busyAuth: boolean;
  region: string;
  setRegion: (code: string) => void;
  theme: "light" | "dark";
  toggleTheme: () => void;
  rail: boolean;
  toggleRail: () => void;
  viewMode: "grid" | "table";
  setViewMode: (v: "grid" | "table") => void;
  watchlistSet: Set<number>;
  favoriteSet: Set<number>;
  diaryRatings: Record<number, number | null>;
  refreshLibraryStatus: () => Promise<void>;
  login: (email: string, password: string) => Promise<boolean>;
  register: (name: string, email: string, password: string) => Promise<boolean>;
  launchDemo: () => Promise<boolean>;
  logout: () => Promise<void>;
  updateUserState: (u: UserPublic) => void;
  toggleWatchlist: (movie: MovieSummary) => Promise<void>;
  toggleFavorite: (movie: MovieSummary) => Promise<void>;
  toast: (text: string, tone?: "default" | "error") => void;
  toasts: ToastItem[];
  authModal: "login" | "register" | null;
  setAuthModal: (m: "login" | "register" | null) => void;
  logModalMovie: (MovieSummary & { runtime?: number | null }) | null;
  setLogModalMovie: (m: (MovieSummary & { runtime?: number | null }) | null) => void;
  trailerModal: { title: string; video: VideoItem } | null;
  setTrailerModal: (v: { title: string; video: VideoItem } | null) => void;
  inspectorMovieId: number | null;
  setInspectorMovieId: (id: number | null) => void;
  paletteOpen: boolean;
  setPaletteOpen: (open: boolean) => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

let toastSeq = 1;

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserPublic | null>(null);
  const [ready, setReady] = useState(false);
  const [busyAuth, setBusyAuth] = useState(false);
  const [region, setRegionState] = useState<string>(() => {
    try {
      return localStorage.getItem("mv:region") || "NG";
    } catch {
      return "NG";
    }
  });
  const [theme, setTheme] = useState<"light" | "dark">(() =>
    document.documentElement.dataset.theme === "dark" ? "dark" : "light"
  );
  const [rail, setRail] = useState<boolean>(() => {
    try {
      return localStorage.getItem("mv:rail") === "1";
    } catch {
      return false;
    }
  });
  const [viewMode, setViewModeState] = useState<"grid" | "table">(() => {
    try {
      return localStorage.getItem("mv:view") === "table" ? "table" : "grid";
    } catch {
      return "grid";
    }
  });

  const [watchlistSet, setWatchlistSet] = useState<Set<number>>(new Set());
  const [favoriteSet, setFavoriteSet] = useState<Set<number>>(new Set());
  const [diaryRatings, setDiaryRatings] = useState<Record<number, number | null>>({});
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [authModal, setAuthModal] = useState<"login" | "register" | null>(null);
  const [logModalMovie, setLogModalMovie] = useState<(MovieSummary & { runtime?: number | null }) | null>(null);
  const [trailerModal, setTrailerModal] = useState<{ title: string; video: VideoItem } | null>(null);
  const [inspectorMovieId, setInspectorMovieId] = useState<number | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const toast = useCallback((text: string, tone: "default" | "error" = "default") => {
    const id = ++toastSeq;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem("mv:theme", next);
      } catch {}
      return next;
    });
  }, []);

  const toggleRail = useCallback(() => {
    setRail((prev) => {
      const next = !prev;
      document.documentElement.dataset.rail = next ? "1" : "0";
      try {
        localStorage.setItem("mv:rail", next ? "1" : "0");
      } catch {}
      return next;
    });
  }, []);

  const setViewMode = useCallback((v: "grid" | "table") => {
    setViewModeState(v);
    try {
      localStorage.setItem("mv:view", v);
    } catch {}
  }, []);

  const setRegion = useCallback((code: string) => {
    const clean = code.toUpperCase().slice(0, 2);
    setRegionState(clean);
    try {
      localStorage.setItem("mv:region", clean);
    } catch {}
  }, []);

  const refreshLibraryStatus = useCallback(async () => {
    try {
      const st = await api.libraryStatus();
      setWatchlistSet(new Set(st.watchlistIds));
      setFavoriteSet(new Set(st.favoriteIds));
      const map: Record<number, number | null> = {};
      for (const [k, v] of Object.entries(st.diaryRatings)) {
        map[Number(k)] = v;
      }
      setDiaryRatings(map);
    } catch {
      setWatchlistSet(new Set());
      setFavoriteSet(new Set());
      setDiaryRatings({});
    }
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const me = await api.me();
        if (!alive) return;
        setCsrfToken(me.csrfToken);
        setUser(me.user);
        if (me.user?.region) {
          setRegionState(me.user.region);
        } else if (me.viewerRegion && !localStorage.getItem("mv:region")) {
          setRegionState(me.viewerRegion);
        }
        if (me.user) {
          await refreshLibraryStatus();
        }
      } catch {
        // Cold boot
      } finally {
        if (alive) setReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [refreshLibraryStatus]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName || "";
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(tag);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
        return;
      }
      if (e.key === "[" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        toggleRail();
        return;
      }
      if (e.key === "Escape") {
        setPaletteOpen(false);
        setTrailerModal(null);
        setInspectorMovieId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleRail]);

  const login = useCallback(
    async (email: string, password: string) => {
      setBusyAuth(true);
      try {
        const res = await api.login({ email, password });
        setCsrfToken(res.csrfToken);
        setUser(res.user);
        if (res.user.region) setRegion(res.user.region);
        await refreshLibraryStatus();
        setAuthModal(null);
        toast(`Signed in as ${res.user.name}`);
        return true;
      } catch (err) {
        toast(err instanceof Error ? err.message : "Sign in failed", "error");
        return false;
      } finally {
        setBusyAuth(false);
      }
    },
    [refreshLibraryStatus, setRegion, toast]
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      setBusyAuth(true);
      try {
        const res = await api.register({ name, email, password, region });
        setCsrfToken(res.csrfToken);
        setUser(res.user);
        await refreshLibraryStatus();
        setAuthModal(null);
        toast(`Workspace created for ${res.user.name}`);
        return true;
      } catch (err) {
        toast(err instanceof Error ? err.message : "Registration failed", "error");
        return false;
      } finally {
        setBusyAuth(false);
      }
    },
    [refreshLibraryStatus, region, toast]
  );

  const launchDemo = useCallback(async () => {
    setBusyAuth(true);
    try {
      const res = await api.launchDemo();
      setCsrfToken(res.csrfToken);
      setUser(res.user);
      await refreshLibraryStatus();
      setAuthModal(null);
      toast("Demo Screening Workspace active · Adaeze Okafor");
      return true;
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not launch demo workspace", "error");
      return false;
    } finally {
      setBusyAuth(false);
    }
  }, [refreshLibraryStatus, toast]);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {}
    setCsrfToken(null);
    setUser(null);
    setWatchlistSet(new Set());
    setFavoriteSet(new Set());
    setDiaryRatings({});
    toast("Session closed");
  }, [toast]);

  const toggleWatchlist = useCallback(
    async (movie: MovieSummary) => {
      if (!user) {
        setAuthModal("login");
        return;
      }
      const has = watchlistSet.has(movie.id);
      setWatchlistSet((prev) => {
        const next = new Set(prev);
        has ? next.delete(movie.id) : next.add(movie.id);
        return next;
      });
      try {
        if (has) {
          await api.removeWatchlist(movie.id);
          toast(`Removed "${movie.title}" from Watchlist`);
        } else {
          await api.addWatchlist({
            movieId: movie.id,
            title: movie.title,
            posterPath: movie.posterPath,
            backdropPath: movie.backdropPath,
            releaseDate: movie.releaseDate,
            voteAverage: movie.voteAverage,
            genreIds: movie.genreIds || [],
            director: movie.director || "",
            note: "",
            priority: "normal",
          });
          toast(`Added "${movie.title}" to Watchlist`);
        }
      } catch (err) {
        await refreshLibraryStatus();
        toast(err instanceof Error ? err.message : "Could not update Watchlist", "error");
      }
    },
    [refreshLibraryStatus, toast, user, watchlistSet]
  );

  const toggleFavorite = useCallback(
    async (movie: MovieSummary) => {
      if (!user) {
        setAuthModal("login");
        return;
      }
      const has = favoriteSet.has(movie.id);
      setFavoriteSet((prev) => {
        const next = new Set(prev);
        has ? next.delete(movie.id) : next.add(movie.id);
        return next;
      });
      try {
        if (has) {
          await api.removeFavorite(movie.id);
          toast(`Removed "${movie.title}" from Favorites`);
        } else {
          await api.addFavorite({
            movieId: movie.id,
            title: movie.title,
            posterPath: movie.posterPath,
            backdropPath: movie.backdropPath,
            releaseDate: movie.releaseDate,
            voteAverage: movie.voteAverage,
            genreIds: movie.genreIds || [],
            director: movie.director || "",
          });
          toast(`Saved "${movie.title}" to Favorites`);
        }
      } catch (err) {
        await refreshLibraryStatus();
        toast(err instanceof Error ? err.message : "Could not update Favorites", "error");
      }
    },
    [favoriteSet, refreshLibraryStatus, toast, user]
  );

  const value = useMemo<SessionContextValue>(
    () => ({
      user,
      ready,
      busyAuth,
      region,
      setRegion,
      theme,
      toggleTheme,
      rail,
      toggleRail,
      viewMode,
      setViewMode,
      watchlistSet,
      favoriteSet,
      diaryRatings,
      refreshLibraryStatus,
      login,
      register,
      launchDemo,
      logout,
      updateUserState: setUser,
      toggleWatchlist,
      toggleFavorite,
      toast,
      toasts,
      authModal,
      setAuthModal,
      logModalMovie,
      setLogModalMovie,
      trailerModal,
      setTrailerModal,
      inspectorMovieId,
      setInspectorMovieId,
      paletteOpen,
      setPaletteOpen,
    }),
    [
      user,
      ready,
      busyAuth,
      region,
      setRegion,
      theme,
      toggleTheme,
      rail,
      toggleRail,
      viewMode,
      setViewMode,
      watchlistSet,
      favoriteSet,
      diaryRatings,
      refreshLibraryStatus,
      login,
      register,
      launchDemo,
      logout,
      toggleWatchlist,
      toggleFavorite,
      toast,
      toasts,
      authModal,
      logModalMovie,
      trailerModal,
      inspectorMovieId,
      paletteOpen,
    ]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside SessionProvider");
  return ctx;
}
