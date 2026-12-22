/**
 * Tunable configuration for search suggestions across Movies, Series, and Anime.
 *
 * Adjust these thresholds and weights in one place to tune how strictly
 * obscure titles are filtered out and how strongly recency is boosted.
 */
export interface SearchSuggestionsConfig {
  /** Minimum trimmed characters before live suggestions are requested. */
  minQueryLength: number;
  /** Debounce delay in milliseconds while typing. */
  debounceMs: number;
  /** Maximum number of suggestions returned and displayed. */
  maxSuggestions: number;
  /** Days since release date that still count as a "new release" (vote_count exempt). */
  newReleaseWindowDays: number;
  /** Days into the future that count as an "upcoming release" (vote_count exempt). */
  upcomingReleaseWindowDays: number;
  /** Number of recent years that receive a recency ranking boost. */
  recencyBoostYears: number;
  /** Maximum recency boost points added to the 0-100 normalized popularity score. */
  maxRecencyBoost: number;
  /** Per-source popularity and vote-count filters. */
  thresholds: {
    movie: {
      /** Minimum TMDB popularity for normal (non-exact, non-new) movies. */
      minPopularity: number;
      /** Minimum TMDB vote_count for normal (non-exact, non-new) movies. */
      minVoteCount: number;
      /** High TMDB popularity bypass when a title is trending before votes accumulate. */
      highPopularityBypass: number;
      /** Light popularity floor for new/upcoming movies (exempt from minVoteCount). */
      minNewReleasePopularity: number;
    };
    series: {
      /** Minimum TMDB popularity for normal (non-exact, non-new) TV series. */
      minPopularity: number;
      /** Minimum TMDB vote_count for normal (non-exact, non-new) TV series. */
      minVoteCount: number;
      /** High TMDB popularity bypass for trending series. */
      highPopularityBypass: number;
      /** Light popularity floor for new/upcoming series (exempt from minVoteCount). */
      minNewReleasePopularity: number;
    };
    anime: {
      /** Minimum AniList popularity (user list count) for normal anime. */
      minPopularity: number;
      /** Light AniList popularity floor for new/upcoming anime. */
      minNewReleasePopularity: number;
    };
  };
}

export const SEARCH_SUGGESTIONS_CONFIG: SearchSuggestionsConfig = {
  minQueryLength: 2,
  debounceMs: 300,
  maxSuggestions: 8,
  newReleaseWindowDays: 180,
  upcomingReleaseWindowDays: 365,
  recencyBoostYears: 5,
  maxRecencyBoost: 14,
  thresholds: {
    movie: {
      minPopularity: 5,
      minVoteCount: 40,
      highPopularityBypass: 25,
      minNewReleasePopularity: 2,
    },
    series: {
      minPopularity: 5,
      minVoteCount: 25,
      highPopularityBypass: 25,
      minNewReleasePopularity: 2,
    },
    anime: {
      minPopularity: 1500,
      minNewReleasePopularity: 250,
    },
  },
};
