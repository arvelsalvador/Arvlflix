package com.arvlflix.tv.data

import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.OkHttpClient
import okhttp3.ResponseBody
import retrofit2.Response
import retrofit2.Retrofit
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query
import retrofit2.http.Streaming
import retrofit2.converter.kotlinx.serialization.asConverterFactory
import kotlinx.serialization.json.Json
import okhttp3.MediaType.Companion.toMediaType

class ArvlFlixApi(
    private val webBaseUrl: HttpUrl,
    private val backendBaseUrl: HttpUrl,
    client: OkHttpClient = OkHttpClient(),
) : TvCatalogApi, TvStreamingApi {
    private val json = Json { ignoreUnknownKeys = true; explicitNulls = false }
    private val web = retrofit(webBaseUrl, client).create(WebService::class.java)
    private val backend = retrofit(backendBaseUrl, client).create(BackendService::class.java)

    override suspend fun search(query: String): List<Movie> =
        web.search(query).requireBody()

    override suspend fun getMovies(query: String?, page: Int): List<Movie> =
        if (query.isNullOrBlank()) {
            web.getMovies("all", page).requireBody()
        } else {
            web.search(query, page).requireBody()
        }

    override suspend fun getMovieDetails(id: String): MovieDetailResponse =
        web.getMovieDetails(id).requireBody()

    override suspend fun getSeries(query: String?, page: Int): List<SeriesShow> =
        web.getSeries(query?.takeIf(String::isNotBlank), page).requireBody()

    override suspend fun getSeriesDetails(id: String): SeriesDetailResponse =
        web.getSeriesDetails(id).requireBody()

    override suspend fun getSeriesTorrents(
        id: String,
        imdbId: String,
        season: Int,
        episode: Int,
        title: String,
    ): List<SeriesTorrent> =
        web.getSeriesTorrents(id, imdbId, season, episode, title).requireBody().torrents

    override suspend fun getAnime(query: String?, page: Int): List<AnimeShow> =
        web.getAnime(query?.takeIf(String::isNotBlank), page).requireBody()

    override suspend fun getAnimeDetails(id: String): AnimeDetailResponse =
        web.getAnimeDetails(id).requireBody()

    override suspend fun getAnimeEpisode(title: String, episode: Int): List<AnimeTorrent> =
        web.getAnimeEpisode(title, episode).requireBody()

    override suspend fun getSportsEvents(league: String?): List<SportsEvent> =
        backend.getSportsEvents(league?.takeIf(String::isNotBlank)).requireBody()

    override suspend fun getSportsSources(slug: String): List<SportsSource> =
        backend.getSportsSources(slug).requireBody().map { source ->
            source.copy(
                url = resolveBackendUrl(source.url),
                embedUrl = source.embedUrl?.let(::resolveBackendUrl),
            )
        }

    override suspend fun startStream(request: StreamRequest): StreamResponse {
        val response = backend.startStream(request).requireBody()
        return response.copy(
            streamUrl = resolveBackendUrl(response.streamUrl),
            subtitles = response.subtitles.map { subtitle ->
                subtitle.copy(url = resolveBackendUrl(subtitle.url))
            },
        )
    }

    override suspend fun prefetch(request: StreamRequest): PrefetchResponse =
        backend.prefetch(request).requireBody()

    override suspend fun getStatus(infoHash: String): StreamStatus =
        backend.getStatus(infoHash).requireBody()

    @Streaming
    override suspend fun getVideo(infoHash: String): ResponseBody = backend.getVideo(infoHash)

    override suspend fun getTorrentSubtitle(infoHash: String, fileIndex: Int): ResponseBody =
        backend.getTorrentSubtitle(infoHash, fileIndex)

    private fun resolveBackendUrl(pathOrUrl: String): String {
        val absolute = pathOrUrl.toHttpUrlOrNull()
        return (absolute ?: backendBaseUrl.resolve(pathOrUrl))
            ?.toString()
            ?: throw IllegalArgumentException("Invalid backend resource URL")
    }

    private fun <T> Response<T>.requireBody(): T {
        if (!isSuccessful) throw retrofit2.HttpException(this)
        return body() ?: throw IllegalStateException("The server returned an empty response body")
    }

    private fun retrofit(baseUrl: HttpUrl, client: OkHttpClient): Retrofit =
        Retrofit.Builder()
            .baseUrl(baseUrl)
            .client(client)
            .addConverterFactory(json.asConverterFactory("application/json".toMediaType()))
            .build()

    private interface WebService {
        @GET("api/search")
        suspend fun search(
            @Query("q") query: String,
            @Query("page") page: Int = 1,
        ): Response<List<Movie>>

        @GET("api/movies")
        suspend fun getMovies(
            @Query("category") category: String,
            @Query("page") page: Int,
            @Query("limit") limit: Int = 24,
        ): Response<List<Movie>>

        @GET("api/movies/{id}")
        suspend fun getMovieDetails(@Path("id") id: String): Response<MovieDetailResponse>

        @GET("api/series")
        suspend fun getSeries(
            @Query("q") query: String?,
            @Query("page") page: Int,
            @Query("limit") limit: Int = 24,
        ): Response<List<SeriesShow>>

        @GET("api/series/{id}")
        suspend fun getSeriesDetails(@Path("id") id: String): Response<SeriesDetailResponse>

        @GET("api/series/{id}/torrents")
        suspend fun getSeriesTorrents(
            @Path("id") id: String,
            @Query("imdb") imdbId: String,
            @Query("season") season: Int,
            @Query("episode") episode: Int,
            @Query("title") title: String,
        ): Response<SeriesTorrentsResponse>

        @GET("api/anime")
        suspend fun getAnime(
            @Query("q") query: String?,
            @Query("page") page: Int,
            @Query("filter") filter: String = "bypopularity",
            @Query("limit") limit: Int = 25,
        ): Response<List<AnimeShow>>

        @GET("api/anime/{id}")
        suspend fun getAnimeDetails(@Path("id") id: String): Response<AnimeDetailResponse>

        @GET("api/anime/episode")
        suspend fun getAnimeEpisode(
            @Query("title") title: String,
            @Query("ep") episode: Int,
        ): Response<List<AnimeTorrent>>
    }

    private interface BackendService {
        @GET("api/sports/events")
        suspend fun getSportsEvents(@Query("league") league: String?): Response<List<SportsEvent>>

        @GET("api/sports/events/{slug}/sources")
        suspend fun getSportsSources(@Path("slug") slug: String): Response<List<SportsSource>>

        @POST("api/stream")
        suspend fun startStream(@Body request: StreamRequest): Response<StreamResponse>

        @POST("api/prefetch")
        suspend fun prefetch(@Body request: StreamRequest): Response<PrefetchResponse>

        @GET("api/status/{infoHash}")
        suspend fun getStatus(@Path("infoHash") infoHash: String): Response<StreamStatus>

        @Streaming
        @GET("api/video/{infoHash}")
        suspend fun getVideo(@Path("infoHash") infoHash: String): ResponseBody

        @GET("api/torrent-subtitles/{infoHash}/{fileIndex}")
        suspend fun getTorrentSubtitle(
            @Path("infoHash") infoHash: String,
            @Path("fileIndex") fileIndex: Int,
        ): ResponseBody
    }
}
