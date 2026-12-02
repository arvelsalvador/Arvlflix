package com.arvlflix.tv.player

import com.arvlflix.tv.data.StreamRequest
import com.arvlflix.tv.data.StreamResponse
import com.arvlflix.tv.data.SubtitleTrack
import com.arvlflix.tv.data.TvStreamingApi
import com.arvlflix.tv.data.ViewingProgress
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class PlaybackViewModelTest {
    @Test
    fun createsStreamAndPreparesPlayerWithResolvedMedia() = runTest {
        val player = FakePlayer()
        val api = object : TvStreamingApi {
            override suspend fun startStream(request: StreamRequest) = streamResponse()
        }
        val viewModel = PlaybackViewModel(api, player, FakeProgressStore(), StandardTestDispatcher(testScheduler))

        viewModel.start(PlaybackTarget("movie:7", request = StreamRequest(magnetLink = "magnet:?xt=urn:btih:hash")))
        advanceUntilIdle()

        assertTrue(viewModel.state.value is PlaybackUiState.Ready)
        assertEquals("https://backend.example/api/video/hash", player.url)
    }

    @Test
    fun backendFailureShowsRecoverableErrorAndReleasesPlayer() = runTest {
        val player = FakePlayer()
        val api = object : TvStreamingApi {
            override suspend fun startStream(request: StreamRequest): StreamResponse {
                throw IllegalStateException("Backend unavailable")
            }
        }
        val viewModel = PlaybackViewModel(api, player, FakeProgressStore(), StandardTestDispatcher(testScheduler))

        viewModel.start(PlaybackTarget("movie:7", request = StreamRequest(magnetLink = "magnet:?xt=urn:btih:hash")))
        advanceUntilIdle()

        assertEquals(PlaybackUiState.Error("Backend unavailable"), viewModel.state.value)
        assertEquals(1, player.releaseCount)
    }

    @Test
    fun closingPlaybackPersistsProgressAndReleasesTheSessionOnce() = runTest {
        val player = FakePlayer()
        val progress = FakeProgressStore()
        val api = object : TvStreamingApi {
            override suspend fun startStream(request: StreamRequest) = streamResponse()
        }
        val viewModel = PlaybackViewModel(api, player, progress, StandardTestDispatcher(testScheduler))
        viewModel.start(PlaybackTarget("movie:7", request = StreamRequest(magnetLink = "magnet:?xt=urn:btih:hash")))
        advanceUntilIdle()
        player.positionMs = 32_000L
        player.durationMs = 100_000L

        viewModel.close()
        viewModel.close()

        assertEquals(ViewingProgress(32_000L, 100_000L), progress.values["movie:7"])
        assertEquals(1, player.releaseCount)
    }

    @Test
    fun rejectsNonHlsSportsEmbedsInsteadOfPassingThemToThePlayer() = runTest {
        val player = FakePlayer()
        val viewModel = PlaybackViewModel(object : TvStreamingApi {}, player, FakeProgressStore(), StandardTestDispatcher(testScheduler))

        viewModel.start(PlaybackTarget("sports:event", streamUrl = "https://embed.example/watch", isHls = false))
        advanceUntilIdle()

        assertTrue(viewModel.state.value is PlaybackUiState.Error)
        assertEquals(null, player.url)
    }

    private fun streamResponse() = StreamResponse(
        streamUrl = "https://backend.example/api/video/hash",
        infoHash = "hash",
        fileName = "movie.mp4",
        fileSize = 100_000L,
        mimeType = "video/mp4",
        audioCodec = "aac",
        audioTranscoded = false,
        subtitles = listOf(
            SubtitleTrack("sub", "en", "English", "English", "https://backend.example/sub.vtt", "torrent", "movie.en.srt"),
        ),
    )
}

private class FakePlayer : PlaybackPlayer {
    var url: String? = null
    var positionMs = 0L
    var durationMs = 0L
    var releaseCount = 0

    override fun prepare(url: String, mimeType: String, subtitles: List<SubtitleTrack>) {
        this.url = url
    }

    override fun setErrorListener(listener: (String) -> Unit) = Unit
    override fun play() = Unit
    override fun pause() = Unit
    override fun seekBy(deltaMs: Long) = Unit
    override fun seekTo(positionMs: Long) = Unit
    override fun selectSubtitle(index: Int) = Unit
    override fun release() {
        releaseCount++
    }
}

private class FakeProgressStore : PlaybackProgressStore {
    val values = mutableMapOf<String, ViewingProgress>()

    override fun saveProgress(id: String, positionMs: Long, durationMs: Long) {
        values[id] = ViewingProgress(positionMs, durationMs)
    }

    override fun getProgress(id: String): ViewingProgress? = values[id]
}
