package com.arvlflix.tv.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.tv.material3.Button
import androidx.tv.material3.MaterialTheme
import androidx.tv.material3.Text

data class CatalogItem(val id: String, val title: String, val subtitle: String = "")

sealed interface CatalogLoadState {
    data object Loading : CatalogLoadState
    data object Empty : CatalogLoadState
    data class Error(val message: String) : CatalogLoadState
    data class Content(val items: List<CatalogItem>) : CatalogLoadState
}

@Composable
fun CatalogScreen(
    title: String,
    state: CatalogLoadState,
    onRetry: () -> Unit,
    onSelect: (CatalogItem) -> Unit = {},
    onBack: () -> Unit = {},
) {
    Column(
        modifier = Modifier.fillMaxSize().padding(horizontal = 64.dp, vertical = 40.dp),
        verticalArrangement = Arrangement.spacedBy(18.dp),
    ) {
        Text(title, style = MaterialTheme.typography.displaySmall)
        when (state) {
            CatalogLoadState.Loading -> Text("Loading…", style = MaterialTheme.typography.titleLarge)
            CatalogLoadState.Empty -> Text("No titles found", style = MaterialTheme.typography.titleLarge)
            is CatalogLoadState.Error -> {
                Text(state.message, style = MaterialTheme.typography.titleLarge)
                Button(onClick = onRetry, modifier = Modifier.testTag("catalog-retry")) {
                    Text("Retry")
                }
            }
            is CatalogLoadState.Content -> LazyColumn(
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                items(state.items, key = { it.id }) { item ->
                    Button(
                        onClick = { onSelect(item) },
                        modifier = Modifier.fillMaxWidth().testTag("catalog-item-${item.id}"),
                    ) {
                        Column(modifier = Modifier.fillMaxWidth().padding(8.dp)) {
                            Text(item.title, style = MaterialTheme.typography.titleLarge)
                            if (item.subtitle.isNotBlank()) {
                                Text(item.subtitle, style = MaterialTheme.typography.bodyMedium)
                            }
                        }
                    }
                }
            }
        }
        Button(onClick = onBack, modifier = Modifier.testTag("catalog-back")) {
            Text("Back")
        }
    }
}
