import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Globe, PanelRightOpen, Star } from "lucide-react";
import { REGIONS, type MovieSummary, type RegionalProviders } from "@movieverse/shared";
import { api, formatRuntime } from "../lib/api";
import { useSession } from "../context/SessionContext";
import { PosterArtwork } from "../components/PosterArtwork";

const RADAR_TERRITORIES = ["NG", "US", "GB", "CA", "FR", "ZA"] as const;

export function StreamingRadarPage() {
  const { region, setRegion, setInspectorMovieId } = useSession();
  const [rows, setRows] = useState<
    {
      movie: MovieSummary;
      runtime: number | null;
      director: string;
      matrix: RegionalProviders[];
    }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [filterMode, setFilterMode] = useState<"all" | "svod">("all");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .radar(region)
      .then((res) => {
        if (alive) setRows(res.rows);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [region]);

  const territories = Array.from(new Set([region, ...RADAR_TERRITORIES])).slice(0, 6);

  const visibleRows =
    filterMode === "svod"
      ? rows.filter((r) => {
          const cell = r.matrix.find((m) => m.region === region);
          return (cell?.flatrate?.length || 0) > 0;
        })
      : rows;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="eyebrow-label">Cross-Border Distribution Matrix</div>
          <h1 className="h-display mt-1 text-2xl sm:text-[28px]">
            6-Territory Streaming Radar
          </h1>
          <p className="mt-1 text-xs sm:text-[13.5px]" style={{ color: "var(--muted)" }}>
            Compare live SVOD subscription, digital rental, and theatrical windows side-by-side across six international territories.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="mv-seg" role="group" aria-label="Availability filter">
            <button
              type="button"
              aria-pressed={filterMode === "all"}
              onClick={() => setFilterMode("all")}
            >
              All Indexed ({rows.length})
            </button>
            <button
              type="button"
              aria-pressed={filterMode === "svod"}
              onClick={() => setFilterMode("svod")}
            >
              Streaming in {region}
            </button>
          </div>

          <label htmlFor="mv-radar-region" className="sr-only-clip">
            Primary territory
          </label>
          <select
            id="mv-radar-region"
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            className="mv-select font-mono-num text-xs"
            style={{ width: 165, minHeight: 34, height: 34 }}
          >
            {REGIONS.map((r) => (
              <option key={r.code} value={r.code}>
                {r.code} · {r.name}
              </option>
            ))}
          </select>
        </div>
      </header>

      {/* Legend Strip */}
      <div className="mv-card px-4 py-2.5 flex flex-wrap items-center gap-4 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <Globe size={14} style={{ color: "var(--brand)" }} aria-hidden="true" />
          Territory Matrix Legend:
        </span>
        <span className="mv-mark mv-mark-up">SVOD Subscription</span>
        <span className="mv-mark mv-mark-brand">Digital Rent / TVOD</span>
        <span className="mv-mark">Theatrical / Unlisted</span>
      </div>

      {loading ? (
        <div className="mv-card h-[420px] animate-pulse" aria-label="Loading streaming matrix" />
      ) : (
        <div className="mv-card overflow-hidden">
          <div className="mv-table-wrap">
            <table className="mv-table">
              <thead>
                <tr>
                  <th>Film &amp; Filmmaker</th>
                  {territories.map((code) => (
                    <th key={code}>
                      {code === region ? `${code} (Active)` : code}
                    </th>
                  ))}
                  <th style={{ textAlign: "right" }}>Inspect</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map(({ movie: m, runtime, director, matrix }) => (
                  <tr key={m.id}>
                    <td>
                      <div className="flex items-center gap-2.5 min-w-[180px] max-w-[230px]">
                        <Link
                          to={`/movie/${m.id}`}
                          className="w-8 shrink-0 overflow-hidden rounded"
                          style={{ border: "1px solid var(--line)" }}
                        >
                          <PosterArtwork path={m.posterPath} title={m.title} />
                        </Link>
                        <div className="min-w-0">
                          <Link
                            to={`/movie/${m.id}`}
                            className="font-semibold block truncate no-underline hover:underline"
                          >
                            {m.title}
                          </Link>
                          <div
                            className="flex items-center gap-1.5 text-[11px] font-mono-num"
                            style={{ color: "var(--muted)" }}
                          >
                            <span>{m.releaseYear || "—"}</span>
                            {runtime ? <span>· {formatRuntime(runtime)}</span> : null}
                            <span>·</span>
                            <span className="inline-flex items-center gap-0.5">
                              <Star size={10} fill="currentColor" style={{ color: "var(--warn)" }} aria-hidden="true" />
                              {m.voteAverage.toFixed(1)}
                            </span>
                          </div>
                          <div className="text-[11px] truncate" style={{ color: "var(--muted)" }}>
                            Dir. {director}
                          </div>
                        </div>
                      </div>
                    </td>

                    {territories.map((code) => {
                      const entry = matrix.find((x) => x.region === code);
                      const svod = entry?.flatrate?.[0];
                      const rent = entry?.rent?.[0] || entry?.buy?.[0];
                      const cleanName = (n: string) =>
                        n.replace(/ Store$/i, "").replace(/ Video$/i, "");
                      return (
                        <td key={code} className="whitespace-nowrap" style={{ padding: "10px 9px" }}>
                          {svod ? (
                            <span className="mv-mark mv-mark-up">
                              {cleanName(svod.providerName)}
                            </span>
                          ) : rent ? (
                            <span className="mv-mark mv-mark-brand">
                              {cleanName(rent.providerName)} · VOD
                            </span>
                          ) : (
                            <span className="text-xs" style={{ color: "var(--muted)" }}>
                              Theatrical
                            </span>
                          )}
                        </td>
                      );
                    })}

                    <td style={{ textAlign: "right" }}>
                      <button
                        type="button"
                        onClick={() => setInspectorMovieId(m.id)}
                        className="mv-btn mv-btn-sm"
                        aria-label={`Inspect ${m.title}`}
                      >
                        <PanelRightOpen size={12} aria-hidden="true" />
                        <span>Inspect</span>
                      </button>
                    </td>
                  </tr>
                ))}

                {visibleRows.length === 0 && (
                  <tr>
                    <td colSpan={territories.length + 2} className="py-10 text-center text-xs" style={{ color: "var(--muted)" }}>
                      No titles in the current trending cycle list active subscription SVOD in {region}. Switch to "All Indexed" to compare global territories.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
