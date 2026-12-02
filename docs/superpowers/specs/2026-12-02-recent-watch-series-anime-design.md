# Recent Watch for Series and Anime

## Intent and goals

Include series and anime in the existing Continue Watching row, alongside movies. Each show should appear once, show the last-played episode, and open with that episode selected when chosen from the row.

## Approaches

- **Track titles only:** smallest change, but returning to a show opens its default episode rather than the one the viewer watched.
- **Track titles and episode selection (chosen):** save playback from both watch views and carry the last-played episode in the row link. This makes the row useful for continuing a show.

## Design

Reuse `upsertContinueWatching` and the existing local-storage format. Use a stable key per show, the existing series/anime kind, and available title/artwork/rating metadata. Track native video time/progress at the same coarse cadence as movies; for cross-origin embeds, save the show and episode with the same minimal progress approach already used for movie embeds. Include season/episode (series) or episode number (anime) in the card subtitle.

The row link will carry the selected episode (and season for series). On page load, select that requested episode when it exists; otherwise keep the current first-playable-episode fallback. Do not change movie tracking or the existing completed-item behavior.

## Non-goals and constraints

Embedded players do not expose playback time, so this change remembers the episode, not an in-episode timestamp. No server-side history or cross-device sync is added.
