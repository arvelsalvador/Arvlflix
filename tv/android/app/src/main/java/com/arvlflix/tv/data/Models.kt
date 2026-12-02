package com.arvlflix.tv.data

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull

@Serializable
data class Movie(
    val id: Int,
    @SerialName("imdb_code") val imdbCode: String? = null,
    val title: String? = null,
    @SerialName("title_english") val titleEnglish: String = "",
    @SerialName("title_long") val titleLong: String? = null,
    val year: Int = 0,
    val rating: Double = 0.0,
    val runtime: Int? = null,
    val genres: List<String> = emptyList(),
    val summary: String? = null,
    @SerialName("description_intro") val descriptionIntro: String? = null,
    @SerialName("description_full") val descriptionFull: String? = null,
    val language: String? = null,
    @SerialName("mpa_rating") val mpaRating: String? = null,
    @SerialName("like_count") val likeCount: Int? = null,
    @SerialName("download_count") val downloadCount: Int? = null,
    @SerialName("yt_trailer_code") val trailerCode: String? = null,
    @SerialName("date_uploaded") val dateUploaded: String? = null,
    @SerialName("background_image") val backgroundImage: String? = null,
    @SerialName("background_image_original") val backgroundImageOriginal: String? = null,
    @SerialName("medium_cover_image") val mediumCoverImage: String? = null,
    @SerialName("large_cover_image") val largeCoverImage: String = "",
    @SerialName("large_screenshot_image1") val screenshot1: String? = null,
    @SerialName("large_screenshot_image2") val screenshot2: String? = null,
    @SerialName("large_screenshot_image3") val screenshot3: String? = null,
    val cast: List<MovieCastMember> = emptyList(),
    val torrents: List<MovieTorrent> = emptyList(),
)

@Serializable
data class MovieCastMember(
    val name: String,
    @SerialName("character_name") val characterName: String? = null,
    @SerialName("url_small_image") val image: String? = null,
    @SerialName("imdb_code") val imdbCode: String? = null,
)

@Serializable
data class MovieTorrent(
    val hash: String = "",
    val quality: String? = null,
    val type: String? = null,
    val size: String? = null,
    val seeds: Int? = null,
    val peers: Int? = null,
    val url: String,
    val title: String? = null,
    @SerialName("date_uploaded") val dateUploaded: String? = null,
)

@Serializable
data class MovieDetailResponse(
    val movie: Movie,
    val suggestions: List<Movie> = emptyList(),
)

@Serializable
data class SeriesTorrent(
    val id: Int,
    val title: String,
    @SerialName("magnet_url") val magnetUrl: String,
    val hash: String,
    val season: Int,
    val episode: Int,
    val seeds: Int,
    val peers: Int,
    @SerialName("size_bytes") val sizeBytes: Long,
    val quality: String,
    @SerialName("fileIdx") val fileIndex: Int? = null,
)

@Serializable
data class SeriesEpisode(
    val id: Int,
    val name: String,
    val season: Int,
    val number: Int,
    val airdate: String? = null,
    val runtime: Int? = null,
    val rating: Double? = null,
    val summary: String? = null,
    val image: String? = null,
    val torrents: List<SeriesTorrent> = emptyList(),
)

@Serializable
data class SeriesShow(
    val id: Int,
    val name: String,
    val premiered: String? = null,
    val year: Int = 0,
    val status: String? = null,
    val rating: Double = 0.0,
    val runtime: Int? = null,
    val language: String? = null,
    val genres: List<String> = emptyList(),
    val summary: String = "",
    @SerialName("imdb_id") val imdbId: String? = null,
    val network: String? = null,
    val poster: String = "",
    val backdrop: String = "",
    val cast: List<SeriesCastMember> = emptyList(),
)

@Serializable
data class SeriesCastMember(
    val name: String,
    val character: String? = null,
    val image: String? = null,
)

@Serializable
data class SeriesDetailResponse(
    val show: SeriesShow,
    val episodes: List<SeriesEpisode> = emptyList(),
    val seasons: List<Int> = emptyList(),
)

@Serializable
data class SeriesTorrentsResponse(val torrents: List<SeriesTorrent> = emptyList())

@Serializable
data class AnimeTorrent(
    val id: String,
    val title: String,
    val infoHash: String,
    @SerialName("magnet_url") val magnetUrl: String,
    @SerialName("torrent_url") val torrentUrl: String? = null,
    val quality: String,
    val seeds: Int = 0,
    val leechers: Int = 0,
    val size: String = "",
    val episode: Int? = null,
    val isBatch: Boolean = false,
    val isMp4Preferred: Boolean = false,
    val pubDate: String? = null,
)

@Serializable
data class AnimeEpisode(
    val number: Int,
    val title: String,
    val aired: String? = null,
    val score: Double? = null,
    val filler: Boolean? = null,
    val recap: Boolean? = null,
    val torrents: List<AnimeTorrent> = emptyList(),
)

@Serializable
data class AnimeShow(
    val id: Int,
    val title: String,
    @SerialName("title_english") val titleEnglish: String? = null,
    @SerialName("title_japanese") val titleJapanese: String? = null,
    val type: String,
    @SerialName("episodes_count") val episodesCount: Int? = null,
    val status: String? = null,
    val year: Int = 0,
    val rating: Double = 0.0,
    @SerialName("scored_by") val scoredBy: Int? = null,
    val duration: String? = null,
    val genres: List<String> = emptyList(),
    val studios: List<String> = emptyList(),
    val synopsis: String = "",
    val poster: String = "",
    val backdrop: String = "",
    @SerialName("trailer_youtube_id") val trailerYoutubeId: String? = null,
    val url: String? = null,
)

@Serializable
data class AnimeDetailResponse(
    val anime: AnimeShow,
    val episodes: List<AnimeEpisode> = emptyList(),
    val allTorrents: List<AnimeTorrent> = emptyList(),
)

@Serializable
data class SportsEvent(
    val id: JsonElement,
    val slug: String,
    val league: String,
    val home: String,
    val away: String,
    @SerialName("home_abbr") val homeAbbreviation: String? = null,
    @SerialName("away_abbr") val awayAbbreviation: String? = null,
    @SerialName("home_logo") val homeLogo: String? = null,
    @SerialName("away_logo") val awayLogo: String? = null,
    @SerialName("home_score") val homeScore: String? = null,
    @SerialName("away_score") val awayScore: String? = null,
    @SerialName("starts_at") val startsAt: String,
    val status: String,
    val mirrors: JsonElement = JsonNull,
    val highlights: List<SportsHighlight> = emptyList(),
    @SerialName("youtube_highlights") val youtubeHighlights: List<SportsYoutubeHighlight> = emptyList(),
)

@Serializable
data class SportsSource(
    val id: JsonElement? = null,
    val provider: String = "",
    val label: String = "",
    val url: String,
    @SerialName("embed_url") val embedUrl: String? = null,
    @SerialName("is_hls") val isHls: Boolean = false,
    val health: Int? = null,
    val manual: Boolean = false,
)

@Serializable
data class SportsHighlight(
    val id: String,
    val headline: String,
    val duration: Double? = null,
    val thumbnail: String? = null,
    @SerialName("mp4Url") val mp4Url: String,
)

@Serializable
data class SportsYoutubeHighlight(
    val videoId: String,
    val title: String,
    val channel: String,
    val duration: String? = null,
    val thumbnail: String,
    val published: String? = null,
)

@Serializable
data class StreamRequest(
    val magnetLink: String? = null,
    val torrentUrl: String? = null,
    val seasonNumber: Int? = null,
    val episodeNumber: Int? = null,
    val fileIndex: Int? = null,
)

@Serializable
data class StreamResponse(
    val streamUrl: String,
    val infoHash: String,
    val fileName: String,
    val fileSize: Long,
    val mimeType: String,
    val audioCodec: String? = null,
    val audioTranscoded: Boolean = false,
    val subtitles: List<SubtitleTrack> = emptyList(),
)

@Serializable
data class SubtitleTrack(
    val id: String,
    val lang: String,
    val langLabel: String,
    val label: String,
    val url: String,
    val source: String,
    val releaseName: String,
)

@Serializable
data class StreamStatus(
    val infoHash: String,
    val progress: Double,
    val downloadSpeed: Long,
    val uploadSpeed: Long,
    val numPeers: Int,
    val downloaded: Long,
    val length: Long,
    val done: Boolean,
)

@Serializable
data class PrefetchResponse(
    val ok: Boolean,
    val infoHash: String? = null,
    val numPeers: Int? = null,
    val progress: Double? = null,
    val message: String? = null,
)

@Serializable
data class ApiError(val error: String? = null, val code: String? = null)
