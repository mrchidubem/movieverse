import { Navigate, Route, Routes, Link } from "react-router-dom";
import { Shell } from "./components/Shell";
import { DiscoverPage } from "./pages/DiscoverPage";
import { ExplorePage } from "./pages/ExplorePage";
import { MovieDetailPage } from "./pages/MovieDetailPage";
import { CalendarPage, CollectionsPage } from "./pages/CollectionsAndCalendar";
import { JournalPage } from "./pages/JournalPage";
import { ListDetailPage, ListsIndexPage } from "./pages/ListsPage";

function NotFoundPage() {
  return (
    <div className="mv-container pt-16 text-center">
      <div className="text-xs font-mono-num uppercase tracking-wider" style={{ color: "var(--muted)" }}>
        404 · Missing Reel
      </div>
      <h1 className="mt-2 mb-2 font-serif-editorial text-4xl font-normal">
        This page is not in the archive
      </h1>
      <p className="mx-auto mb-6 max-w-md text-sm" style={{ color: "var(--muted)" }}>
        Return to the main spotlight or explore the full searchable cinema index.
      </p>
      <Link to="/" className="mv-btn mv-btn-primary">
        Back to Discover
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<DiscoverPage />} />
        <Route path="/explore" element={<ExplorePage />} />
        <Route path="/search" element={<Navigate to="/explore" replace />} />
        <Route path="/search/advanced" element={<Navigate to="/explore" replace />} />
        <Route path="/movie/:id" element={<MovieDetailPage />} />
        <Route path="/collections" element={<CollectionsPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/streaming-calendar" element={<Navigate to="/calendar" replace />} />
        <Route path="/journal" element={<JournalPage />} />
        <Route path="/favorites" element={<Navigate to="/journal?tab=favorites" replace />} />
        <Route path="/watchlist" element={<Navigate to="/journal?tab=watchlist" replace />} />
        <Route path="/lists" element={<ListsIndexPage />} />
        <Route path="/lists/:slug" element={<ListDetailPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Shell>
  );
}
