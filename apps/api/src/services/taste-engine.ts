import {
  GENRE_BY_ID,
  type MovieSummary,
  type TasteRecommendation,
} from "@movieverse/shared";
import { ARCHIVAL_FILMS } from "../catalog/archival-seed.js";
import type { DatabasePort } from "../db/port.js";

function parseJsonIds(raw: string | null | undefined): number[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.map(Number).filter(Number.isFinite) : [];
  } catch {
    return [];
  }
}

/**
 * Explainable Cosine-Similarity Taste Engine & Journal Analytics.
 * Computes user genre/decade/director affinity vectors and scores unseen films with exact provenance.
 */
export async function computeTasteAndAnalytics(
  db: DatabasePort,
  userId: string,
  candidatePool: MovieSummary[]
) {
  const [diaryRows, favRows, userRow] = await Promise.all([
    db.all<{
      movie_id: number;
      title: string;
      release_year: number | null;
      runtime_mins: number | null;
      genre_ids: string;
      director: string;
      watched_on: string;
      rating_half: number | null;
      rewatch: number;
      liked: number;
    }>(`SELECT movie_id, title, release_year, runtime_mins, genre_ids, director, watched_on, rating_half, rewatch, liked FROM diary_entries WHERE user_id = ? ORDER BY watched_on DESC`, [
      userId,
    ]),
    db.all<{
      movie_id: number;
      title: string;
      genre_ids: string;
      director: string;
    }>(`SELECT movie_id, title, genre_ids, director FROM favorites WHERE user_id = ?`, [userId]),
    db.first<{ favorite_genres: string }>(`SELECT favorite_genres FROM users WHERE id = ?`, [userId]),
  ]);

  const seenIds = new Set<number>();
  const genreWeight = new Map<number, number>();
  const genreStats = new Map<number, { count: number; halfSum: number; ratedCount: number }>();
  const directorWeight = new Map<string, number>();
  const directorCount = new Map<string, number>();
  const decadeWeight = new Map<number, number>();
  const histogram: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0 };
  const monthBuckets = new Map<string, number>();

  let totalMinutes = 0;
  let ratedSumHalf = 0;
  let ratedTotal = 0;
  let rewatches = 0;

  // Baseline explicit profile genres
  for (const gid of parseJsonIds(userRow?.favorite_genres)) {
    genreWeight.set(gid, (genreWeight.get(gid) || 0) + 1.8);
  }

  for (const d of diaryRows) {
    seenIds.add(d.movie_id);
    totalMinutes += d.runtime_mins || 118;
    if (d.rewatch) rewatches += 1;

    const ym = d.watched_on.slice(0, 7);
    monthBuckets.set(ym, (monthBuckets.get(ym) || 0) + 1);

    const half = d.rating_half;
    if (half && half >= 1 && half <= 10) {
      histogram[half] = (histogram[half] || 0) + 1;
      ratedSumHalf += half;
      ratedTotal += 1;
    }

    const signal = (half ? (half - 4.5) * 0.65 : 1.0) + (d.liked ? 1.1 : 0) + (d.rewatch ? 0.7 : 0);
    for (const gid of parseJsonIds(d.genre_ids)) {
      genreWeight.set(gid, (genreWeight.get(gid) || 0) + Math.max(0.25, signal));
      const st = genreStats.get(gid) || { count: 0, halfSum: 0, ratedCount: 0 };
      st.count += 1;
      if (half) {
        st.halfSum += half;
        st.ratedCount += 1;
      }
      genreStats.set(gid, st);
    }

    if (d.director) {
      directorCount.set(d.director, (directorCount.get(d.director) || 0) + 1);
      if (signal > 0.5) {
        directorWeight.set(d.director, (directorWeight.get(d.director) || 0) + signal);
      }
    }

    if (d.release_year) {
      const dec = Math.floor(d.release_year / 10) * 10;
      decadeWeight.set(dec, (decadeWeight.get(dec) || 0) + Math.max(0.2, signal * 0.5));
    }
  }

  for (const f of favRows) {
    seenIds.add(f.movie_id);
    for (const gid of parseJsonIds(f.genre_ids)) {
      genreWeight.set(gid, (genreWeight.get(gid) || 0) + 2.4);
    }
    if (f.director) {
      directorWeight.set(f.director, (directorWeight.get(f.director) || 0) + 2.5);
    }
  }

  // Normalize genre vector norm for cosine similarity
  let userNormSq = 0;
  for (const w of genreWeight.values()) userNormSq += w * w;
  const userNorm = Math.sqrt(userNormSq) || 1;

  // Merge live candidates + archival films without duplicates
  const mergedMap = new Map<number, MovieSummary>();
  for (const m of [...candidatePool, ...ARCHIVAL_FILMS]) {
    if (!seenIds.has(m.id) && !mergedMap.has(m.id)) {
      mergedMap.set(m.id, m);
    }
  }

  const recommendations: TasteRecommendation[] = [];
  for (const movie of mergedMap.values()) {
    const gids = movie.genreIds || [];
    let dot = 0;
    const matchedGenres: { id: number; w: number }[] = [];
    for (const gid of gids) {
      const w = genreWeight.get(gid) || 0;
      if (w > 0) {
        dot += w;
        matchedGenres.push({ id: gid, w });
      }
    }
    const filmNorm = Math.sqrt(Math.max(1, gids.length));
    const cosine = userNormSq > 0 ? dot / (userNorm * filmNorm) : 0.45;

    const dirBoost = movie.director && directorWeight.has(movie.director) ? 0.16 : 0;
    const dec = movie.releaseYear ? Math.floor(movie.releaseYear / 10) * 10 : null;
    const decBoost = dec && decadeWeight.has(dec) ? 0.05 : 0;
    const qualityPrior = Math.min(1, Math.max(0, (movie.voteAverage - 5.5) / 3.5)) * 0.25;

    const rawScore = Math.min(0.98, cosine * 0.68 + qualityPrior + dirBoost + decBoost);
    const matchScore = Math.max(64, Math.min(98, Math.round(58 + rawScore * 41)));

    const reasons: string[] = [];
    if (movie.director && directorWeight.has(movie.director)) {
      reasons.push(`Directed by ${movie.director}, a filmmaker in your top-rated logs`);
    }
    matchedGenres.sort((a, b) => b.w - a.w);
    if (matchedGenres.length >= 2) {
      const g1 = GENRE_BY_ID[matchedGenres[0].id];
      const g2 = GENRE_BY_ID[matchedGenres[1].id];
      if (g1 && g2) reasons.push(`Strong vector alignment with your ${g1} & ${g2} ratings`);
    } else if (matchedGenres.length === 1) {
      const g1 = GENRE_BY_ID[matchedGenres[0].id];
      if (g1) reasons.push(`Matches your affinity for ${g1} cinema`);
    }
    if (movie.voteAverage >= 7.8) {
      reasons.push(`Acclaimed critical consensus (${movie.voteAverage.toFixed(1)} / 10)`);
    }
    if (!reasons.length) {
      reasons.push("Curated discovery pick based on global festival acclaim");
    }

    recommendations.push({
      movie,
      matchScore,
      reasons: reasons.slice(0, 2),
    });
  }

  recommendations.sort((a, b) => b.matchScore - a.matchScore || b.movie.voteAverage - a.movie.voteAverage);

  const topGenres = [...genreStats.entries()]
    .map(([id, st]) => ({
      id,
      name: GENRE_BY_ID[id] || "Cinema",
      count: st.count,
      avgStars: st.ratedCount ? Number((st.halfSum / st.ratedCount / 2).toFixed(2)) : 0,
    }))
    .sort((a, b) => b.count - a.count || b.avgStars - a.avgStars)
    .slice(0, 6);

  const topDirectors = [...directorCount.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const monthlyActivity = [...monthBuckets.entries()]
    .map(([month, count]) => ({ month, count }))
    .sort((a, b) => a.month.localeCompare(b.month))
    .slice(-6);

  return {
    analytics: {
      totalFilmsLogged: diaryRows.length,
      totalHoursWatched: Number((totalMinutes / 60).toFixed(1)),
      averageRatingStars: ratedTotal ? Number((ratedSumHalf / ratedTotal / 2).toFixed(2)) : 0,
      rewatchCount: rewatches,
      favoritesCount: favRows.length,
      ratingHistogram: histogram,
      topGenres,
      topDirectors,
      monthlyActivity,
    },
    recommendations: recommendations.slice(0, 12),
  };
}
