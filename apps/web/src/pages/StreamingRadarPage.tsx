import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Star } from "lucide-react";
import { REGIONS, type MovieSummary, type RegionalProviders } from "@movieverse/shared";
import { api, formatRuntime, providerWatchUrl, tmdbImg } from "../lib/api";
import { useSession } from "../context/SessionContext";
import { PosterArtwork } from "../components/PosterArtwork";

const RADAR_TERRITORIES = ["NG", "US", "GB", "CA", "FR", "ZA"] as const;

/** Honest, date-aware label when no streaming/rental offer exists for a country. */
function availabilityFallback(releaseDate: string | null | undefined): string {
  if (!releaseDate) return "Not streaming yet";
  const today = new Date().toISOString().slice(0, 10);
  if (releaseDate > today) {
    const d = new Date(`${releaseDate}T00:00:00Z`);
    return `Coming ${d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`;
  }
  const ageDays = (Date.parse(today) - Date.parse(releaseDate)) / 86_400_000;
  return ageDays <= 120 ? "In cinemas" : "Not streaming";
}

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
  const regionName = REGIONS.find((r) => r.code === region)?.name || region;

  const visibleRows =
    filterMode === "svod"
      ? rows.filter((r) => {
          const cell = r.matrix.find((m) => m.region === region);
          return (cell?.flatrate?.length || 0) > 0 || (cell?.free?.length || 0) > 0;
        })
      : rows;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="h-display text-2xl sm:text-3xl">Where to Watch</h1>
          <p className="mt-1 mb-0 text-xs sm:text-sm" style={{ color: "var(--muted)" }}>
            Click any platform below to open the film directly in {regionName} or compare international streaming windows.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="mv-seg" role="group" aria-label="Availability filter">
            <button
              type="button"
              aria-pressed={filterMode === "all"}
              onClick={() => setFilterMode("all")}
            >
              All Films ({rows.length})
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
            Primary country
          </label>
          <select
            id="mv-radar-region"
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            className="mv-select text-xs"
            style={{ width: 175, minHeight: 34, height: 34 }}
          >
            {REGIONS.map((r) => (
              <option key={r.code} value={r.code}>
                {r.name} ({r.code})
              </option>
            ))}
          </select>
        </div>
      </header>

      {loading ? (
        <div className="mv-card h-[420px] animate-pulse" aria-label="Loading streaming guide" />
      ) : (
        <div className="mv-card overflow-hidden">
          <div className="mv-table-wrap">
            <table className="mv-table">
              <thead>
                <tr>
                  <th>Film</th>
                  {territories.map((code) => (
                    <th key={code}>
                      {code === region ? `${code} · Home` : code}
                    </th>
                  ))}
                  <th style={{ textAlign: "right" }}>Preview</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map(({ movie: m, runtime, director, matrix }) => (
                  <tr key={m.id}>
                    <td>
                      <div className="flex items-center gap-3 min-w-[185px] max-w-[235px]">
                        <Link
                          to={`/movie/${m.id}`}
                          className="w-8 shrink-0 overflow-hidden rounded-md"
                          style={{ border: "1px solid var(--line)" }}
                        >
                          <PosterArtwork path={m.posterPath} title={m.title} />
                        </Link>
                        <div className="min-w-0">
                          <Link
                            to={`/movie/${m.id}`}
                            className="font-semibold block truncate no-underline hover:underline"
                            style={{ color: "var(--ink)" }}
                          >
                            {m.title}
                          </Link>
                          <div
                            className="flex items-center gap-1.5 text-[11px] font-mono-num"
                            style={{ color: "var(--muted)" }}
                          >
                            <span>{m.releaseYear || "—"}</span>
                            {runtime ? <span>· {formatRuntime(runtime)}</span> : null}
                            {m.voteAverage > 0 && (
                              <span className="inline-flex items-center gap-0.5">
                                · <Star size={10} fill="currentColor" style={{ color: "var(--warn)" }} aria-hidden="true" />
                                {m.voteAverage.toFixed(1)}
                              </span>
                            )}
                          </div>
                          {director && (
                            <div className="text-[11px] truncate" style={{ color: "var(--muted)" }}>
                              {director}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>

                    {territories.map((code) => {
                      const entry = matrix.find((x) => x.region === code);
                      const svod = entry?.flatrate?.[0] || entry?.free?.[0];
                      const rent = entry?.rent?.[0] || entry?.buy?.[0];
                      const cleanName = (n: string) =>
                        n.replace(/ Store$/i, "").replace(/ Video$/i, "");
                      return (
                        <td key={code} className="whitespace-nowrap" style={{ padding: "12px 9px" }}>
                          {svod ? (
                            <a
                              href={providerWatchUrl(svod.providerName, m.title, entry?.link)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mv-watch-chip"
                              style={{ height: 27, padding: "0 9px 0 5px", fontSize: "11.5px" }}
                            >
                              {svod.logoPath && (
                                <img
                                  src={tmdbImg(svod.logoPath, "w92")!}
                                  alt=""
                                  aria-hidden="true"
                                  className="h-4 w-4 rounded-[3px] object-cover"
                                />
                              )}
                              <span>{cleanName(svod.providerName)}</span>
                              <ArrowUpRight size={10} style={{ color: "var(--muted)" }} aria-hidden="true" />
                            </a>
                          ) : rent ? (
                            <a
                              href={providerWatchUrl(rent.providerName, m.title, entry?.link)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mv-watch-chip"
                              style={{ height: 27, padding: "0 9px 0 5px", fontSize: "11.5px" }}
                            >
                              {rent.logoPath && (
                                <img
                                  src={tmdbImg(rent.logoPath, "w92")!}
                                  alt=""
                                  aria-hidden="true"
                                  className="h-4 w-4 rounded-[3px] object-cover"
                                />
                              )}
                              <span>{cleanName(rent.providerName)}</span>
                              <span className="text-[10px]" style={{ color: "var(--muted)" }}>
                                Rent
                              </span>
                            </a>
                          ) : (
                            <span className="text-xs" style={{ color: "var(--muted)" }}>
                              {availabilityFallback(m.releaseDate)}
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
                        aria-label={`Preview ${m.title}`}
                      >
                        Preview
                      </button>
                    </td>
                  </tr>
                ))}

                {visibleRows.length === 0 && (
                  <tr>
                    <td colSpan={territories.length + 2} className="py-12 text-center text-xs" style={{ color: "var(--muted)" }}>
                      None of the currently featured films list a subscription stream in {regionName} yet. Switch to &ldquo;All Films&rdquo; to compare theatrical and rental availability.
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
