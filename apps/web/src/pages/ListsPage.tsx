import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Copy, Plus, Search, Trash2 } from "lucide-react";
import type { MovieSummary } from "@movieverse/shared";
import { api } from "../lib/api";
import { useSession } from "../context/SessionContext";
import { PosterArtwork } from "../components/PosterArtwork";

/* ============================================================================
 * 1. Ranked & Personal Film Lists Index (/lists)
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
    <div className="mv-container pt-6">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-mono-num uppercase tracking-wider" style={{ color: "var(--muted)" }}>
            Personal &amp; Community Canon
          </div>
          <h1 className="mt-1 mb-1 font-serif-editorial text-4xl font-normal">
            Ranked film lists
          </h1>
          <p className="m-0 text-sm" style={{ color: "var(--muted)" }}>
            Assemble numbered ballots, director retrospectives, and festival watch-orders with shareable permalinks.
          </p>
        </div>
        {!user && (
          <button
            type="button"
            disabled={busyAuth}
            onClick={() => void launchDemo()}
            className="mv-btn mv-btn-primary"
          >
            Open Demo Lists
          </button>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-4">
          {loading ? (
            <div className="mv-card h-48 animate-pulse" />
          ) : lists.length === 0 ? (
            <div className="mv-card p-10 text-center">
              <p className="m-0 font-serif-editorial text-2xl">
                No public or personal lists created yet.
              </p>
              <p className="mt-1 mb-0 text-xs" style={{ color: "var(--muted)" }}>
                Create your first list on the right, or launch the 1-click Demo Journal above.
              </p>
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
                  <div className="flex items-center gap-2">
                    <span className="mv-chip font-mono-num">
                      {l.isRanked ? "Ranked" : "Unranked"} · {l.itemCount} films
                    </span>
                    <span className="text-xs" style={{ color: "var(--muted)" }}>
                      by {l.ownerName}
                    </span>
                  </div>
                </div>
                <h2 className="mt-2 mb-1 font-serif-editorial text-2xl font-normal">{l.title}</h2>
                {l.description && (
                  <p className="m-0 text-xs sm:text-sm line-clamp-2" style={{ color: "var(--muted)" }}>
                    {l.description}
                  </p>
                )}
                {l.previews.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {l.previews.map((p, idx) => (
                      <span key={p.movieId} className="mv-chip text-[11px]">
                        {l.isRanked ? `0${idx + 1}. ` : ""}
                        {p.title}
                      </span>
                    ))}
                  </div>
                )}
              </Link>
            ))
          )}
        </div>

        {/* Create New List Form */}
        <div className="lg:col-span-4">
          <form onSubmit={onCreate} className="mv-card p-5 space-y-3">
            <h2 className="m-0 font-serif-editorial text-2xl font-normal">Create a new list</h2>
            <div>
              <label htmlFor="mv-lst-title" className="mb-1 block text-xs font-medium">
                List title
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
                Curatorial note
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
 * 2. Individual List Permalink & Curator Editor (/lists/:slug)
 * ============================================================================ */
export function ListDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { toast } = useSession();

  const [list, setList] = useState<Awaited<ReturnType<typeof api.listDetail>>["list"] | null>(null);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [candidates, setCandidates] = useState<MovieSummary[]>([]);
  const [noteDraft, setNoteDraft] = useState("");

  const reload = async () => {
    if (!slug) return;
    setLoading(true);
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
    }, 220);
    return () => clearTimeout(t);
  }, [q]);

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
      toast(`Added "${m.title}" to list`);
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
    return (
      <div className="mv-container pt-6">
        <div className="mv-card h-60 animate-pulse" />
      </div>
    );
  }

  if (!list) {
    return (
      <div className="mv-container pt-12 text-center">
        <h1 className="font-serif-editorial text-4xl font-normal">List not found</h1>
        <Link to="/lists" className="mv-btn mv-btn-primary mt-4">
          Back to Lists
        </Link>
      </div>
    );
  }

  return (
    <div className="mv-container pt-6">
      <Link
        to="/lists"
        className="mb-5 inline-flex items-center gap-1.5 text-xs font-medium no-underline hover:underline"
        style={{ color: "var(--muted)" }}
      >
        <ArrowLeft size={14} aria-hidden="true" />
        <span>All lists</span>
      </Link>

      <header className="mv-card mb-6 p-6 flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-3xl">
          <div className="flex items-center gap-2 text-xs font-mono-num" style={{ color: "var(--muted)" }}>
            <span className="mv-chip mv-chip-accent">{list.isRanked ? "Ranked Ballot" : "Curated List"}</span>
            <span>Curated by {list.ownerName} (@{list.ownerHandle})</span>
          </div>
          <h1 className="mt-2 mb-1 font-serif-editorial text-4xl font-normal">{list.title}</h1>
          {list.description && (
            <p className="m-0 text-sm leading-relaxed" style={{ color: "var(--ink-2)" }}>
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
              toast("Copied shareable list link");
            }}
            className="mv-btn"
          >
            <Copy size={14} aria-hidden="true" />
            <span>Share link</span>
          </button>
          {list.isOwner && (
            <button
              type="button"
              onClick={() => void removeWholeList()}
              className="mv-iconbtn"
              aria-label="Delete this list"
              title="Delete list"
            >
              <Trash2 size={15} aria-hidden="true" />
            </button>
          )}
        </div>
      </header>

      {list.isOwner && (
        <section aria-label="Append film to list" className="mv-card mb-6 p-4 sm:p-5 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="relative">
              <label htmlFor="mv-lst-add-q" className="sr-only-clip">
                Search film to add
              </label>
              <input
                id="mv-lst-add-q"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search any film title to add to this list…"
                className="mv-input pl-9"
              />
              <Search
                size={15}
                style={{ position: "absolute", left: 12, top: 12.5, color: "var(--muted)" }}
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
                placeholder="Optional curator note before adding…"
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

      <div className="space-y-3">
        {list.items.length === 0 ? (
          <div className="mv-card p-10 text-center text-sm" style={{ color: "var(--muted)" }}>
            No films in this list yet. Use the search bar above to add entries.
          </div>
        ) : (
          list.items.map((item, idx) => (
            <article key={item.movieId} className="mv-card p-4 flex items-center gap-4">
              {list.isRanked && (
                <div
                  className="w-9 text-center font-mono-num text-xl font-semibold shrink-0"
                  style={{ color: "var(--accent)" }}
                >
                  {String(idx + 1).padStart(2, "0")}
                </div>
              )}
              <Link to={`/movie/${item.movieId}`} className="w-14 shrink-0 overflow-hidden rounded-lg">
                <PosterArtwork path={item.posterPath} title={item.title} />
              </Link>
              <div className="flex-1 min-w-0">
                <Link
                  to={`/movie/${item.movieId}`}
                  className="font-serif-editorial text-2xl no-underline hover:underline block truncate"
                  style={{ color: "var(--ink)" }}
                >
                  {item.title}
                </Link>
                <div className="text-xs font-mono-num" style={{ color: "var(--muted)" }}>
                  {item.releaseDate?.slice(0, 4) || "—"}
                  {item.director ? ` · Dir. ${item.director}` : ""}
                </div>
                {item.curatorNote && (
                  <p className="mt-1 mb-0 text-xs sm:text-sm" style={{ color: "var(--ink-2)" }}>
                    {item.curatorNote}
                  </p>
                )}
              </div>
              {list.isOwner && (
                <button
                  type="button"
                  onClick={() => void removeFilm(item.movieId)}
                  className="mv-iconbtn"
                  aria-label={`Remove ${item.title} from list`}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              )}
            </article>
          ))
        )}
      </div>
    </div>
  );
}
