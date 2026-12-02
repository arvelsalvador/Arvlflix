package com.arvlflix.tv.player

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.tv.material3.Button
import androidx.tv.material3.MaterialTheme
import androidx.tv.material3.Text
import com.arvlflix.tv.data.LocalLibraryStore
import com.arvlflix.tv.data.TvStreamingApi
import com.arvlflix.tv.data.SubtitleTrack
import com.arvlflix.tv.ui.PlaybackStart
import kotlinx.coroutines.delay

@Composable
fun PlaybackRoute(
    start: PlaybackStart,
    api: TvStreamingApi?,
    library: LocalLibraryStore,
    onBack: () -> Unit,
) {
    val context = LocalContext.current
    val player = androidx.compose.runtime.remember(context) { Media3PlayerController(context) }
    val viewModel = androidx.compose.runtime.remember(start, api, library, player) {
        PlaybackViewModel(api ?: object : TvStreamingApi {}, player, library)
    }
    PlaybackScreen(start, viewModel, player, onBack)
}

@Composable
fun PlaybackScreen(
    start: PlaybackStart,
    viewModel: PlaybackViewModel,
    player: Media3PlayerController,
    onBack: () -> Unit,
) {
    val state by viewModel.state.collectAsState()
    LaunchedEffect(start) {
        viewModel.start(PlaybackTarget.from(start))
    }
    LaunchedEffect(state) {
        while (state is PlaybackUiState.Ready) {
            delay(15_000)
            viewModel.persistProgress()
        }
    }
    DisposableEffect(viewModel) {
        onDispose { viewModel.close() }
    }
    BackHandler { onBack() }

    Column(
        modifier = Modifier.fillMaxSize().padding(horizontal = 40.dp, vertical = 24.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        when (val current = state) {
            PlaybackUiState.Loading -> Text("Preparing stream…", style = MaterialTheme.typography.titleLarge)
            is PlaybackUiState.Error -> {
                Text(current.message, style = MaterialTheme.typography.titleLarge)
                Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                    Button(onClick = { viewModel.start(PlaybackTarget.from(start)) }) { Text("Retry") }
                    Button(onClick = onBack) { Text("Back") }
                }
            }
            is PlaybackUiState.Ready -> {
                AndroidView(
                    factory = { viewContext -> androidx.media3.ui.PlayerView(viewContext).apply {
                        player.attachTo(this)
                        setShowBuffering(androidx.media3.ui.PlayerView.SHOW_BUFFERING_ALWAYS)
                    } },
                    modifier = Modifier.fillMaxWidth().weight(1f).testTag("video-player"),
                )
                Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                    Button(onClick = { viewModel.seekBy(-10_000) }) { Text("−10 sec") }
                    Button(onClick = { viewModel.togglePlayback() }, modifier = Modifier.testTag("play-pause")) {
                        Text(if (current.isPlaying) "Pause" else "Play")
                    }
                    Button(onClick = { viewModel.seekBy(10_000) }) { Text("+10 sec") }
                    Button(onClick = onBack) { Text("Back") }
                }
                current.response?.subtitles?.takeIf { it.isNotEmpty() }?.let {
                    SubtitleControls(it, viewModel::selectSubtitle)
                }
            }
        }
    }
}

@Composable
private fun SubtitleControls(subtitles: List<SubtitleTrack>, onSelect: (Int) -> Unit) {
    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Button(onClick = { onSelect(-1) }) { Text("Subtitles off") }
        subtitles.forEachIndexed { index, track ->
            Button(onClick = { onSelect(index) }) { Text(track.langLabel) }
        }
    }
}
