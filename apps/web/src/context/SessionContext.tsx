import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type {
  FilmAlertItem,
  MovieSummary,
  NotificationItem,
  NotificationPrefs,
  NotificationPrefsUpdate,
  UserPublic,
  VideoItem,
} from "@movieverse/shared";
import { api, setCsrfToken } from "../lib/api";

export interface ToastItem {
  id: number;
  text: string;
  tone: "default" | "error";
}

const DEFAULT_PREFS: NotificationPrefs = {
  notifyWatchlistDrops: true,
  notifyDailyDrops: true,
  notifyStreamingArrivals: true,
  browserPushEnabled: false,
  preferredLanguages: ["en"],
  trackedRegions: ["NG", "US", "GB"],
};

interface SessionContextValue {
  user: UserPublic | null;
  ready: boolean;
  busyAuth: boolean;
  region: string;
  setRegion: (code: string) => void;
  theme: "light" | "dark";
  toggleTheme: () => void;
  viewMode: "grid" | "table";
  setViewMode: (v: "grid" | "table") => void;
  watchlistSet: Set<number>;
  favoriteSet: Set<number>;
  alertSet: Set<number>;
  diaryRatings: Record<number, number | null>;
  notifications: NotificationItem[];
  unreadCount: number;
  notificationPrefs: NotificationPrefs;
  filmAlerts: FilmAlertItem[];
  refreshLibraryStatus: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  updateNotificationPrefs: (patch: NotificationPrefsUpdate) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  toggleFilmAlert: (movie: MovieSummary, channel?: "any" | "streaming" | "theatrical") => Promise<void>;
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

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPrefs>(DEFAULT_PREFS);
  const [filmAlerts, setFilmAlerts] = useState<FilmAlertItem[]>([]);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [authModal, setAuthModal] = useState<"login" | "register" | null>(null);
  const [logModalMovie, setLogModalMovie] = useState<(MovieSummary & { runtime?: number | null }) | null>(null);
  const [trailerModal, setTrailerModal] = useState<{ title: string; video: VideoItem } | null>(null);
  const [inspectorMovieId, setInspectorMovieId] = useState<number | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const alertSet = useMemo(() => new Set(filmAlerts.map((a) => a.movieId)), [filmAlerts]);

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

  const refreshNotifications = useCallback(async () => {
    try {
      const res = await api.notifications(region);
      setNotifications(res.items);
      setUnreadCount(res.unreadCount);
      setNotificationPrefs(res.prefs);
      setFilmAlerts(res.alerts);
    } catch {
      setNotifications([]);
      setUnreadCount(0);
    }
  }, [region]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const me = await api.me();
        if (!alive) return;
        setCsrfToken(me.csrfToken);
        setUser(me.user);
        const activeReg = me.user?.region || me.viewerRegion || "NG";
        if (me.user?.region) {
          setRegionState(me.user.region);
        } else if (me.viewerRegion && !localStorage.getItem("mv:region")) {
          setRegionState(me.viewerRegion);
        }
        if (me.user) {
          await Promise.all([
            refreshLibraryStatus(),
            api.notifications(activeReg).then((n) => {
              if (!alive) return;
              setNotifications(n.items);
              setUnreadCount(n.unreadCount);
              setNotificationPrefs(n.prefs);
              setFilmAlerts(n.alerts);
            }),
          ]);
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
    if (user) {
      void refreshNotifications();
    }
  }, [user, region, refreshNotifications]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName || "";
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(tag);
      if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") || (e.key === "/" && !typing)) {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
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
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      setBusyAuth(true);
      try {
        const res = await api.login({ email, password });
        setCsrfToken(res.csrfToken);
        setUser(res.user);
        if (res.user.region) setRegion(res.user.region);
        await Promise.all([refreshLibraryStatus(), refreshNotifications()]);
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
    [refreshLibraryStatus, refreshNotifications, setRegion, toast]
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      setBusyAuth(true);
      try {
        const res = await api.register({ name, email, password, region });
        setCsrfToken(res.csrfToken);
        setUser(res.user);
        await Promise.all([refreshLibraryStatus(), refreshNotifications()]);
        setAuthModal(null);
        toast(`Welcome, ${res.user.name}`);
        return true;
      } catch (err) {
        toast(err instanceof Error ? err.message : "Registration failed", "error");
        return false;
      } finally {
        setBusyAuth(false);
      }
    },
    [refreshLibraryStatus, refreshNotifications, region, toast]
  );

  const launchDemo = useCallback(async () => {
    setBusyAuth(true);
    try {
      const res = await api.launchDemo();
      setCsrfToken(res.csrfToken);
      setUser(res.user);
      await Promise.all([refreshLibraryStatus(), refreshNotifications()]);
      setAuthModal(null);
      toast("Demo profile active · Adaeze Okafor");
      return true;
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not launch demo profile", "error");
      return false;
    } finally {
      setBusyAuth(false);
    }
  }, [refreshLibraryStatus, refreshNotifications, toast]);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {}
    setCsrfToken(null);
    setUser(null);
    setWatchlistSet(new Set());
    setFavoriteSet(new Set());
    setDiaryRatings({});
    setNotifications([]);
    setUnreadCount(0);
    setFilmAlerts([]);
    toast("Signed out");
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
          toast(`Saved "${movie.title}" to Watchlist`);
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
          toast(`Added "${movie.title}" to Favorites`);
        }
      } catch (err) {
        await refreshLibraryStatus();
        toast(err instanceof Error ? err.message : "Could not update Favorites", "error");
      }
    },
    [favoriteSet, refreshLibraryStatus, toast, user]
  );

  const toggleFilmAlert = useCallback(
    async (movie: MovieSummary, channel: "any" | "streaming" | "theatrical" = "any") => {
      if (!user) {
        setAuthModal("login");
        return;
      }
      const active = alertSet.has(movie.id);
      try {
        if (active) {
          await api.removeFilmAlert(movie.id);
          setFilmAlerts((prev) => prev.filter((a) => a.movieId !== movie.id));
          toast(`Removed release alert for "${movie.title}"`);
        } else {
          await api.upsertFilmAlert({
            movieId: movie.id,
            title: movie.title,
            posterPath: movie.posterPath,
            releaseDate: movie.releaseDate,
            targetRegion: region,
            channel,
          });
          await refreshNotifications();
          toast(`Alert set · We'll notify you when "${movie.title}" drops in ${region}`);
        }
      } catch (err) {
        toast(err instanceof Error ? err.message : "Could not update alert", "error");
      }
    },
    [alertSet, refreshNotifications, region, toast, user]
  );

  const updatePrefsHandler = useCallback(
    async (patch: NotificationPrefsUpdate) => {
      if (!user) return;
      try {
        if (patch.browserPushEnabled && "Notification" in window && Notification.permission === "default") {
          await Notification.requestPermission().catch(() => {});
        }
        const res = await api.updateNotificationPrefs(patch);
        setNotificationPrefs(res.prefs);
        await refreshNotifications();
        toast("Notification preferences updated");
      } catch (err) {
        toast(err instanceof Error ? err.message : "Could not update notification settings", "error");
      }
    },
    [refreshNotifications, toast, user]
  );

  const markAllReadHandler = useCallback(async () => {
    if (!user) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    try {
      await api.markAllNotificationsRead();
    } catch {}
  }, [user]);

  const markOneReadHandler = useCallback(
    async (id: string) => {
      if (!user) return;
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((prev) => Math.max(0, prev - 1));
      try {
        await api.markNotificationRead(id);
      } catch {}
    },
    [user]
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
      viewMode,
      setViewMode,
      watchlistSet,
      favoriteSet,
      alertSet,
      diaryRatings,
      notifications,
      unreadCount,
      notificationPrefs,
      filmAlerts,
      refreshLibraryStatus,
      refreshNotifications,
      updateNotificationPrefs: updatePrefsHandler,
      markAllNotificationsRead: markAllReadHandler,
      markNotificationRead: markOneReadHandler,
      toggleFilmAlert,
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
      viewMode,
      setViewMode,
      watchlistSet,
      favoriteSet,
      alertSet,
      diaryRatings,
      notifications,
      unreadCount,
      notificationPrefs,
      filmAlerts,
      refreshLibraryStatus,
      refreshNotifications,
      updatePrefsHandler,
      markAllReadHandler,
      markOneReadHandler,
      toggleFilmAlert,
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
