import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  normalizeSearchText,
  rankSearchSuggestions,
  type RawSuggestionCandidate,
} from "./searchSuggestions";
import { SEARCH_SUGGESTIONS_CONFIG } from "./searchSuggestionsConfig";

const FIXED_NOW = new Date("2026-06-15T12:00:00Z");

const SAMPLE_CATALOG: RawSuggestionCandidate[] = [
  // Popular movie exact & partial matches
  {
    id: 2000027205,
    kind: "movie",
    title: "Inception",
    year: 2010,
    releaseDate: "2010-07-16",
    rating: 8.4,
    poster: "https://image.tmdb.org/t/p/w342/inception.jpg",
    genre: "Sci-Fi",
    popularity: 95,
    voteCount: 36000,
  },
  // Obscure movie with "Inception" in the title (should be hidden on partial search)
  {
    id: 2000999001,
    kind: "movie",
    title: "Inception: The Cobol Job",
    year: 2010,
    releaseDate: "2010-12-07",
    rating: 6.1,
    poster: "https://image.tmdb.org/t/p/w342/cobol.jpg",
    genre: "Animation",
    popularity: 1.8,
    voteCount: 12,
  },
  // Popular series starting with "New"
  {
    id: 2000001420,
    kind: "series",
    title: "New Girl",
    year: 2011,
    releaseDate: "2011-09-20",
    rating: 7.4,
    poster: "https://image.tmdb.org/t/p/w342/newgirl.jpg",
    genre: "Comedy",
    popularity: 62,
    voteCount: 1200,
  },
  // Popular newer series starting with "New"
  {
    id: 2000080350,
    kind: "series",
    title: "New Amsterdam",
    year: 2018,
    releaseDate: "2018-09-25",
    rating: 8.4,
    poster: "https://image.tmdb.org/t/p/w342/newamsterdam.jpg",
    genre: "Drama",
    popularity: 75,
    voteCount: 1500,
  },
  // Duplicate "New Amsterdam" (same title + year) to verify deduplication
  {
    id: 2000080351,
    kind: "series",
    title: "New Amsterdam",
    year: 2018,
    releaseDate: "2018-09-25",
    rating: 8.0,
    poster: "https://image.tmdb.org/t/p/w342/newamsterdam-dup.jpg",
    genre: "Drama",
    popularity: 30,
    voteCount: 200,
  },
  // Obscure "New" titles (like the ones in the TV mode screenshot)
  {
    id: 2000777001,
    kind: "movie",
    title: "The New Guard",
    year: 2022,
    releaseDate: "2022-05-10",
    rating: 5.0,
    poster: "https://image.tmdb.org/t/p/w342/newguard.jpg",
    genre: "Documentary",
    popularity: 1.2,
    voteCount: 4,
  },
  {
    id: 2000777002,
    kind: "movie",
    title: "Broken Soul - The New World",
    year: 2021,
    releaseDate: "2021-03-01",
    rating: 4.1,
    poster: "https://image.tmdb.org/t/p/w342/brokensoul.jpg",
    genre: "Horror",
    popularity: 0.9,
    voteCount: 3,
  },
  // Exact obscure title
  {
    id: 2000888001,
    kind: "movie",
    title: "Midnight in Tinytown",
    year: 2014,
    releaseDate: "2014-08-04",
    rating: 6.2,
    poster: "https://image.tmdb.org/t/p/w342/tinytown.jpg",
    genre: "Drama",
    popularity: 0.4,
    voteCount: 2,
  },
  // Brand-new / upcoming release with very few votes
  {
    id: 2000999500,
    kind: "movie",
    title: "Nova Horizon",
    year: 2026,
    releaseDate: "2026-07-24",
    rating: 0,
    poster: "https://image.tmdb.org/t/p/w342/novahorizon.jpg",
    genre: "Sci-Fi",
    popularity: 12,
    voteCount: 3,
  },
  // Older movie with similar popularity to test recency boost
  {
    id: 2000999501,
    kind: "movie",
    title: "Nova Classic",
    year: 2005,
    releaseDate: "2005-04-12",
    rating: 7.2,
    poster: "https://image.tmdb.org/t/p/w342/novaclassic.jpg",
    genre: "Sci-Fi",
    popularity: 12,
    voteCount: 200,
  },
  // Popular anime
  {
    id: 101922,
    kind: "anime",
    title: "Demon Slayer: Kimetsu no Yaiba",
    altTitles: ["Kimetsu no Yaiba"],
    year: 2019,
    releaseDate: "2019-04-06",
    rating: 8.5,
    poster: "https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/kny.jpg",
    genre: "Action",
    popularity: 680000,
    voteCount: 680000,
    status: "FINISHED",
  },
  // Super popular unrelated movie (must NEVER show when query doesn't match)
  {
    id: 2000157336,
    kind: "movie",
    title: "Interstellar",
    year: 2014,
    releaseDate: "2014-11-05",
    rating: 8.5,
    poster: "https://image.tmdb.org/t/p/w342/interstellar.jpg",
    genre: "Sci-Fi",
    popularity: 250,
    voteCount: 38000,
  },
];

describe("searchSuggestions ranking engine", () => {
  it("normalizes case, punctuation, diacritics, and extra spaces", () => {
    assert.equal(
      normalizeSearchText("  Spider-Man:   No Way Home!! "),
      "spider man no way home"
    );
    assert.equal(normalizeSearchText("Pokémon: The Movie"), "pokemon the movie");
  });

  it("returns empty for queries shorter than minQueryLength (2 chars)", () => {
    assert.deepEqual(
      rankSearchSuggestions("a", SAMPLE_CATALOG, { now: FIXED_NOW }),
      []
    );
    assert.deepEqual(
      rankSearchSuggestions("   ", SAMPLE_CATALOG, { now: FIXED_NOW }),
      []
    );
  });

  it("1. Popular title: ranks exact & popular matches first and hides obscure titles", () => {
    const results = rankSearchSuggestions("Inception", SAMPLE_CATALOG, {
      now: FIXED_NOW,
    });
    assert.equal(results.length, 1);
    assert.equal(results[0].title, "Inception");
    assert.equal(results[0].typeLabel, "Movie");
    assert.equal(results[0].year, 2010);
    assert.equal(results[0].rating, 8.4);
    assert.equal(results[0].href, "/movie/2000027205");
  });

  it("2. Partial word: starts-with ranked first, deduplicates, hides obscure & unrelated titles", () => {
    const results = rankSearchSuggestions("new", SAMPLE_CATALOG, {
      now: FIXED_NOW,
    });
    // Only New Amsterdam (deduped) and New Girl should appear;
    // The New Guard & Broken Soul are low popularity, Interstellar is unrelated.
    assert.deepEqual(
      results.map((r) => r.title),
      ["New Amsterdam", "New Girl"]
    );
  });

  it("3. Exact obscure title: always shown even with tiny popularity and vote count", () => {
    // Partial query hides obscure title
    const partial = rankSearchSuggestions("midnight in", SAMPLE_CATALOG, {
      now: FIXED_NOW,
    });
    assert.equal(partial.length, 0);

    // Exact title (ignoring case, punctuation, extra spaces) is ALWAYS shown
    const exact = rankSearchSuggestions("  MIDNIGHT  in  Tinytown! ", SAMPLE_CATALOG, {
      now: FIXED_NOW,
    });
    assert.equal(exact.length, 1);
    assert.equal(exact[0].title, "Midnight in Tinytown");
  });

  it("4. New / upcoming release: not hidden for few votes and receives recency boost", () => {
    const results = rankSearchSuggestions("nova", SAMPLE_CATALOG, {
      now: FIXED_NOW,
    });
    assert.equal(results.length, 2);
    // Nova Horizon (upcoming 2026, only 3 votes) is NOT hidden and beats older Nova Classic
    assert.equal(results[0].title, "Nova Horizon");
    assert.equal(results[1].title, "Nova Classic");
  });

  it("5. Nonsense text: returns empty and never surfaces unrelated popular titles", () => {
    const results = rankSearchSuggestions("zxqvbnm12345", SAMPLE_CATALOG, {
      now: FIXED_NOW,
    });
    assert.deepEqual(results, []);
  });

  it("matches anime by alternate romaji title and caps results at maxSuggestions (8)", () => {
    const animeRes = rankSearchSuggestions("kimetsu", SAMPLE_CATALOG, {
      now: FIXED_NOW,
    });
    assert.equal(animeRes.length, 1);
    assert.equal(animeRes[0].typeLabel, "Anime");
    assert.equal(animeRes[0].href, "/anime/101922");

    // Generate 15 popular matching items and ensure maxSuggestions (8) cap is enforced
    const many: RawSuggestionCandidate[] = Array.from({ length: 15 }, (_, i) => ({
      id: 1000 + i,
      kind: "movie",
      title: `Star Quest ${i + 1}`,
      year: 2020,
      releaseDate: "2020-01-01",
      rating: 7.5,
      poster: `https://example.com/${i}.jpg`,
      popularity: 50 + i,
      voteCount: 500,
    }));
    const capped = rankSearchSuggestions("star quest", many, { now: FIXED_NOW });
    assert.equal(capped.length, SEARCH_SUGGESTIONS_CONFIG.maxSuggestions);
    assert.equal(capped.length, 8);
  });
});
