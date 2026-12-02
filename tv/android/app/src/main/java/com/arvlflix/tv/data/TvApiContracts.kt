package com.arvlflix.tv.data

interface TvCatalogApi {
    suspend fun search(query: String): List<Movie> = unsupported()
    suspend fun getMovies(query: String?, page: Int): List<Movie> = unsupported()
    suspend fun getMovieDetails(id: String): MovieDetailResponse = unsupported()
    suspend fun getSeries(query: String?, page: Int): List<SeriesShow> = unsupported()
    suspend fun getSeriesDetails(id: String): SeriesDetailResponse = unsupported()
    suspend fun getSeriesTorrents(id: String, imdbId: String, season: Int, episode: Int, title: String): List<SeriesTorrent> = unsupported()
    suspend fun getAnime(query: String?, page: Int): List<AnimeShow> = unsupported()
    suspend fun getAnimeDetails(id: String): AnimeDetailResponse = unsupported()
    suspend fun getAnimeEpisode(title: String, episode: Int): List<AnimeTorrent> = unsupported()
    suspend fun getSportsEvents(league: String?): List<SportsEvent> = unsupported()
    suspend fun getSportsSources(slug: String): List<SportsSource> = unsupported()

    private fun unsupported(): Nothing = error("This catalog operation is not implemented")
}

interface TvStreamingApi {
    suspend fun startStream(request: StreamRequest): StreamResponse = error("Streaming is unavailable")
    suspend fun prefetch(request: StreamRequest): PrefetchResponse = error("Streaming is unavailable")
    suspend fun getStatus(infoHash: String): StreamStatus = error("Streaming is unavailable")
    suspend fun getVideo(infoHash: String): okhttp3.ResponseBody = error("Streaming is unavailable")
    suspend fun getTorrentSubtitle(infoHash: String, fileIndex: Int): okhttp3.ResponseBody = error("Streaming is unavailable")
}
