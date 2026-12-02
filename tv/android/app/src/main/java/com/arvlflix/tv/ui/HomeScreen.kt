package com.arvlflix.tv.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.OutlinedTextField
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.tv.material3.Button
import androidx.tv.material3.MaterialTheme
import androidx.tv.material3.Text

@Composable
fun HomeScreen(
    onOpen: (CatalogKind) -> Unit,
    onSearch: (String) -> Unit,
) {
    var query by remember { mutableStateOf("") }
    Column(
        modifier = Modifier.fillMaxSize().padding(horizontal = 64.dp, vertical = 42.dp),
        verticalArrangement = Arrangement.spacedBy(24.dp),
    ) {
        Text("ArvlFlix", style = MaterialTheme.typography.displaySmall)
        Text("Movies, series, anime and live sports", style = MaterialTheme.typography.titleLarge)
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            OutlinedTextField(
                value = query,
                onValueChange = { query = it },
                label = { Text("Search movies") },
                singleLine = true,
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                modifier = Modifier.widthIn(min = 300.dp).testTag("home-search"),
            )
            Button(onClick = { if (query.isNotBlank()) onSearch(query.trim()) }) {
                Text("Search")
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
            listOf(
                CatalogKind.MOVIES to "Movies",
                CatalogKind.SERIES to "Series",
                CatalogKind.ANIME to "Anime",
                CatalogKind.SPORTS to "Sports",
                CatalogKind.SAVED to "My List",
                CatalogKind.CONTINUE to "Continue Watching",
            ).forEach { (kind, label) ->
                Button(
                    onClick = { onOpen(kind) },
                    modifier = Modifier.testTag("home-${kind.route}"),
                ) {
                    Text(label)
                }
            }
        }
        Text("Use the directional pad to browse", style = MaterialTheme.typography.bodyLarge)
    }
}
