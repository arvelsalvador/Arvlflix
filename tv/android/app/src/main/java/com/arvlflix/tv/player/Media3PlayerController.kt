package com.arvlflix.tv.player

import android.content.Context
import android.net.Uri
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.Player
import androidx.media3.common.TrackSelectionOverride
import androidx.media3.common.Tracks
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.PlayerView
import com.arvlflix.tv.data.SubtitleTrack

class Media3PlayerController(context: Context) : PlaybackPlayer {
    private val appContext = context.applicationContext
    lateinit var exoPlayer: ExoPlayer
        private set
    private var released = false
    private var errorListener: (String) -> Unit = {}

    init {
        createPlayer()
    }

    private fun createPlayer() {
        exoPlayer = ExoPlayer.Builder(appContext).build()
        exoPlayer.addListener(object : Player.Listener {
            override fun onPlayerError(error: androidx.media3.common.PlaybackException) {
                errorListener(error.message ?: "The selected video format could not be played.")
            }
        })
    }

    override val positionMs: Long get() = exoPlayer.currentPosition.coerceAtLeast(0)
    override val durationMs: Long get() = exoPlayer.duration.takeIf { it > 0 } ?: 0

    override fun prepare(url: String, mimeType: String, subtitles: List<SubtitleTrack>) {
        if (released) {
            released = false
            createPlayer()
        }
        val subtitleConfigurations = subtitles.mapIndexed { index, subtitle ->
            MediaItem.SubtitleConfiguration.Builder(Uri.parse(subtitle.url))
                .setMimeType(MimeTypes.TEXT_VTT)
                .setLanguage(subtitle.lang)
                .setLabel(subtitle.label)
                .setSelectionFlags(if (index == 0) C.SELECTION_FLAG_DEFAULT else 0)
                .build()
        }
        val item = MediaItem.Builder()
            .setUri(url)
            .setMimeType(mimeType)
            .setSubtitleConfigurations(subtitleConfigurations)
            .build()
        exoPlayer.setMediaItem(item)
        exoPlayer.prepare()
    }

    override fun setErrorListener(listener: (String) -> Unit) {
        errorListener = listener
    }

    override fun play() {
        exoPlayer.play()
    }

    override fun pause() {
        exoPlayer.pause()
    }

    override fun seekBy(deltaMs: Long) {
        exoPlayer.seekTo((exoPlayer.currentPosition + deltaMs).coerceAtLeast(0))
    }

    override fun seekTo(positionMs: Long) {
        exoPlayer.seekTo(positionMs.coerceAtLeast(0))
    }

    override fun selectSubtitle(index: Int) {
        val textGroups = exoPlayer.currentTracks.groups.filter { it.type == C.TRACK_TYPE_TEXT }
        if (index < 0) {
            exoPlayer.trackSelectionParameters = exoPlayer.trackSelectionParameters
                .buildUpon()
                .setTrackTypeDisabled(C.TRACK_TYPE_TEXT, true)
                .clearOverridesOfType(C.TRACK_TYPE_TEXT)
                .build()
            return
        }
        val group = textGroups.getOrNull(index) ?: return
        exoPlayer.trackSelectionParameters = exoPlayer.trackSelectionParameters
            .buildUpon()
            .setTrackTypeDisabled(C.TRACK_TYPE_TEXT, false)
            .clearOverridesOfType(C.TRACK_TYPE_TEXT)
            .addOverride(TrackSelectionOverride(group.mediaTrackGroup, 0))
            .build()
    }

    override fun release() {
        if (released) return
        released = true
        exoPlayer.release()
    }

    fun attachTo(view: PlayerView) {
        view.player = exoPlayer
        view.useController = false
    }
}
