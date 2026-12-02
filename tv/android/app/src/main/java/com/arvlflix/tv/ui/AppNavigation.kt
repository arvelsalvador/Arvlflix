package com.arvlflix.tv.ui

import android.net.Uri
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.arvlflix.tv.data.AnimeTorrent
import com.arvlflix.tv.data.LocalLibraryStore
import com.arvlflix.tv.data.MovieTorrent
import com.arvlflix.tv.data.SeriesTorrent
import com.arvlflix.tv.data.StreamRequest
import com.arvlflix.tv.data.TvCatalogApi
import com.arvlflix.tv.data.TvStreamingApi
import kotlinx.coroutines.CancellationException

enum class CatalogKind(val route: String, val label: String) {
    MOVIES("movies", "Movies"),
    SERIES("series", "Series"),
    ANIME("anime", "Anime"),
    SPORTS("sports", "Sports"),
    SAVED("saved", "My List"),
    CONTINUE("continue", "Continue Watching"),
    ;

    companion object {
        fun fromRoute(route: String): CatalogKind =
            entries.firstOrNull { it.route == route } ?: MOVIES
    }
}

data class PlaybackStart(
    val mediaId: String,
    val request: StreamRequest? = null,
    val streamUrl: String? = null,
    val mimeType: String = "application/x-mpegURL",
    val isHls: Boolean = false,
)

@Composable
fun ArvlFlixApp(api: TvCatalogApi, library: LocalLibraryStore) {
    val navController = rememberNavController()
    var playback by remember { mutableStateOf<PlaybackStart?>(null) }

    NavHost(navController = navController, startDestination = "home") {
        composable("home") {
            HomeScreen(
                onOpen = { kind -> navController.navigate("catalog/${kind.route}?q=") },
                onSearch = { query ->
                    navController.navigate("catalog/${CatalogKind.MOVIES.route}?q=${Uri.encode(query)}")
                },
            )
        }
        composable(
            route = "catalog/{kind}?q={query}",
            arguments = listOf(
                navArgument("kind") { type = NavType.StringType },
                navArgument("query") {
                    type = NavType.StringType
                    nullable = true
                    defaultValue = null
                },
            ),
        ) { entry ->
            val kind = CatalogKind.fromRoute(entry.arguments?.getString("kind").orEmpty())
            val query = entry.arguments?.getString("query")?.takeIf(String::isNotBlank)
            CatalogRoute(
                kind = kind,
                query = query,
                api = api,
                library = library,
                onBack = { navController.popBackStack() },
                onSelect = { item ->
                    val detailsKind = if (kind == CatalogKind.CONTINUE) {
                        CatalogKind.fromRoute(item.id.substringBefore(':'))
                    } else {
                        kind
                    }
                    val detailsId = if (kind == CatalogKind.CONTINUE) item.id.substringAfter(':') else item.id
                    navController.navigate("details/${detailsKind.route}/${Uri.encode(detailsId)}")
                },
            )
        }
        composable(
            route = "details/{kind}/{id}",
            arguments = listOf(
                navArgument("kind") { type = NavType.StringType },
                navArgument("id") { type = NavType.StringType },
            ),
        ) { entry ->
            val kind = CatalogKind.fromRoute(entry.arguments?.getString("kind").orEmpty())
            val id = entry.arguments?.getString("id").orEmpty()
            DetailsRoute(
                kind = kind,
                id = id,
                api = api,
                library = library,
                onBack = { navController.popBackStack() },
                onPlay = { selected ->
                    playback = selected
                    navController.navigate("playback")
                },
            )
        }
        composable("playback") {
            val selected = playback
            if (selected == null) {
                CatalogScreen(
                    title = "Playback",
                    state = CatalogLoadState.Error("No media was selected."),
                    onRetry = {},
                    onBack = { navController.popBackStack() },
                )
            } else {
                PlaybackRoute(
                    start = selected,
                    api = api as? TvStreamingApi,
                    library = library,
                    onBack = { navController.popBackStack() },
                )
            }
        }
    }
}

@Composable
private fun CatalogRoute(
    kind: CatalogKind,
    query: String?,
    api: TvCatalogApi,
    library: LocalLibraryStore,
    onBack: () -> Unit,
    onSelect: (CatalogItem) -> Unit,
) {
    var refresh by remember { mutableIntStateOf(0) }
    var state by remember { mutableStateOf<CatalogLoadState>(CatalogLoadState.Loading) }
    LaunchedEffect(kind, query, refresh) {
        state = CatalogLoadState.Loading
        try {
            val items = when (kind) {
                CatalogKind.MOVIES -> api.getMovies(query, 1).map {
                    CatalogItem(it.id.toString(), it.titleEnglish.ifBlank { it.title.orEmpty() }, "${it.year} · ${it.rating}")
                }
                CatalogKind.SERIES -> api.getSeries(query, 1).map {
                    CatalogItem(it.id.toString(), it.name, "${it.year} · ${it.genres.joinToString()}")
                }
                CatalogKind.ANIME -> api.getAnime(query, 1).map {
                    CatalogItem(it.id.toString(), it.title, "${it.year} · ${it.type}")
                }
                CatalogKind.SPORTS -> api.getSportsEvents(null).map {
                    CatalogItem(it.slug, "${it.away} at ${it.home}", "${it.league.uppercase()} · ${it.status}")
                }
                CatalogKind.SAVED -> library.savedIds().map { id ->
                    CatalogItem(id, library.savedTitle(id), "Saved on this device")
                }
                CatalogKind.CONTINUE -> library.continueWatching().map { (id, progress) ->
                    val minutes = progress.positionMs / 60_000
                    CatalogItem(id, library.savedTitle(id), "Resume at ${minutes} min")
                }
            }
            state = if (items.isEmpty()) CatalogLoadState.Empty else CatalogLoadState.Content(items)
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (error: Exception) {
            state = CatalogLoadState.Error(error.message ?: "Could not load ${kind.label.lowercase()}.")
        }
    }

    CatalogScreen(
        title = kind.label,
        state = state,
        onRetry = { refresh++ },
        onSelect = onSelect,
        onBack = onBack,
    )
}

@Composable
private fun DetailsRoute(
    kind: CatalogKind,
    id: String,
    api: TvCatalogApi,
    library: LocalLibraryStore,
    onBack: () -> Unit,
    onPlay: (PlaybackStart) -> Unit,
) {
    val itemId = if (kind == CatalogKind.SAVED) id else "${kind.route}:$id"
    var content by remember { mutableStateOf<DetailsContent?>(null) }
    var playback by remember { mutableStateOf<PlaybackStart?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var saved by remember(itemId) { mutableStateOf(library.isSaved(itemId)) }

    LaunchedEffect(kind, id) {
        try {
            when (kind) {
                CatalogKind.MOVIES -> {
                    val movie = api.getMovieDetails(id).movie
                    content = DetailsContent(
                        movie.titleEnglish.ifBlank { movie.title.orEmpty() },
                        movie.summary ?: movie.descriptionFull.orEmpty(),
                        movie.torrents.isNotEmpty(),
                    )
                    playback = movie.torrents.firstOrNull()?.let { it.toPlaybackStart(itemId) }
                }
                CatalogKind.SERIES -> {
                    val details = api.getSeriesDetails(id)
                    val episode = details.episodes.firstOrNull { it.torrents.isNotEmpty() }
                    content = DetailsContent(details.show.name, details.show.summary, episode != null)
                    playback = episode?.torrents?.firstOrNull()?.let {
                        it.toPlaybackStart(itemId, episode.season, episode.number)
                    }
                }
                CatalogKind.ANIME -> {
                    val details = api.getAnimeDetails(id)
                    val torrent = details.allTorrents.firstOrNull()
                        ?: details.episodes.firstNotNullOfOrNull { it.torrents.firstOrNull() }
                    content = DetailsContent(details.anime.title, details.anime.synopsis, torrent != null)
                    playback = torrent?.toPlaybackStart(itemId)
                }
                CatalogKind.SPORTS -> {
                    val sources = api.getSportsSources(id)
                    val hlsSource = sources.firstOrNull { it.isHls }
                    content = DetailsContent(
                        title = id.replace('-', ' '),
                        description = if (hlsSource == null) "No supported HLS source is available." else "Live event stream",
                        playable = hlsSource != null,
                        unsupportedSource = sources.isNotEmpty() && hlsSource == null,
                    )
                    playback = hlsSource?.let {
                        PlaybackStart(itemId, streamUrl = it.url, mimeType = "application/x-mpegURL", isHls = true)
                    }
                }
                CatalogKind.SAVED -> {
                    content = DetailsContent(id, "Saved to this device.", false)
                }
                CatalogKind.CONTINUE -> {
                    content = DetailsContent(id, "Continue watching is available from the home screen.", false)
                }
            }
            content?.title?.let { library.rememberTitle(itemId, it) }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (exception: Exception) {
            error = exception.message ?: "Could not load details."
        }
    }

    DetailsScreen(
        content = content,
        error = error,
        isSaved = saved,
        onToggleSaved = {
            if (saved) library.remove(itemId) else library.save(itemId, content?.title ?: itemId)
            saved = !saved
        },
        onPlay = { playback?.let(onPlay) },
        onBack = onBack,
    )
}

private fun MovieTorrent.toPlaybackStart(id: String): PlaybackStart =
    PlaybackStart(id, request = StreamRequest(torrentUrl = url.takeUnless { it.startsWith("magnet:", true) }, magnetLink = url.takeIf { it.startsWith("magnet:", true) }))

private fun SeriesTorrent.toPlaybackStart(id: String, season: Int, episode: Int): PlaybackStart =
    PlaybackStart(
        id,
        request = StreamRequest(
            magnetLink = magnetUrl,
            seasonNumber = season,
            episodeNumber = episode,
            fileIndex = fileIndex,
        ),
    )

private fun AnimeTorrent.toPlaybackStart(id: String): PlaybackStart =
    PlaybackStart(
        id,
        request = StreamRequest(
            magnetLink = magnetUrl.takeIf(String::isNotBlank),
            torrentUrl = torrentUrl,
            episodeNumber = episode,
        ),
    )
