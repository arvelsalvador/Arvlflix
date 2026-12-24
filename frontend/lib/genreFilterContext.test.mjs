import test from "node:test";
import assert from "node:assert/strict";
import {
  appendGenreParam,
  buildGenreCatalogHref,
  resolveSeeMoreGenre,
} from "./genreFilterContext.ts";

test("resolveSeeMoreGenre prefers active filter genre over item primary genre", () => {
  assert.equal(
    resolveSeeMoreGenre("movie", "Horror", ["Action", "Drama", "Horror"]),
    "Horror"
  );
  assert.equal(
    resolveSeeMoreGenre("series", "Mystery", ["Drama", "Mystery"]),
    "Mystery"
  );
});

test("resolveSeeMoreGenre detects item primary genre when opened from All view", () => {
  assert.equal(
    resolveSeeMoreGenre("movie", "All", ["Horror", "Thriller"]),
    "Horror"
  );
  assert.equal(
    resolveSeeMoreGenre("movie", null, ["Science Fiction", "Action"]),
    "Sci-Fi"
  );
  assert.equal(
    resolveSeeMoreGenre("movie", "", ["Documentary"]),
    ""
  );
});

test("buildGenreCatalogHref and appendGenreParam build clean catalog and detail URLs", () => {
  assert.equal(
    buildGenreCatalogHref("/movies", "movie", "Horror", ["Action"]),
    "/movies?genre=Horror"
  );
  assert.equal(
    buildGenreCatalogHref("/mobile/movies", "movie", "All", ["Horror", "Thriller"]),
    "/mobile/movies?genre=Horror"
  );
  assert.equal(
    buildGenreCatalogHref("/movies", "movie", "All", ["Documentary"]),
    "/movies"
  );
  assert.equal(appendGenreParam("/movie/346364", "Horror"), "/movie/346364?genre=Horror");
  assert.equal(appendGenreParam("/movie/346364", "All"), "/movie/346364");
  assert.equal(
    appendGenreParam("/mobile/watch/movie/346364?autoplay=1", "Sci-Fi"),
    "/mobile/watch/movie/346364?autoplay=1&genre=Sci-Fi"
  );
});
