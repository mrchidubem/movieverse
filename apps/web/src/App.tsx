import { Link, Navigate, Route, Routes } from "react-router-dom";
import { Shell } from "./components/Shell";
import { DiscoverPage } from "./pages/DiscoverPage";
import { ExplorePage } from "./pages/ExplorePage";
import { StreamingRadarPage } from "./pages/StreamingRadarPage";
import { TasteGraphPage } from "./pages/TasteGraphPage";
import { MovieDetailPage } from "./pages/MovieDetailPage";
import { CalendarPage, CollectionsPage } from "./pages/CollectionsAndCalendar";
import { JournalPage } from "./pages/JournalPage";
import { ListDetailPage, ListsIndexPage } from "./pages/ListsPage";

function NotFoundPage() {
  return (
    <div className="mv-card p-12 text-center max-w-xl mx-auto mt-8">
      <div className="eyebrow-label">404 · Unindexed Route</div>
      <h1 className="h-display mt-2 text-2xl sm:text-3xl">This reel is not in the workspace</h1>
      <p className="mx-auto mt-2 mb-5 max-w-md text-xs sm:text-sm" style={{ color: "var(--muted)" }}>
        Return to the Cinema Overview board or query the multi-facet Catalog Studio.
      </p>
      <div className="flex items-center justify-center gap-2">
        <Link to="/" className="mv-btn mv-btn-primary">
          Back to Overview
        </Link>
        <Link to="/explore" className="mv-btn">
          Open Catalog Studio
        </Link>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<DiscoverPage />} />
        <Route path="/explore" element={<ExplorePage />} />
        <Route path="/radar" element={<StreamingRadarPage />} />
        <Route path="/taste" element={<TasteGraphPage />} />
        <Route path="/search" element={<Navigate to="/explore" replace />} />
        <Route path="/search/advanced" element={<Navigate to="/explore" replace />} />
        <Route path="/movie/:id" element={<MovieDetailPage />} />
        <Route path="/collections" element={<CollectionsPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/streaming-calendar" element={<Navigate to="/calendar" replace />} />
        <Route path="/journal" element={<JournalPage defaultTab="diary" />} />
        <Route path="/watchlist" element={<JournalPage defaultTab="watchlist" />} />
        <Route path="/favorites" element={<Navigate to="/journal?tab=favorites" replace />} />
        <Route path="/lists" element={<ListsIndexPage />} />
        <Route path="/lists/:slug" element={<ListDetailPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Shell>
  );
}
