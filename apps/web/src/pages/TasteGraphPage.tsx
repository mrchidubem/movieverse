import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Download, Sparkles } from "lucide-react";
import type { TasteRecommendation } from "@movieverse/shared";
import { api } from "../lib/api";
import { useSession } from "../context/SessionContext";
import { CatalogCollection } from "../components/FilmCard";

const RADAR_AXES = [
  { id: 18, label: "Drama" },
  { id: 878, label: "Sci-Fi" },
  { id: 53, label: "Thriller" },
  { id: 9648, label: "Mystery" },
  { id: 28, label: "Action" },
  { id: 35, label: "Comedy" },
] as const;

function GenreRadarSvg({
  topGenres,
  totalFilms,
}: {
  topGenres: { id: number; name: string; count: number; avgStars: number }[];
  totalFilms: number;
}) {
  const cx = 140;
  const cy = 132;
  const maxR = 86;

  const values = RADAR_AXES.map((ax) => {
    const found = topGenres.find((g) => g.id === ax.id);
    if (!found || totalFilms === 0) return 0.25;
    const freqRatio = Math.min(1, found.count / Math.max(2, totalFilms * 0.55));
    const qualRatio = found.avgStars > 0 ? found.avgStars / 5 : 0.7;
    return Math.min(0.96, Math.max(0.22, freqRatio * 0.65 + qualRatio * 0.35));
  });

  const pt = (idx: number, ratio: number) => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / RADAR_AXES.length;
    return [cx + Math.cos(angle) * maxR * ratio, cy + Math.sin(angle) * maxR * ratio] as const;
  };

  const userPoly = values
    .map((v, i) => {
      const [x, y] = pt(i, v);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const basePoly = RADAR_AXES.map((_, i) => {
    const [x, y] = pt(i, 0.45);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");

  return (
    <svg
      viewBox="0 0 280 264"
      className="mx-auto block w-full max-w-[280px]"
      role="img"
      aria-label="Six-axis genre taste profile"
    >
      {[0.33, 0.66, 1].map((ring) => (
        <polygon
          key={ring}
          points={RADAR_AXES.map((_, i) => pt(i, ring).map((n) => n.toFixed(1)).join(",")).join(" ")}
          fill="none"
          stroke="var(--line-strong)"
          strokeWidth="1"
          strokeDasharray={ring < 1 ? "3 3" : undefined}
        />
      ))}

      {RADAR_AXES.map((ax, i) => {
        const [x2, y2] = pt(i, 1);
        const [lx, ly] = pt(i, 1.2);
        return (
          <g key={ax.id}>
            <line x1={cx} y1={cy} x2={x2} y2={y2} stroke="var(--line)" strokeWidth="1" />
            <text
              x={lx}
              y={ly + 3}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="560"
              fill="var(--ink-2)"
            >
              {ax.label}
            </text>
          </g>
        );
      })}

      <polygon
        points={basePoly}
        fill="transparent"
        stroke="var(--muted)"
        strokeWidth="1"
        strokeDasharray="3 3"
      />

      <polygon
        points={userPoly}
        fill="var(--brand-soft)"
        stroke="var(--ink)"
        strokeWidth="2"
      />
      {values.map((v, i) => {
        const [x, y] = pt(i, v);
        return <circle key={i} cx={x} cy={y} r="3.2" fill="var(--ink)" />;
      })}
    </svg>
  );
}

function ScreeningCadenceHeatmap({ diaryDates }: { diaryDates: string[] }) {
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const d of diaryDates) {
      m.set(d, (m.get(d) || 0) + 1);
    }
    return m;
  }, [diaryDates]);

  const cells = useMemo(() => {
    const out: { date: string; count: number }[] = [];
    const today = new Date();
    for (let i = 111; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 86_400_000).toISOString().slice(0, 10);
      out.push({ date: d, count: counts.get(d) || 0 });
    }
    return out;
  }, [counts]);

  return (
    <div>
      <div
        className="grid gap-1"
        style={{ gridTemplateColumns: "repeat(16, minmax(0, 1fr))" }}
        role="img"
        aria-label="16-week viewing rhythm"
      >
        {cells.map((c) => (
          <div
            key={c.date}
            title={`${c.date}: ${c.count} film${c.count === 1 ? "" : "s"}`}
            className="aspect-square rounded-[3px]"
            style={{
              background:
                c.count >= 2
                  ? "var(--ink)"
                  : c.count === 1
                    ? "color-mix(in srgb, var(--ink) 55%, var(--surface))"
                    : "var(--raised)",
            }}
          />
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between text-[11px] font-mono-num" style={{ color: "var(--muted)" }}>
        <span>16 weeks ago</span>
        <span>Today</span>
      </div>
    </div>
  );
}

export function TasteGraphPage() {
  const { user, viewMode, launchDemo, busyAuth, setAuthModal } = useSession();
  const [analytics, setAnalytics] = useState<Awaited<ReturnType<typeof api.taste>>["analytics"] | null>(null);
  const [recs, setRecs] = useState<TasteRecommendation[]>([]);
  const [diaryDates, setDiaryDates] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    setLoading(true);
    Promise.all([api.taste(), api.diary()])
      .then(([t, d]) => {
        if (!alive) return;
        setAnalytics(t.analytics);
        setRecs(t.recommendations);
        setDiaryDates(d.entries.map((e) => e.watchedOn));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [user]);

  if (!user) {
    return (
      <div className="mv-card mx-auto max-w-xl p-8 sm:p-10 text-center space-y-4 mt-4">
        <h1 className="h-display text-2xl sm:text-3xl">Your Taste Profile</h1>
        <p className="mx-auto max-w-md text-xs sm:text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
          Open the 1-click Demo Profile to explore a live genre signature, viewing rhythm, rating distribution, and personalized film recommendations.
        </p>
        <div className="flex flex-wrap justify-center gap-2.5 pt-1">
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
        </div>
      </div>
    );
  }

  const maxHist = Math.max(1, ...Object.values(analytics?.ratingHistogram || { "1": 1 }));

  return (
    <div className="space-y-7">
      {/* Calm Unified Header (Matches Library — Zero KPI Boxes) */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="h-display text-2xl sm:text-3xl">{user.name}&apos;s Taste Profile</h1>
          <div
            className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono-num"
            style={{ color: "var(--muted)" }}
          >
            <span>{analytics?.totalFilmsLogged ?? 0} films logged</span>
            <span>·</span>
            <span>{analytics?.totalHoursWatched ?? 0}h watched</span>
            <span>·</span>
            <span>{analytics?.averageRatingStars ?? 0} ★ average</span>
            <span>·</span>
            <span>{analytics?.rewatchCount ?? 0} rewatches</span>
          </div>
        </div>

        <a
          href="/api/v1/library/diary/export.csv"
          download="movieverse-diary.csv"
          className="mv-btn mv-btn-sm"
        >
          <Download size={13} aria-hidden="true" />
          <span>Export CSV</span>
        </a>
      </header>

      {/* Shared Library Underline Navigation */}
      <nav className="mv-tabs" aria-label="Library sections">
        <Link to="/journal?tab=diary">Diary</Link>
        <Link to="/journal?tab=watchlist">Watchlist</Link>
        <Link to="/taste" aria-current="page">
          Taste Profile
        </Link>
        <Link to="/journal?tab=favorites">Favorites &amp; Settings</Link>
      </nav>

      {/* Calm 3-Panel Taste Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section aria-label="Genre signature" className="mv-card lg:col-span-4 p-6">
          <h2 className="text-sm font-semibold mb-2">Genre Signature</h2>
          <GenreRadarSvg
            topGenres={analytics?.topGenres || []}
            totalFilms={analytics?.totalFilmsLogged || 0}
          />
        </section>

        <section
          aria-label="Rating curve and viewing rhythm"
          className="mv-card lg:col-span-5 p-6 flex flex-col justify-between space-y-6"
        >
          <div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-semibold">Rating Curve</h2>
              <span className="font-mono-num text-xs" style={{ color: "var(--muted)" }}>
                0.5 ★ – 5.0 ★
              </span>
            </div>
            <div className="flex items-end gap-1.5 h-28 pt-3">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((h) => {
                const count = analytics?.ratingHistogram?.[String(h)] || 0;
                const pct = Math.max(8, Math.round((count / maxHist) * 100));
                return (
                  <div key={h} className="flex-1 flex flex-col items-center gap-1">
                    <span className="text-[10px] font-mono-num" style={{ color: "var(--muted)" }}>
                      {count || ""}
                    </span>
                    <div className="w-full h-16 flex items-end rounded-sm bg-[var(--raised)] overflow-hidden">
                      <div
                        style={{
                          height: `${count ? pct : 0}%`,
                          width: "100%",
                          background: "var(--ink)",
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
          </div>

          <div className="pt-4" style={{ borderTop: "1px solid var(--line)" }}>
            <h3 className="text-xs font-semibold mb-2.5">Viewing Rhythm</h3>
            <ScreeningCadenceHeatmap diaryDates={diaryDates} />
          </div>
        </section>

        <section aria-label="Favorite directors" className="mv-card lg:col-span-3 p-6">
          <h2 className="text-sm font-semibold mb-1">Directors You Return To</h2>
          <p className="text-xs mb-3.5" style={{ color: "var(--muted)" }}>
            Most watched filmmakers in your diary
          </p>
          <div className="space-y-2">
            {(analytics?.topDirectors || []).map((d) => (
              <div
                key={d.name}
                className="flex items-center justify-between rounded-xl px-3 py-2 text-xs"
                style={{ background: "var(--raised)" }}
              >
                <span className="font-medium truncate pr-2">{d.name}</span>
                <span className="font-mono-num" style={{ color: "var(--muted)" }}>
                  {d.count} {d.count === 1 ? "film" : "films"}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Recommendations Shaped Around Your Taste */}
      {!loading && recs.length > 0 && (
        <section aria-label="Recommended films" className="space-y-4 pt-2">
          <div>
            <h2 className="text-lg font-semibold">Picked for Your Taste</h2>
            <p className="mt-0.5 mb-0 text-xs" style={{ color: "var(--muted)" }}>
              Unseen films ranked from your genre, decade, and director preferences
            </p>
          </div>
          <CatalogCollection
            items={recs.map((r) => ({
              movie: r.movie,
              matchScore: r.matchScore,
              reasons: r.reasons,
            }))}
            mode={viewMode}
          />
        </section>
      )}
    </div>
  );
}
