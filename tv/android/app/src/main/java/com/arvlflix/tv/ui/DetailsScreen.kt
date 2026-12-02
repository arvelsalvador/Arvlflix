package com.arvlflix.tv.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.tv.material3.Button
import androidx.tv.material3.MaterialTheme
import androidx.tv.material3.Text

data class DetailsContent(
    val title: String,
    val description: String,
    val playable: Boolean,
    val unsupportedSource: Boolean = false,
)

@Composable
fun DetailsScreen(
    content: DetailsContent?,
    error: String?,
    isSaved: Boolean,
    onToggleSaved: () -> Unit,
    onPlay: () -> Unit,
    onBack: () -> Unit,
) {
    Column(
        modifier = Modifier.fillMaxSize().padding(horizontal = 64.dp, vertical = 40.dp),
        verticalArrangement = Arrangement.spacedBy(18.dp),
    ) {
        if (content == null && error == null) {
            Text("Loading…", style = MaterialTheme.typography.titleLarge)
        } else if (error != null) {
            Text(error, style = MaterialTheme.typography.titleLarge)
        } else {
            val details = requireNotNull(content)
            Text(details.title, style = MaterialTheme.typography.displaySmall)
            Text(details.description.ifBlank { "No description available." }, style = MaterialTheme.typography.bodyLarge)
            if (details.unsupportedSource) {
                Text("This event source is not a supported HLS stream.", style = MaterialTheme.typography.titleMedium)
            }
            Button(onClick = onToggleSaved, modifier = Modifier.testTag("details-save")) {
                Text(if (isSaved) "Remove from My List" else "Add to My List")
            }
            if (details.playable) {
                Button(onClick = onPlay, modifier = Modifier.testTag("details-play")) {
                    Text("Play")
                }
            }
        }
        Button(onClick = onBack, modifier = Modifier.testTag("details-back")) {
            Text("Back")
        }
    }
}
