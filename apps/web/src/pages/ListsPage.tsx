import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  PanelRightOpen,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import type { MovieSummary } from "@movieverse/shared";
import { api, computeClientBallotSeal } from "../lib/api";
import { useSession } from "../context/SessionContext";
import { PosterArtwork } from "../components/PosterArtwork";

/* ============================================================================
 * 1. SHA-256 Sealed Film Ballots Directory (/lists)
 * ============================================================================ */
export function ListsIndexPage() {
  const { user, setAuthModal, launchDemo, busyAuth, toast } = useSession();
  const navigate = useNavigate();
  const [lists, setLists] = useState<Awaited<ReturnType<typeof api.lists>>["lists"]>([]);
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [isRanked, setIsRanked] = useState(true);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .lists()
      .then((res) => {
        if (alive) setLists(res.lists);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [user]);

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      setAuthModal("login");
      return;
    }
    setCreating(true);
    try {
      const created = await api.createList({
        title,
        description: desc,
        isPublic: true,
        isRanked,
      });
      toast(`Created sealed ballot "${title}"`);
      navigate(`/lists/${created.slug}`);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not create ballot", "error");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow-label">Library · Cryptographically Verifiable Canon</div>
          <h1 className="h-display mt-1 text-2xl sm:text-3xl">SHA-256 Sealed Film Ballots</h1>
          <p className="mt-1 mb-0 text-xs sm:text-sm max-w-2xl" style={{ color: "var(--muted)" }}>
            Assemble numbered festival ballots, director retrospectives, and canonical watch-orders backed by browser-verifiable SHA-256 integrity seals.
          </p>
        </div>
        {!user && (
          <button
            type="button"
            disabled={busyAuth}
            onClick={() => void launchDemo()}
            className="mv-btn mv-btn-primary"
          >
            <Sparkles size={14} aria-hidden="true" />
            <span>Open Demo Ballots</span>
          </button>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-3.5">
          {loading ? (
            <div className="mv-card h-48 animate-pulse" />
          ) : lists.length === 0 ? (
            <div className="mv-card p-10 text-center">
              <h2 className="text-lg font-bold">No public or personal ballots created yet</h2>
              <p className="mt-1 mb-4 text-xs" style={{ color: "var(--muted)" }}>
                Assemble a new ranked ballot on the right, or provision the 1-click Demo Workspace to inspect a pre-sealed West African &amp; Sci-Fi canon ballot.
              </p>
              {!user && (
                <button
                  type="button"
                  disabled={busyAuth}
                  onClick={() => void launchDemo()}
                  className="mv-btn mv-btn-primary"
                >
                  Launch Demo Workspace
                </button>
              )}
            </div>
          ) : (
            lists.map((l) => (
              <Link
                key={l.id}
                to={`/lists/${l.slug}`}
                className="mv-card p-5 block no-underline transition-colors hover:border-[var(--line-strong)]"
                style={{ color: "var(--ink)" }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="mv-mark mv-mark-brand font-mono-num">
                      {l.isRanked ? "Ranked Ballot" : "Curated Index"} · {l.itemCount} films
                    </span>
                    <span className="mv-mark mv-mark-up font-mono-num">
                      <ShieldCheck size={12} aria-hidden="true" />
                      SHA-256 Sealed
                    </span>
                  </div>
                  <span className="text-xs font-mono-num" style={{ color: "var(--muted)" }}>
                    Curator: {l.ownerName}
                  </span>
                </div>

                <h2 className="mt-2.5 text-lg sm:text-xl font-bold">{l.title}</h2>
                {l.description && (
                  <p className="mt-1 mb-0 text-xs sm:text-sm line-clamp-2" style={{ color: "var(--muted)" }}>
                    {l.description}
                  </p>
                )}

                {l.previews.length > 0 && (
                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {l.previews.map((p, idx) => (
                      <span key={p.movieId} className="mv-mark font-mono-num">
                        {l.isRanked ? `${String(idx + 1).padStart(2, "0")}. ` : ""}
                        <span className="font-sans font-medium">{p.title}</span>
                      </span>
                    ))}
                  </div>
                )}
              </Link>
            ))
          )}
        </div>

        {/* Assemble New Ballot Form */}
        <div className="lg:col-span-4">
          <form onSubmit={onCreate} className="mv-card p-5 space-y-3.5">
            <div>
              <div className="eyebrow-label">New Permalink Ballot</div>
              <h2 className="mt-1 text-lg font-bold">Assemble Film Ballot</h2>
            </div>

            <div>
              <label htmlFor="mv-lst-title" className="mb-1 block text-xs font-medium">
                Ballot title
              </label>
              <input
                id="mv-lst-title"
                required
                minLength={2}
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. 21st-Century Lagos & Speculative Canon"
                className="mv-input"
              />
            </div>

            <div>
              <label htmlFor="mv-lst-desc" className="mb-1 block text-xs font-medium">
                Curatorial thesis
              </label>
              <textarea
                id="mv-lst-desc"
                rows={3}
                maxLength={500}
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="Document ranking criteria, screening format, or programming thesis…"
                className="mv-textarea"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={isRanked}
                onChange={(e) => setIsRanked(e.target.checked)}
              />
              <span>Enforce strict ordinal ranking (01, 02, 03…)</span>
            </label>

            <button type="submit" disabled={creating} className="mv-btn mv-btn-primary w-full">
              <Plus size={14} aria-hidden="true" />
              <span>{user ? "Create Sealed Ballot" : "Sign In to Create Ballot"}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. Sealed Ballot Permalink, WebCrypto Verifier & Curator Editor (/lists/:slug)
 * ============================================================================ */
export function ListDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { toast, setInspectorMovieId } = useSession();

  const [list, setList] = useState<Awaited<ReturnType<typeof api.listDetail>>["list"] | null>(null);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [candidates, setCandidates] = useState<MovieSummary[]>([]);
  const [noteDraft, setNoteDraft] = useState("");
  const [verifiedHash, setVerifiedHash] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const reload = async () => {
    if (!slug) return;
    setLoading(true);
    setVerifiedHash(null);
    try {
      const res = await api.listDetail(slug);
      setList(res.list);
    } catch {
      setList(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, [slug]);

  useEffect(() => {
    if (!q.trim() || q.trim().length < 2) {
      setCandidates([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await api.discover({ q: q.trim(), page: 1 });
        setCandidates(res.results.slice(0, 5));
      } catch {
        setCandidates([]);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  const verifySeal = async () => {
    if (!list) return;
    setVerifying(true);
    try {
      const clientDigest = await computeClientBallotSeal(list.slug, list.isRanked, list.items);
      setVerifiedHash(clientDigest);
      if (clientDigest === list.sealHash) {
        toast("SHA-256 ballot seal verified in browser — exact cryptographic match");
      } else {
        toast("Ballot seal mismatch detected", "error");
      }
    } finally {
      setVerifying(false);
    }
  };

  const appendFilm = async (m: MovieSummary) => {
    if (!list) return;
    try {
      await api.addListItem(list.id, {
        movieId: m.id,
        title: m.title,
        posterPath: m.posterPath,
        backdropPath: m.backdropPath,
        releaseDate: m.releaseDate,
        voteAverage: m.voteAverage,
        genreIds: m.genreIds,
        director: m.director || "",
        curatorNote: noteDraft,
      });
      setQ("");
      setNoteDraft("");
      setCandidates([]);
      await reload();
      toast(`Appended "${m.title}" & recomputed SHA-256 seal`);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not add film", "error");
    }
  };

  const removeFilm = async (movieId: number) => {
    if (!list) return;
    try {
      await api.removeListItem(list.id, movieId);
      await reload();
      toast("Removed entry & recomputed SHA-256 seal");
    } catch {
      toast("Could not remove film", "error");
    }
  };

  const removeWholeList = async () => {
    if (!list) return;
    try {
      await api.deleteList(list.id);
      toast("Deleted ballot");
      navigate("/lists");
    } catch {
      toast("Could not delete ballot", "error");
    }
  };

  if (loading) {
    return <div className="mv-card h-60 animate-pulse" />;
  }

  if (!list) {
    return (
      <div className="mv-card p-12 text-center">
        <h1 className="h-display text-2xl">Ballot not found</h1>
        <Link to="/lists" className="mv-btn mv-btn-primary mt-4">
          Back to Sealed Ballots
        </Link>
      </div>
    );
  }

  const sealMatched = verifiedHash !== null && verifiedHash === list.sealHash;

  return (
    <div className="space-y-6">
      <Link
        to="/lists"
        className="inline-flex items-center gap-1.5 text-xs font-semibold no-underline hover:underline"
        style={{ color: "var(--muted)" }}
      >
        <ArrowLeft size={14} aria-hidden="true" />
        <span>All Sealed Ballots</span>
      </Link>

      {/* Ballot Header + Cryptographic Integrity Bar */}
      <header className="mv-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mv-mark mv-mark-brand font-mono-num">
                {list.isRanked ? "Ranked Ballot" : "Curated Index"} · {list.items.length} entries
              </span>
              <span className="text-xs font-mono-num" style={{ color: "var(--muted)" }}>
                Curator: {list.ownerName} (@{list.ownerHandle})
              </span>
            </div>
            <h1 className="h-display mt-2.5 text-2xl sm:text-3xl">{list.title}</h1>
            {list.description && (
              <p className="mt-1.5 mb-0 text-xs sm:text-sm leading-relaxed" style={{ color: "var(--ink-2)" }}>
                {list.description}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                try {
                  void navigator.clipboard.writeText(window.location.href);
                } catch {}
                toast("Copied permalink URL");
              }}
              className="mv-btn"
            >
              <Copy size={14} aria-hidden="true" />
              <span>Copy Permalink</span>
            </button>
            {list.isOwner && (
              <button
                type="button"
                onClick={() => void removeWholeList()}
                className="mv-iconbtn"
                aria-label="Delete this ballot"
                title="Delete ballot"
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Browser-Verifiable SHA-256 Ballot Seal Strip */}
        <div
          className="rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3"
          style={{ background: "var(--raised)", border: "1px solid var(--line)" }}
        >
          <div className="min-w-0">
            <div className="eyebrow-label flex items-center gap-1.5">
              <ShieldCheck size={13} style={{ color: "var(--up)" }} aria-hidden="true" />
              <span>Deterministic SHA-256 Ballot Seal</span>
            </div>
            <div
              className="mt-1 font-mono-num text-xs break-all"
              style={{ color: "var(--ink)" }}
            >
              {list.sealHash}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {sealMatched && (
              <span className="mv-mark mv-mark-up font-mono-num">
                <CheckCircle2 size={12} aria-hidden="true" />
                WebCrypto Verified
              </span>
            )}
            <button
              type="button"
              disabled={verifying}
              onClick={() => void verifySeal()}
              className="mv-btn mv-btn-sm mv-btn-primary"
            >
              <ShieldCheck size={13} aria-hidden="true" />
              <span>{sealMatched ? "Re-Verify Seal" : "Verify SHA-256 Seal"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Curator Append Bar */}
      {list.isOwner && (
        <section aria-label="Append film to ballot" className="mv-card p-4 sm:p-5 space-y-3">
          <div className="eyebrow-label">Curator Ballot Editor</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="relative">
              <label htmlFor="mv-lst-add-q" className="sr-only-clip">
                Search film to append
              </label>
              <input
                id="mv-lst-add-q"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search any film title to append to this ballot…"
                className="mv-input mv-input-search"
              />
              <Search
                size={15}
                style={{ position: "absolute", left: 12, top: 11.5, color: "var(--muted)" }}
                aria-hidden="true"
              />
            </div>
            <div>
              <label htmlFor="mv-lst-note" className="sr-only-clip">
                Optional curator note
              </label>
              <input
                id="mv-lst-note"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Optional curatorial note before appending…"
                className="mv-input"
              />
            </div>
          </div>

          {candidates.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {candidates.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => void appendFilm(c)}
                  className="mv-btn mv-btn-sm"
                >
                  <Plus size={13} aria-hidden="true" />
                  <span>
                    {c.title} ({c.releaseYear || "—"})
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Ranked Ballot Ledger */}
      {list.items.length === 0 ? (
        <div className="mv-card p-10 text-center text-xs" style={{ color: "var(--muted)" }}>
          No entries in this ballot yet. Use the search bar above to append titles.
        </div>
      ) : (
        <div className="mv-card overflow-hidden">
          <div className="mv-table-wrap">
            <table className="mv-table">
              <thead>
                <tr>
                  {list.isRanked && <th style={{ width: 56 }}>Rank</th>}
                  <th>Film</th>
                  <th>Year</th>
                  <th>Consensus</th>
                  <th>Curatorial Note</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((item, idx) => (
                  <tr key={item.movieId}>
                    {list.isRanked && (
                      <td className="font-mono-num text-sm font-bold" style={{ color: "var(--brand-ink)" }}>
                        {String(idx + 1).padStart(2, "0")}
                      </td>
                    )}
                    <td>
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <Link
                          to={`/movie/${item.movieId}`}
                          className="w-9 shrink-0 overflow-hidden rounded"
                          style={{ border: "1px solid var(--line)" }}
                        >
                          <PosterArtwork path={item.posterPath} title={item.title} />
                        </Link>
                        <div className="min-w-0">
                          <Link
                            to={`/movie/${item.movieId}`}
                            className="font-bold block truncate no-underline hover:underline"
                            style={{ color: "var(--ink)" }}
                          >
                            {item.title}
                          </Link>
                          {item.director && (
                            <span className="text-[11px] block truncate" style={{ color: "var(--muted)" }}>
                              Dir. {item.director}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="font-mono-num text-xs" style={{ color: "var(--muted)" }}>
                      {item.releaseDate?.slice(0, 4) || "—"}
                    </td>
                    <td>
                      {item.voteAverage > 0 ? (
                        <span className="mv-mark mv-mark-warn font-mono-num">
                          <Star size={11} fill="currentColor" aria-hidden="true" />
                          {item.voteAverage.toFixed(1)}
                        </span>
                      ) : (
                        <span className="text-xs" style={{ color: "var(--muted)" }}>
                          —
                        </span>
                      )}
                    </td>
                    <td>
                      <p className="m-0 max-w-[320px] text-xs" style={{ color: "var(--ink-2)" }}>
                        {item.curatorNote || "—"}
                      </p>
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setInspectorMovieId(item.movieId)}
                          className="mv-btn mv-btn-sm"
                          aria-label={`Inspect ${item.title}`}
                        >
                          <PanelRightOpen size={12} aria-hidden="true" />
                          <span>Inspect</span>
                        </button>
                        {list.isOwner && (
                          <button
                            type="button"
                            onClick={() => void removeFilm(item.movieId)}
                            className="mv-iconbtn"
                            style={{ width: 30, height: 30 }}
                            aria-label={`Remove ${item.title} from ballot`}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
