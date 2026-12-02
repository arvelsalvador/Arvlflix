package com.arvlflix.tv

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.tv.material3.MaterialTheme
import androidx.tv.material3.Text
import com.arvlflix.tv.data.ApiOrigins
import com.arvlflix.tv.data.ArvlFlixApi
import com.arvlflix.tv.data.LocalLibraryStore
import com.arvlflix.tv.ui.ArvlFlixApp

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val origins = runCatching {
            ApiOrigins.parse(
                BuildConfig.WEB_BASE_URL,
                BuildConfig.BACKEND_BASE_URL,
                release = !BuildConfig.DEBUG,
            )
        }
        setContent {
            MaterialTheme {
                if (origins.isSuccess) {
                    ArvlFlixApp(
                        api = ArvlFlixApi(origins.getOrThrow().web, origins.getOrThrow().backend),
                        library = LocalLibraryStore(applicationContext),
                    )
                } else {
                    ConnectionErrorScreen(origins.exceptionOrNull()?.message ?: "API origins are not configured.")
                }
            }
        }
    }
}

@androidx.compose.runtime.Composable
private fun ConnectionErrorScreen(message: String) {
    Column(
        modifier = Modifier.fillMaxSize().padding(64.dp),
        verticalArrangement = Arrangement.Center,
    ) {
        Text("ArvlFlix cannot connect", style = MaterialTheme.typography.displaySmall)
        Text(message, style = MaterialTheme.typography.titleLarge)
        Text("Configure WEB_BASE_URL and BACKEND_BASE_URL, then rebuild the app.", style = MaterialTheme.typography.bodyLarge)
    }
}
