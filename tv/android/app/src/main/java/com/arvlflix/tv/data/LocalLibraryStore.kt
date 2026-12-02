package com.arvlflix.tv.data

import android.content.Context
import com.arvlflix.tv.player.PlaybackProgressStore

data class ViewingProgress(val positionMs: Long, val durationMs: Long)

class LocalLibraryStore(
    context: Context,
    preferencesName: String = "arvlflix-tv-library",
) : PlaybackProgressStore {
    private val preferences = context.applicationContext.getSharedPreferences(preferencesName, Context.MODE_PRIVATE)

    fun save(id: String, title: String = id) {
        preferences.edit().putStringSet(SAVED_KEY, savedIds() + id).apply()
        rememberTitle(id, title)
    }

    fun remove(id: String) {
        preferences.edit()
            .putStringSet(SAVED_KEY, savedIds() - id)
            .remove(titleKey(id))
            .apply()
    }

    fun isSaved(id: String): Boolean = id in savedIds()

    fun rememberTitle(id: String, title: String) {
        if (id.isNotBlank() && title.isNotBlank()) {
            preferences.edit().putString(titleKey(id), title).apply()
        }
    }

    fun savedTitle(id: String): String =
        preferences.getString(titleKey(id), null) ?: id.substringAfter(':', id)

    fun savedIds(): Set<String> =
        preferences.getStringSet(SAVED_KEY, emptySet())?.toSet() ?: emptySet()

    override fun saveProgress(id: String, positionMs: Long, durationMs: Long) {
        if (id.isBlank() || positionMs < 0 || durationMs <= 0) return
        preferences.edit().putString(progressKey(id), "$positionMs|$durationMs").apply()
    }

    override fun getProgress(id: String): ViewingProgress? {
        val raw = preferences.getString(progressKey(id), null) ?: return null
        val values = raw.split('|')
        if (values.size != 2) return null
        val position = values[0].toLongOrNull() ?: return null
        val duration = values[1].toLongOrNull() ?: return null
        return ViewingProgress(position, duration)
    }

    fun continueWatching(): List<Pair<String, ViewingProgress>> =
        preferences.all.keys
            .filter { it.startsWith("progress:") }
            .mapNotNull { key -> getProgress(key.removePrefix("progress:"))?.let { key.removePrefix("progress:") to it } }
            .sortedByDescending { it.second.positionMs }

    private fun progressKey(id: String) = "progress:$id"
    private fun titleKey(id: String) = "title:$id"

    private companion object {
        const val SAVED_KEY = "saved_ids"
    }
}
