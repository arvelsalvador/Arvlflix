package com.arvlflix.tv.player

import com.arvlflix.tv.data.StreamRequest
import com.arvlflix.tv.data.StreamResponse
import com.arvlflix.tv.data.SubtitleTrack
import com.arvlflix.tv.data.TvStreamingApi
import com.arvlflix.tv.data.ViewingProgress
import com.arvlflix.tv.ui.PlaybackStart
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

data class PlaybackTarget(
    val mediaId: String,
    val request: StreamRequest? = null,
    val streamUrl: String? = null,
    val mimeType: String = "video/mp4",
    val isHls: Boolean = false,
) {
    companion object {
        fun from(start: PlaybackStart) = PlaybackTarget(
            mediaId = start.mediaId,
            request = start.request,
            streamUrl = start.streamUrl,
            mimeType = start.mimeType,
            isHls = start.isHls,
        )
    }
}

sealed interface PlaybackUiState {
    data object Loading : PlaybackUiState
    data class Ready(
        val response: StreamResponse?,
        val streamUrl: String,
        val mimeType: String,
        val isPlaying: Boolean = true,
    ) : PlaybackUiState
    data class Error(val message: String) : PlaybackUiState
}

interface PlaybackProgressStore {
    fun saveProgress(id: String, positionMs: Long, durationMs: Long)
    fun getProgress(id: String): ViewingProgress?
}

interface PlaybackPlayer {
    val positionMs: Long
    val durationMs: Long
    fun prepare(url: String, mimeType: String, subtitles: List<SubtitleTrack>)
    fun setErrorListener(listener: (String) -> Unit)
    fun play()
    fun pause()
    fun seekBy(deltaMs: Long)
    fun seekTo(positionMs: Long)
    fun selectSubtitle(index: Int)
    fun release()
}

class PlaybackViewModel(
    private val api: TvStreamingApi,
    private val player: PlaybackPlayer,
    private val progressStore: PlaybackProgressStore,
    dispatcher: CoroutineDispatcher = Dispatchers.Main.immediate,
) {
    private val scope = CoroutineScope(SupervisorJob() + dispatcher)
    private val mutableState = MutableStateFlow<PlaybackUiState>(PlaybackUiState.Loading)
    val state: StateFlow<PlaybackUiState> = mutableState.asStateFlow()
    private var target: PlaybackTarget? = null
    private var startJob: Job? = null
    private var closed = false

    init {
        player.setErrorListener { message ->
            mutableState.value = PlaybackUiState.Error(message)
            releasePlayer()
        }
    }

    fun start(target: PlaybackTarget) {
        if (closed) return
        this.target = target
        playerReleased = false
        startJob?.cancel()
        startJob = scope.launch {
            mutableState.value = PlaybackUiState.Loading
            try {
                val response: StreamResponse?
                val url: String
                val mimeType: String
                val subtitles: List<SubtitleTrack>
                if (target.streamUrl != null) {
                    if (!target.isHls) {
                        throw IllegalArgumentException("Only HLS sports sources are supported by the TV player.")
                    }
                    response = null
                    url = target.streamUrl
                    mimeType = "application/x-mpegURL"
                    subtitles = emptyList()
                } else {
                    val request = target.request
                        ?: throw IllegalArgumentException("No stream was selected.")
                    response = api.startStream(request)
                    url = response.streamUrl
                    mimeType = response.mimeType
                    subtitles = response.subtitles
                }
                player.prepare(url, mimeType, subtitles)
                progressStore.getProgress(target.mediaId)?.let { progress ->
                    if (progress.positionMs >= 0 && progress.positionMs < progress.durationMs) {
                        player.seekTo(progress.positionMs)
                    }
                }
                player.play()
                mutableState.value = PlaybackUiState.Ready(response, url, mimeType)
            } catch (error: Exception) {
                if (error is kotlinx.coroutines.CancellationException) throw error
                mutableState.value = PlaybackUiState.Error(error.message ?: "Playback could not be started.")
                releasePlayer()
            }
        }
    }

    fun togglePlayback() {
        val current = mutableState.value as? PlaybackUiState.Ready ?: return
        if (current.isPlaying) player.pause() else player.play()
        mutableState.value = current.copy(isPlaying = !current.isPlaying)
    }

    fun seekBy(deltaMs: Long) {
        if (mutableState.value is PlaybackUiState.Ready) player.seekBy(deltaMs)
    }

    fun selectSubtitle(index: Int) {
        if (mutableState.value is PlaybackUiState.Ready) player.selectSubtitle(index)
    }

    fun persistProgress() {
        val currentTarget = target ?: return
        if (mutableState.value !is PlaybackUiState.Ready) return
        if (player.durationMs > 0) {
            progressStore.saveProgress(currentTarget.mediaId, player.positionMs, player.durationMs)
        }
    }

    fun close() {
        if (closed) return
        closed = true
        persistProgress()
        startJob?.cancel()
        scope.cancel()
        releasePlayer()
    }

    private fun releasePlayer() {
        if (playerReleased) return
        playerReleased = true
        player.release()
    }

    private var playerReleased = false
}
