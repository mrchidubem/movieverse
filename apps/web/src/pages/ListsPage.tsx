import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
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
 * 1. Curated & Ranked Film Lists (/lists)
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
      toast(`Created list "${title}"`);
      navigate(`/lists/${created.slug}`);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not create list", "error");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="h-display text-2xl sm:text-3xl">Curated Lists</h1>
          <p className="mt-1 mb-0 text-xs sm:text-sm" style={{ color: "var(--muted)" }}>
            Personal rankings, director retrospectives, and watch-orders you can share anywhere.
          </p>
        </div>
        {!user && (
          <button
            type="button"
            disabled={busyAuth}
            onClick={() => void launchDemo()}
            className="mv-btn mv-btn-primary mv-btn-sm"
          >
            <Sparkles size={13} aria-hidden="true" />
            <span>Open Demo Lists</span>
          </button>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
        <div className="lg:col-span-8 space-y-4">
          {loading ? (
            <div className="mv-card h-48 animate-pulse" />
          ) : lists.length === 0 ? (
            <div className="mv-card p-10 text-center">
              <h2 className="text-base font-semibold">No lists created yet</h2>
              <p className="mt-1 mb-4 text-xs" style={{ color: "var(--muted)" }}>
                Start a new list on the right, or open the Demo Profile to browse a pre-curated list.
              </p>
              {!user && (
                <button
                  type="button"
                  disabled={busyAuth}
                  onClick={() => void launchDemo()}
                  className="mv-btn mv-btn-primary"
                >
                  Open Demo Profile
                </button>
              )}
            </div>
          ) : (
            lists.map((l) => (
              <Link
                key={l.id}
                to={`/lists/${l.slug}`}
                className="mv-card p-5 sm:p-6 block no-underline transition-colors hover:border-[var(--line-strong)]"
                style={{ color: "var(--ink)" }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: "var(--muted)" }}>
                  <span>
                    {l.isRanked ? "Ranked list" : "Curated list"} · {l.itemCount}{" "}
                    {l.itemCount === 1 ? "film" : "films"}
                  </span>
                  <span>Curated by {l.ownerName}</span>
                </div>

                <h2 className="mt-1.5 text-lg sm:text-xl font-semibold">{l.title}</h2>
                {l.description && (
                  <p className="mt-1 mb-0 text-xs sm:text-sm line-clamp-2" style={{ color: "var(--muted)" }}>
                    {l.description}
                  </p>
                )}

                {l.previews.length > 0 && (
                  <div className="mt-4 flex items-center gap-2.5 overflow-x-auto">
                    {l.previews.slice(0, 5).map((p) => (
                      <div
                        key={p.movieId}
                        className="w-12 shrink-0 overflow-hidden rounded-md"
                        style={{ border: "1px solid var(--line)" }}
                        title={p.title}
                      >
                        <PosterArtwork path={p.posterPath} title={p.title} />
                      </div>
                    ))}
                  </div>
                )}
              </Link>
            ))
          )}
        </div>

        {/* Create New List Form */}
        <div className="lg:col-span-4">
          <form onSubmit={onCreate} className="mv-card p-5 space-y-3.5">
            <h2 className="text-base font-semibold">Start a New List</h2>

            <div>
              <label htmlFor="mv-lst-title" className="mb-1 block text-xs font-medium">
                Title
              </label>
              <input
                id="mv-lst-title"
                required
                minLength={2}
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Essential West African Cinema"
                className="mv-input"
              />
            </div>

            <div>
              <label htmlFor="mv-lst-desc" className="mb-1 block text-xs font-medium">
                Description
              </label>
              <textarea
                id="mv-lst-desc"
                rows={3}
                maxLength={500}
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="What connects these films?"
                className="mv-textarea"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={isRanked}
                onChange={(e) => setIsRanked(e.target.checked)}
              />
              <span>Number entries in ranked order (01, 02, 03…)</span>
            </label>

            <button type="submit" disabled={creating} className="mv-btn mv-btn-primary w-full">
              <Plus size={14} aria-hidden="true" />
              <span>{user ? "Create List" : "Sign In to Create List"}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. Individual List Page (/lists/:slug)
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
        toast("List integrity verified in browser (SHA-256 match)");
      } else {
        toast("Integrity mismatch detected", "error");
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
      toast(`Added "${m.title}"`);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not add film", "error");
    }
  };

  const removeFilm = async (movieId: number) => {
    if (!list) return;
    try {
      await api.removeListItem(list.id, movieId);
      await reload();
      toast("Removed film from list");
    } catch {
      toast("Could not remove film", "error");
    }
  };

  const removeWholeList = async () => {
    if (!list) return;
    try {
      await api.deleteList(list.id);
      toast("Deleted list");
      navigate("/lists");
    } catch {
      toast("Could not delete list", "error");
    }
  };

  if (loading) {
    return <div className="mv-card h-60 animate-pulse" />;
  }

  if (!list) {
    return (
      <div className="mv-card p-12 text-center">
        <h1 className="h-display text-2xl">List not found</h1>
        <Link to="/lists" className="mv-btn mv-btn-primary mt-4">
          Back to Lists
        </Link>
      </div>
    );
  }

  const sealMatched = verifiedHash !== null && verifiedHash === list.sealHash;

  return (
    <div className="space-y-6">
      <Link
        to="/lists"
        className="inline-flex items-center gap-1.5 text-xs font-medium no-underline hover:underline"
        style={{ color: "var(--muted)" }}
      >
        <ArrowLeft size={14} aria-hidden="true" />
        <span>All Lists</span>
      </Link>

      {/* Calm Editorial List Header */}
      <header className="mv-card p-6 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="text-xs" style={{ color: "var(--muted)" }}>
              {list.isRanked ? "Ranked list" : "Curated list"} · {list.items.length}{" "}
              {list.items.length === 1 ? "film" : "films"} · Curated by {list.ownerName}
            </div>
            <h1 className="h-display mt-1.5 text-2xl sm:text-3xl">{list.title}</h1>
            {list.description && (
              <p className="mt-2 mb-0 text-xs sm:text-sm leading-relaxed" style={{ color: "var(--ink-2)" }}>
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
                toast("Copied shareable link");
              }}
              className="mv-btn mv-btn-sm"
            >
              <Copy size={13} aria-hidden="true" />
              <span>Share</span>
            </button>
            {list.isOwner && (
              <button
                type="button"
                onClick={() => void removeWholeList()}
                className="mv-iconbtn"
                style={{ width: 32, height: 32 }}
                aria-label="Delete this list"
                title="Delete list"
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Quiet Footer Integrity Line */}
        <div
          className="pt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{ borderTop: "1px solid var(--line)", color: "var(--muted)" }}
        >
          <span className="font-mono-num truncate max-w-full">
            SHA-256 · {list.sealHash.slice(0, 20)}…
          </span>

          <div className="flex items-center gap-2">
            {sealMatched && (
              <span className="mv-mark mv-mark-up">
                <CheckCircle2 size={11} aria-hidden="true" />
                Verified
              </span>
            )}
            <button
              type="button"
              disabled={verifying}
              onClick={() => void verifySeal()}
              className="mv-btn mv-btn-sm"
            >
              <ShieldCheck size={12} aria-hidden="true" />
              <span>{sealMatched ? "Re-verify" : "Verify SHA-256 Seal"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Curator Add Bar */}
      {list.isOwner && (
        <section aria-label="Add film to list" className="mv-card p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <div className="relative">
              <label htmlFor="mv-lst-add-q" className="sr-only-clip">
                Search film to add
              </label>
              <input
                id="mv-lst-add-q"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search any film title to add…"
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
                Optional note
              </label>
              <input
                id="mv-lst-note"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Optional curator note…"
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

      {/* Ranked List Entries */}
      {list.items.length === 0 ? (
        <div className="mv-card p-10 text-center text-xs" style={{ color: "var(--muted)" }}>
          No films in this list yet. Use the search bar above to add titles.
        </div>
      ) : (
        <div className="mv-card overflow-hidden">
          <div className="mv-table-wrap">
            <table className="mv-table">
              <thead>
                <tr>
                  {list.isRanked && <th style={{ width: 52 }}>#</th>}
                  <th>Film</th>
                  <th>Year</th>
                  <th>Rating</th>
                  <th>Note</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((item, idx) => (
                  <tr key={item.movieId}>
                    {list.isRanked && (
                      <td className="font-mono-num text-sm font-semibold" style={{ color: "var(--muted)" }}>
                        {String(idx + 1).padStart(2, "0")}
                      </td>
                    )}
                    <td>
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <Link
                          to={`/movie/${item.movieId}`}
                          className="w-9 shrink-0 overflow-hidden rounded-md"
                          style={{ border: "1px solid var(--line)" }}
                        >
                          <PosterArtwork path={item.posterPath} title={item.title} />
                        </Link>
                        <div className="min-w-0">
                          <Link
                            to={`/movie/${item.movieId}`}
                            className="font-semibold block truncate no-underline hover:underline"
                            style={{ color: "var(--ink)" }}
                          >
                            {item.title}
                          </Link>
                          {item.director && (
                            <span className="text-[11px] block truncate" style={{ color: "var(--muted)" }}>
                              {item.director}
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
                        <span className="inline-flex items-center gap-1 font-mono-num text-xs">
                          <Star size={11} fill="currentColor" style={{ color: "var(--warn)" }} aria-hidden="true" />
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
                          aria-label={`Preview ${item.title}`}
                        >
                          Preview
                        </button>
                        {list.isOwner && (
                          <button
                            type="button"
                            onClick={() => void removeFilm(item.movieId)}
                            className="mv-iconbtn"
                            style={{ width: 30, height: 30 }}
                            aria-label={`Remove ${item.title} from list`}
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
