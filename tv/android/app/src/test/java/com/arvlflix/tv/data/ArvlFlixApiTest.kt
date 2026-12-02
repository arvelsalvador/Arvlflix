package com.arvlflix.tv.data

import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okhttp3.tls.HeldCertificate
import okhttp3.tls.HandshakeCertificates
import okhttp3.OkHttpClient
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import retrofit2.HttpException

class ArvlFlixApiTest {
    private lateinit var server: MockWebServer
    private lateinit var api: ArvlFlixApi
    private lateinit var backendUrl: okhttp3.HttpUrl

    @Before
    fun setUp() {
        server = MockWebServer()
        val certificate = HeldCertificate.Builder()
            .addSubjectAlternativeName("localhost")
            .addSubjectAlternativeName("127.0.0.1")
            .build()
        val serverCertificates = HandshakeCertificates.Builder()
            .heldCertificate(certificate)
            .build()
        val clientCertificates = HandshakeCertificates.Builder()
            .addTrustedCertificate(certificate.certificate)
            .build()
        server.useHttps(serverCertificates.sslSocketFactory(), false)
        server.start()
        backendUrl = server.url("/").newBuilder().scheme("https").build()
        val client = OkHttpClient.Builder()
            .sslSocketFactory(clientCertificates.sslSocketFactory(), clientCertificates.trustManager)
            .build()
        api = ArvlFlixApi(backendUrl, backendUrl, client)
    }

    @After
    fun tearDown() {
        server.shutdown()
    }

    @Test
    fun releaseOriginsMustBeHttpsAndNeverDefaultToLocalhost() {
        assertEquals("https", ApiOrigins.parse("https://web.example", "https://api.example", true).web.scheme)
        assertTrue(runCatching { ApiOrigins.parse("http://web.example", "https://api.example", true) }.isFailure)
        assertTrue(runCatching { ApiOrigins.parse("http://web.example", "https://api.example", false) }.isFailure)
        assertTrue(runCatching { ApiOrigins.parse("", "https://api.example", false) }.isFailure)
        assertTrue(runCatching { ApiOrigins.parse("not-an-origin", "https://api.example", false) }.isFailure)
        assertTrue(runCatching { ApiOrigins.parse("https://web.example/path", "https://api.example", false) }.isFailure)
        assertTrue(runCatching { ApiOrigins.parse("https://localhost", "https://api.example", true) }.isFailure)
    }

    @Test
    fun readsMovieSeriesAnimeAndSportsResponses() = runBlocking {
        server.enqueue(MockResponse().setBody("""[{"id":7,"title_english":"Film","year":2024,"rating":8.1,"large_cover_image":"https://img.example/film.jpg"}]"""))
        assertEquals("Film", api.getMovies(null, 1).single().titleEnglish)
        assertTrue(server.takeRequest().path!!.startsWith("/api/movies?category=all"))

        server.enqueue(MockResponse().setBody("""[{"id":8,"name":"Show","year":2023,"rating":7.5,"genres":[],"summary":"","poster":"","backdrop":""}]"""))
        assertEquals("Show", api.getSeries("show", 1).single().name)
        assertTrue(server.takeRequest().path!!.startsWith("/api/series?q=show"))

        server.enqueue(MockResponse().setBody("""[{"id":9,"title":"Anime","type":"TV","episodes_count":12,"year":2024,"rating":8.0,"genres":[],"studios":[],"synopsis":"","poster":"","backdrop":""}]"""))
        assertEquals("Anime", api.getAnime("anime", 1).single().title)
        assertTrue(server.takeRequest().path!!.startsWith("/api/anime?q=anime"))

        server.enqueue(MockResponse().setBody("""[{"id":1,"slug":"game","league":"nba","home":"Home","away":"Away","starts_at":"2026-01-01T00:00:00Z","status":"in","mirrors":1}]"""))
        assertEquals("game", api.getSportsEvents("nba").single().slug)
        assertTrue(server.takeRequest().path!!.startsWith("/api/sports/events?league=nba"))
    }

    @Test
    fun acceptsEmptyCatalogResponses() = runBlocking {
        server.enqueue(MockResponse().setBody("[]"))
        assertTrue(api.getMovies(null, 1).isEmpty())
        server.enqueue(MockResponse().setBody("[]"))
        assertTrue(api.getSeries(null, 1).isEmpty())
        server.enqueue(MockResponse().setBody("[]"))
        assertTrue(api.getAnime(null, 1).isEmpty())
    }

    @Test
    fun nonSuccessfulResponsesRemainRecoverableHttpErrors() = runBlocking {
        server.enqueue(MockResponse().setResponseCode(503).setBody("""{"error":"offline"}"""))
        val failure = runCatching { api.getMovies(null, 1) }.exceptionOrNull()
        assertTrue(failure is HttpException)
        assertEquals(503, (failure as HttpException).code())
    }

    @Test
    fun resolvesRelativeSportsProxySourcesAgainstBackendOrigin() = runBlocking {
        server.enqueue(
            MockResponse().setBody(
                """[{"id":3,"provider":"manual","label":"Live","url":"/api/proxy/3","embed_url":"/api/proxy/3","is_hls":true,"health":100,"manual":true}]"""
            )
        )

        val source = api.getSportsSources("game").single()

        assertEquals(backendUrl.resolve("/api/proxy/3").toString(), source.url)
        assertEquals(backendUrl.resolve("/api/proxy/3").toString(), source.embedUrl)
        assertEquals(true, source.isHls)
    }

    @Test
    fun resolvesRelativeStreamAndSubtitleUrlsAgainstBackendOrigin() = runBlocking {
        server.enqueue(
            MockResponse().setBody(
                """{"streamUrl":"/api/video/abc","infoHash":"abc","fileName":"movie.mp4","fileSize":123,"mimeType":"video/mp4","audioCodec":"aac","audioTranscoded":false,"subtitles":[{"id":"sub","lang":"en","langLabel":"English","label":"English (Torrent)","url":"/api/torrent-subtitles/abc/1","source":"torrent","releaseName":"movie.en.srt"}]}"""
            )
        )
        val response = api.startStream(StreamRequest(magnetLink = "magnet:?xt=urn:btih:abc"))
        assertEquals(backendUrl.resolve("/api/video/abc").toString(), response.streamUrl)
        assertEquals(backendUrl.resolve("/api/torrent-subtitles/abc/1").toString(), response.subtitles.single().url)
    }
}
