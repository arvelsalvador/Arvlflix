package com.arvlflix.mobile

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import java.io.File

class AppUpdateReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        if (intent?.action != Intent.ACTION_MY_PACKAGE_REPLACED) return

        // Mark this version as just updated so the post-update popup always appears once.
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putInt(KEY_JUST_UPDATED_VERSION_CODE, BuildConfig.VERSION_CODE)
            .apply()

        runCatching {
            File(context.cacheDir, "updates").deleteRecursively()
        }

        val launchIntent = Intent(context, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
        }
        runCatching {
            context.startActivity(launchIntent)
        }
    }

    companion object {
        const val PREFS_NAME = "arvlflix_update_prefs"
        const val KEY_JUST_UPDATED_VERSION_CODE = "just_updated_version_code"
    }
}
