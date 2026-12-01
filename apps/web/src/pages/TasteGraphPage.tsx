import { useEffect, useMemo, useState } from "react";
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

/**
 * 6-Axis SVG Genre Radar Polygon Chart.
 * Compares user's personal cosine-affinity signature against a balanced baseline.
 */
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
      className="mx-auto block w-full max-w-[290px]"
      role="img"
      aria-label="Six-axis genre taste radar polygon"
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
              fontWeight="600"
              fill="var(--ink-2)"
            >
              {ax.label}
            </text>
          </g>
        );
      })}

      {/* Global Baseline Polygon */}
      <polygon
        points={basePoly}
        fill="rgba(148, 163, 184, 0.12)"
        stroke="var(--muted)"
        strokeWidth="1.2"
        strokeDasharray="4 3"
      />

      {/* User Taste Vector Polygon */}
      <polygon
        points={userPoly}
        fill="rgba(37, 87, 214, 0.24)"
        stroke="var(--brand)"
        strokeWidth="2.2"
      />
      {values.map((v, i) => {
        const [x, y] = pt(i, v);
        return <circle key={i} cx={x} cy={y} r="3.5" fill="var(--brand)" />;
      })}
    </svg>
  );
}

/** 16-Week Screening Contribution Heatmap */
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
        aria-label="16-week screening cadence heatmap"
      >
        {cells.map((c) => (
          <div
            key={c.date}
            title={`${c.date}: ${c.count} screening${c.count === 1 ? "" : "s"}`}
            className="aspect-square rounded-[3px]"
            style={{
              background:
                c.count >= 2
                  ? "var(--brand)"
                  : c.count === 1
                    ? "color-mix(in srgb, var(--brand) 62%, var(--surface))"
                    : "var(--raised)",
              border: "1px solid var(--line)",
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
      <div className="mv-card mx-auto max-w-2xl p-8 text-center space-y-4">
        <div className="eyebrow-label">Cosine-Similarity Telemetry</div>
        <h1 className="h-display text-2xl sm:text-3xl">
          Taste Vector Lab &amp; 6-Axis Genre Radar
        </h1>
        <p className="mx-auto max-w-lg text-xs sm:text-sm" style={{ color: "var(--muted)" }}>
          Open the 1-click Demo Workspace to inspect a live 6-axis genre polygon, 16-week screening cadence matrix, half-star distribution, and mathematical cosine film recommendations.
        </p>
        <div className="flex flex-wrap justify-center gap-2.5 pt-1">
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
            Sign in
          </button>
        </div>
      </div>
    );
  }

  const maxHist = Math.max(1, ...Object.values(analytics?.ratingHistogram || { "1": 1 }));

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="eyebrow-label">Explainable Cosine-Vector Engine</div>
          <h1 className="h-display mt-1 text-2xl sm:text-[28px]">
            Taste Intelligence · {user.name}
          </h1>
          <p className="mt-1 text-xs sm:text-[13.5px]" style={{ color: "var(--muted)" }}>
            Computed live from {analytics?.totalFilmsLogged ?? 0} diary screenings, {analytics?.favoritesCount ?? 0} favorites, and auteur weights.
          </p>
        </div>

        <a
          href="/api/v1/library/diary/export.csv"
          download="movieverse-diary.csv"
          className="mv-btn"
        >
          <Download size={14} aria-hidden="true" />
          <span>Export Letterboxd CSV</span>
        </a>
      </header>

      {/* 5-KPI Telemetry Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          ["Logged Screenings", analytics?.totalFilmsLogged ?? 0, "Verified diary rows"],
          ["Total Runtime", `${analytics?.totalHoursWatched ?? 0} h`, "Cumulative cinema hours"],
          ["Mean Score", `${analytics?.averageRatingStars ?? 0} ★`, "Half-star precision"],
          ["Rewatches", analytics?.rewatchCount ?? 0, "Repeat screenings"],
          ["Favorites", analytics?.favoritesCount ?? 0, "2.4x vector boost"],
        ].map(([k, v, s]) => (
          <div key={String(k)} className="mv-card p-3.5">
            <div className="text-xs font-medium" style={{ color: "var(--muted)" }}>
              {k}
            </div>
            <div className="mt-1 font-mono-num text-xl font-bold">{v}</div>
            <div className="mt-0.5 text-[11px]" style={{ color: "var(--muted)" }}>
              {s}
            </div>
          </div>
        ))}
      </div>

      {/* 3-Column Visual Intelligence Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section aria-label="Six-axis genre radar" className="mv-card lg:col-span-4 p-5">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-bold">6-Axis Genre Signature</h2>
            <span className="mv-mark mv-mark-brand font-mono-num">Cosine Vector</span>
          </div>
          <GenreRadarSvg
            topGenres={analytics?.topGenres || []}
            totalFilms={analytics?.totalFilmsLogged || 0}
          />
        </section>

        <section aria-label="Score distribution and cadence" className="mv-card lg:col-span-5 p-5 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-bold">Half-Star Score Distribution</h2>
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
                    <div className="w-full h-16 flex items-end rounded bg-[var(--raised)] overflow-hidden">
                      <div
                        style={{
                          height: `${count ? pct : 0}%`,
                          width: "100%",
                          background: "var(--brand)",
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
            <h3 className="text-xs font-bold mb-2">16-Week Screening Cadence</h3>
            <ScreeningCadenceHeatmap diaryDates={diaryDates} />
          </div>
        </section>

        <section aria-label="Auteur affinity" className="mv-card lg:col-span-3 p-5">
          <h2 className="text-sm font-bold mb-1">Auteur Affinity Weights</h2>
          <p className="text-[11.5px] mb-3" style={{ color: "var(--muted)" }}>
            Directors boosting candidate match scores (+16% prior)
          </p>
          <div className="space-y-2">
            {(analytics?.topDirectors || []).map((d) => (
              <div
                key={d.name}
                className="flex items-center justify-between rounded-lg px-3 py-2 text-xs"
                style={{ background: "var(--raised)", border: "1px solid var(--line)" }}
              >
                <span className="font-semibold truncate pr-2">{d.name}</span>
                <span className="mv-mark font-mono-num">{d.count}x</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Explainable Recommendations Matrix / Table */}
      {!loading && recs.length > 0 && (
        <section aria-label="Vector-ranked recommendations" className="space-y-3 pt-2">
          <div>
            <div className="eyebrow-label">Scored Candidates</div>
            <h2 className="mt-0.5 text-lg font-bold">
              Unseen films ranked by cosine similarity
            </h2>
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
