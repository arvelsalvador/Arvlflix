package com.arvlflix.mobile

import android.annotation.SuppressLint
import android.app.DownloadManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.URLUtil
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL

class MainActivity : AppCompatActivity() {

    private lateinit var rootContainer: FrameLayout
    private lateinit var webViewContainer: FrameLayout
    private lateinit var webView: WebView
    private lateinit var fullscreenContainer: FrameLayout
    private lateinit var errorContainer: LinearLayout
    private lateinit var errorDetailText: TextView

    private var customView: View? = null
    private var customViewCallback: WebChromeClient.CustomViewCallback? = null
    private var previousOrientation: Int = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
    private var lastBackPressMs: Long = 0L
    @Volatile private var updateDownloading: Boolean = false
    @Volatile private var installerLaunched: Boolean = false
    @Volatile private var mandatoryUpdateOpen: Boolean = false
    private var pendingInstallApkFile: File? = null

    private val allowedHost: String by lazy {
        runCatching { Uri.parse(BuildConfig.APP_URL).host?.lowercase() }.getOrNull().orEmpty()
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        rootContainer = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#050B1F"))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        fullscreenContainer = FrameLayout(this).apply {
            setBackgroundColor(Color.BLACK)
            visibility = View.GONE
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        }

        errorContainer = buildErrorView()

        rootContainer.addView(fullscreenContainer)
        rootContainer.addView(errorContainer)
        setContentView(rootContainer)
        applyNormalSystemBars()

        try {
            webViewContainer = FrameLayout(this).apply {
                setBackgroundColor(Color.parseColor("#050B1F"))
                layoutParams = FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT,
                    FrameLayout.LayoutParams.MATCH_PARENT
                )
            }

            webView = WebView(this).apply {
                setBackgroundColor(Color.parseColor("#050B1F"))
                layoutParams = FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT,
                    FrameLayout.LayoutParams.MATCH_PARENT
                )
            }
            webViewContainer.addView(webView)
            rootContainer.addView(webViewContainer, 0)

            // Apply system bar, display cutout, and IME insets to the WebView's parent container
            // (WebView itself ignores View.setPadding when sizing its rendered viewport).
            ViewCompat.setOnApplyWindowInsetsListener(webViewContainer) { v, insets ->
                val bars = insets.getInsets(
                    WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
                )
                val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
                val bottomInset = maxOf(bars.bottom, ime.bottom)
                v.setPadding(bars.left, bars.top, bars.right, bottomInset)
                WindowInsetsCompat.CONSUMED
            }
            ViewCompat.requestApplyInsets(webViewContainer)

            configureWebView()
            setupBackNavigation()

            if (savedInstanceState != null) {
                webView.restoreState(savedInstanceState)
            } else {
                webView.loadUrl(BuildConfig.APP_URL)
            }
        } catch (t: Throwable) {
            showStartupError(t)
        }
    }

    private fun showStartupError(t: Throwable) {
        val stack = t.stackTrace.take(4).joinToString("\n") {
            "at ${it.className}.${it.methodName}:${it.lineNumber}"
        }
        errorDetailText.text =
            "Startup error (v${BuildConfig.VERSION_NAME}):\n${t.javaClass.simpleName}: ${t.message}\n\n$stack"
        errorContainer.visibility = View.VISIBLE
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        val settings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.mediaPlaybackRequiresUserGesture = false
        settings.allowFileAccess = false
        settings.loadWithOverviewMode = true
        settings.useWideViewPort = true
        settings.setSupportZoom(false)
        settings.builtInZoomControls = false
        settings.displayZoomControls = false
        settings.setSupportMultipleWindows(false) // Block pop-up windows
        settings.javaScriptCanOpenWindowsAutomatically = false
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
        settings.cacheMode = WebSettings.LOAD_DEFAULT

        // Clean Mobile Chrome User-Agent (strip "; wv" so embed players work properly)
        // with the ArvlFlixMobile token so the web app locks into phone-app mode.
        val chromeVersion = Regex("Chrome/([0-9.]+)")
            .find(settings.userAgentString)
            ?.groupValues
            ?.getOrNull(1)
            ?: "131.0.0.0"
        settings.userAgentString =
            "Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/$chromeVersion Mobile Safari/537.36 ArvlFlixMobile"

        runCatching {
            CookieManager.getInstance().setAcceptCookie(true)
            CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true)
        }

        webView.addJavascriptInterface(MobileAppBridge(), "ArvlFlixMobileApp")

        webView.setDownloadListener { url, userAgent, contentDisposition, mimeType, _ ->
            if (url.isNullOrBlank()) return@setDownloadListener
            val uri = runCatching { Uri.parse(url) }.getOrNull() ?: return@setDownloadListener
            val scheme = uri.scheme?.lowercase()
            if (scheme == "magnet") {
                openMagnetUri(uri)
                return@setDownloadListener
            }
            if (scheme != "http" && scheme != "https") return@setDownloadListener
            val host = uri.host?.lowercase().orEmpty()
            if (isBlockedAdHost(host)) return@setDownloadListener
            enqueueDownload(url, userAgent, contentDisposition, mimeType)
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val uri = request?.url ?: return false
                val scheme = uri.scheme?.lowercase() ?: return true
                if (scheme == "magnet") {
                    if (request.isForMainFrame) {
                        openMagnetUri(uri)
                    }
                    return true
                }
                if (scheme != "http" && scheme != "https") {
                    // Block intent://, market://, and external app redirect hijacks from embed ads
                    return true
                }
                val host = uri.host?.lowercase().orEmpty()
                if (isBlockedAdHost(host)) {
                    return true
                }
                if (request.isForMainFrame && isTorrentDownloadUrl(uri)) {
                    enqueueDownload(
                        url = uri.toString(),
                        userAgent = view?.settings?.userAgentString,
                        contentDisposition = null,
                        mimeType = "application/x-bittorrent"
                    )
                    return true
                }
                // Keep top-level navigation inside ArvlFlix (block ad redirects away from the site)
                if (request.isForMainFrame && allowedHost.isNotEmpty() && host != allowedHost && !host.endsWith(".$allowedHost")) {
                    return true
                }
                return false
            }

            override fun shouldInterceptRequest(
                view: WebView?,
                request: WebResourceRequest?
            ): WebResourceResponse? {
                val host = request?.url?.host?.lowercase().orEmpty()
                if (host.isNotEmpty() && isBlockedAdHost(host)) {
                    return WebResourceResponse("text/plain", "utf-8", ByteArrayInputStream(ByteArray(0)))
                }
                return super.shouldInterceptRequest(view, request)
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                errorContainer.visibility = View.GONE
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                super.onReceivedError(view, request, error)
                if (request?.isForMainFrame == true) {
                    errorDetailText.text =
                        "Could not connect to ArvlFlix (${error?.description ?: "network error"})."
                    errorContainer.visibility = View.VISIBLE
                }
            }

            override fun onRenderProcessGone(
                view: WebView?,
                detail: RenderProcessGoneDetail?
            ): Boolean {
                errorDetailText.text = "The player renderer restarted. Tap Retry to reload ArvlFlix."
                errorContainer.visibility = View.VISIBLE
                return true
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
                if (view == null) return
                if (customView != null) {
                    callback?.onCustomViewHidden()
                    return
                }
                customView = view
                customViewCallback = callback
                fullscreenContainer.addView(
                    view,
                    FrameLayout.LayoutParams(
                        FrameLayout.LayoutParams.MATCH_PARENT,
                        FrameLayout.LayoutParams.MATCH_PARENT
                    )
                )
                fullscreenContainer.visibility = View.VISIBLE
                webViewContainer.visibility = View.GONE
                if (requestedOrientation != ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE) {
                    previousOrientation = requestedOrientation
                }
                requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                applyImmersiveFullscreen()
            }

            override fun onHideCustomView() {
                val view = customView ?: return
                fullscreenContainer.removeView(view)
                fullscreenContainer.visibility = View.GONE
                webViewContainer.visibility = View.VISIBLE
                customView = null
                customViewCallback?.onCustomViewHidden()
                customViewCallback = null
                requestedOrientation = previousOrientation
                window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                applyNormalSystemBars()
                ViewCompat.requestApplyInsets(webViewContainer)
            }
        }
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (customView != null) {
                    webView.webChromeClient?.onHideCustomView()
                    return
                }
                if (!mandatoryUpdateOpen && webView.canGoBack()) {
                    webView.goBack()
                    return
                }
                val now = System.currentTimeMillis()
                if (now - lastBackPressMs < 2000L) {
                    finish()
                } else {
                    lastBackPressMs = now
                    Toast.makeText(
                        this@MainActivity,
                        "Press Back again to exit ArvlFlix",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
        })
    }

    private fun buildErrorView(): LinearLayout {
        val layout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(Color.parseColor("#050B1F"))
            setPadding(48, 48, 48, 48)
            visibility = View.GONE
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        }

        val title = TextView(this).apply {
            text = "Connection Issue"
            textSize = 20f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
        }

        errorDetailText = TextView(this).apply {
            text = "Unable to reach ArvlFlix. Check your internet connection."
            textSize = 14f
            setTextColor(Color.parseColor("#94A3B8"))
            gravity = Gravity.CENTER
            setPadding(0, 16, 0, 32)
        }

        val retryBtn = Button(this).apply {
            text = "Retry"
            isAllCaps = false
            setTextColor(Color.WHITE)
            setBackgroundColor(Color.parseColor("#2F6BFF"))
            setPadding(48, 20, 48, 20)
            setOnClickListener {
                errorContainer.visibility = View.GONE
                if (::webView.isInitialized) {
                    webView.loadUrl(BuildConfig.APP_URL)
                } else {
                    recreate()
                }
            }
        }

        layout.addView(title)
        layout.addView(errorDetailText)
        layout.addView(retryBtn)
        return layout
    }

    private fun applyNormalSystemBars() {
        runCatching {
            val decorView = window.decorView
            WindowCompat.setDecorFitsSystemWindows(window, false)
            WindowCompat.getInsetsController(window, decorView).apply {
                show(WindowInsetsCompat.Type.systemBars())
                isAppearanceLightStatusBars = false
                isAppearanceLightNavigationBars = false
            }
            if (::webViewContainer.isInitialized) {
                ViewCompat.requestApplyInsets(webViewContainer)
            }
        }
    }

    private fun applyImmersiveFullscreen() {
        runCatching {
            val decorView = window.decorView
            WindowCompat.setDecorFitsSystemWindows(window, false)
            WindowCompat.getInsetsController(window, decorView).apply {
                hide(WindowInsetsCompat.Type.systemBars())
                systemBarsBehavior =
                    WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus && customView != null) {
            applyImmersiveFullscreen()
        }
    }

    override fun onResume() {
        super.onResume()
        val pendingFile = pendingInstallApkFile
        if (pendingFile != null && pendingFile.exists()) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || packageManager.canRequestPackageInstalls()) {
                pendingInstallApkFile = null
                launchApkInstaller(pendingFile)
                return
            }
        }
        if (installerLaunched && !updateDownloading) {
            // User returned from the Android installer without completing the update.
            installerLaunched = false
            notifyUpdateState("idle", 0)
        }
    }

    private fun notifyUpdateState(state: String, progress: Int = 0, message: String = "") {
        val safeMsg = message
            .replace("\\", "\\\\")
            .replace("\"", "\\\"")
            .replace("\n", " ")
        val js = "window.dispatchEvent(new CustomEvent('arvlflix-update-state',{detail:{state:'$state',progress:$progress,message:\"$safeMsg\"}}));"
        runOnUiThread {
            if (::webView.isInitialized) {
                webView.evaluateJavascript(js, null)
            }
        }
    }

    private fun startInAppApkUpdate(rawUrl: String) {
        if (updateDownloading) return
        val resolvedUri = runCatching {
            if (rawUrl.startsWith("/")) {
                val base = Uri.parse(BuildConfig.APP_URL)
                Uri.parse("${base.scheme}://${base.authority}$rawUrl")
            } else {
                Uri.parse(rawUrl)
            }
        }.getOrNull()

        val scheme = resolvedUri?.scheme?.lowercase().orEmpty()
        val host = resolvedUri?.host?.lowercase().orEmpty()
        val isAllowed = (scheme == "https" || scheme == "http") &&
            (allowedHost.isEmpty() || host == allowedHost || host.endsWith(".$allowedHost"))

        if (resolvedUri == null || !isAllowed) {
            notifyUpdateState("error", 0, "Invalid update link")
            return
        }

        updateDownloading = true
        notifyUpdateState("downloading", 0)

        Thread {
            try {
                val updatesDir = File(cacheDir, "updates").apply { mkdirs() }
                val tmpFile = File(updatesDir, "ArvlFlix-Phone.apk.tmp")
                val targetFile = File(updatesDir, "ArvlFlix-Phone.apk")

                val conn = (URL(resolvedUri.toString()).openConnection() as HttpURLConnection).apply {
                    instanceFollowRedirects = true
                    connectTimeout = 15_000
                    readTimeout = 60_000
                    setRequestProperty("User-Agent", "ArvlFlixMobile/${BuildConfig.VERSION_NAME}")
                }
                try {
                    val code = conn.responseCode
                    if (code !in 200..299) {
                        throw IllegalStateException("Server returned HTTP $code")
                    }
                    val totalBytes = conn.contentLengthLong
                    var downloaded = 0L
                    var lastPct = -1

                    conn.inputStream.use { input ->
                        FileOutputStream(tmpFile).use { output ->
                            val buffer = ByteArray(16 * 1024)
                            while (true) {
                                val read = input.read(buffer)
                                if (read <= 0) break
                                output.write(buffer, 0, read)
                                downloaded += read
                                if (totalBytes > 0) {
                                    val pct = ((downloaded * 100L) / totalBytes).toInt().coerceIn(0, 100)
                                    if (pct != lastPct && (pct == 100 || pct - lastPct >= 4)) {
                                        lastPct = pct
                                        notifyUpdateState("downloading", pct)
                                    }
                                }
                            }
                        }
                    }
                } finally {
                    conn.disconnect()
                }

                if (!isValidApkFile(tmpFile)) {
                    tmpFile.delete()
                    throw IllegalStateException("Downloaded update package is invalid")
                }

                if (targetFile.exists()) targetFile.delete()
                if (!tmpFile.renameTo(targetFile)) {
                    tmpFile.copyTo(targetFile, overwrite = true)
                    tmpFile.delete()
                }

                notifyUpdateState("installing", 100)
                runOnUiThread {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !packageManager.canRequestPackageInstalls()) {
                        pendingInstallApkFile = targetFile
                        Toast.makeText(
                            this,
                            "Allow ArvlFlix to install updates, then press Back to finish.",
                            Toast.LENGTH_LONG
                        ).show()
                        runCatching {
                            startActivity(
                                Intent(
                                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                    Uri.parse("package:$packageName")
                                )
                            )
                        }
                        notifyUpdateState("permission", 100, "Allow install permission to finish updating.")
                    } else {
                        launchApkInstaller(targetFile)
                    }
                }
            } catch (e: Exception) {
                notifyUpdateState("error", 0, e.message ?: "Download failed")
            } finally {
                updateDownloading = false
            }
        }.start()
    }

    private fun isValidApkFile(file: File): Boolean {
        if (!file.exists() || file.length() < 4L) return false
        return runCatching {
            file.inputStream().use { input ->
                val b0 = input.read()
                val b1 = input.read()
                b0 == 0x50 && b1 == 0x4B // APK is a ZIP archive starting with "PK"
            }
        }.getOrDefault(false)
    }

    private fun launchApkInstaller(apkFile: File) {
        try {
            val contentUri = FileProvider.getUriForFile(
                this,
                "${BuildConfig.APPLICATION_ID}.fileprovider",
                apkFile
            )
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(contentUri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            installerLaunched = true
            startActivity(intent)
        } catch (e: Exception) {
            installerLaunched = false
            Toast.makeText(this, "Could not open installer: ${e.message}", Toast.LENGTH_LONG).show()
            notifyUpdateState("error", 0, "Could not launch installer")
        }
    }

    private fun openMagnetUri(uri: Uri) {
        val intent = Intent(Intent.ACTION_VIEW, uri).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try {
            startActivity(intent)
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(
                this,
                "No torrent app found. Install Flud or another torrent app to open magnet links.",
                Toast.LENGTH_LONG
            ).show()
        }
    }

    private fun enqueueDownload(
        url: String,
        userAgent: String?,
        contentDisposition: String?,
        mimeType: String?
    ) {
        val uri = runCatching { Uri.parse(url) }.getOrNull() ?: return
        val isTorrent = mimeType.equals("application/x-bittorrent", ignoreCase = true) ||
            isTorrentDownloadUrl(uri)
        var fileName = URLUtil.guessFileName(url, contentDisposition, mimeType)
        if (isTorrent && !fileName.endsWith(".torrent", ignoreCase = true)) {
            fileName = fileName.removeSuffix(".bin") + ".torrent"
        }

        try {
            val request = DownloadManager.Request(uri).apply {
                val resolvedMime = if (isTorrent) "application/x-bittorrent" else mimeType
                if (!resolvedMime.isNullOrBlank()) {
                    setMimeType(resolvedMime)
                }
                CookieManager.getInstance().getCookie(url)?.takeIf { it.isNotBlank() }?.let {
                    addRequestHeader("Cookie", it)
                }
                userAgent?.takeIf { it.isNotBlank() }?.let {
                    addRequestHeader("User-Agent", it)
                }
                setTitle(fileName)
                setDescription("Downloading from ArvlFlix")
                setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName)
            }
            val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
            dm.enqueue(request)
            Toast.makeText(this, "Downloading $fileName", Toast.LENGTH_SHORT).show()
        } catch (_: Exception) {
            // Fallback to external browser (e.g. Android <= 9 without storage permission)
            try {
                startActivity(Intent(Intent.ACTION_VIEW, uri).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                })
            } catch (_: ActivityNotFoundException) {
                Toast.makeText(this, "Could not start download.", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private inner class MobileAppBridge {
        @JavascriptInterface
        fun isMobileApk(): Boolean = true

        @JavascriptInterface
        fun getVersionCode(): Int = BuildConfig.VERSION_CODE

        @JavascriptInterface
        fun getVersionName(): String = BuildConfig.VERSION_NAME

        @JavascriptInterface
        fun downloadAndInstallUpdate(apkUrl: String) {
            startInAppApkUpdate(apkUrl)
        }

        @JavascriptInterface
        fun wasJustUpdated(): Boolean {
            val prefs = getSharedPreferences(AppUpdateReceiver.PREFS_NAME, Context.MODE_PRIVATE)
            return prefs.getInt(AppUpdateReceiver.KEY_JUST_UPDATED_VERSION_CODE, 0) == BuildConfig.VERSION_CODE
        }

        @JavascriptInterface
        fun clearJustUpdated() {
            getSharedPreferences(AppUpdateReceiver.PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .remove(AppUpdateReceiver.KEY_JUST_UPDATED_VERSION_CODE)
                .apply()
        }

        @JavascriptInterface
        fun setMandatoryUpdateOpen(open: Boolean) {
            mandatoryUpdateOpen = open
        }

        @JavascriptInterface
        fun setFullscreenLandscape(enabled: Boolean) {
            runOnUiThread {
                if (enabled) {
                    if (requestedOrientation != ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE) {
                        previousOrientation = requestedOrientation
                    }
                    requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                } else if (customView == null) {
                    requestedOrientation = previousOrientation
                }
            }
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        if (::webView.isInitialized) {
            webView.saveState(outState)
        }
    }

    override fun onDestroy() {
        if (::webView.isInitialized) {
            (webView.parent as? ViewGroup)?.removeView(webView)
            webView.stopLoading()
            webView.destroy()
        }
        super.onDestroy()
    }

    companion object {
        private val BLOCKED_AD_DOMAINS = setOf(
            "doubleclick.net",
            "googlesyndication.com",
            "googleadservices.com",
            "popads.net",
            "popcash.net",
            "exoclick.com",
            "exosrv.com",
            "propellerads.com",
            "monetag.com",
            "acscdn.com",
            "adsterra.com",
            "highperformanceformat.com",
            "effectivegatecpm.com",
            "clickadu.com",
            "hilltopads.net",
            "juicyads.com",
            "trafficjunky.net",
            "histats.com",
            "mc.yandex.ru",
            "adnxs.com",
            "taboola.com",
            "outbrain.com",
            "pushame.com",
            "onclickalgo.com",
            "realsrv.com",
            "tsyndicate.com",
            "syndication.realsrv.com"
        )

        private fun isBlockedAdHost(host: String): Boolean {
            return BLOCKED_AD_DOMAINS.any { blocked ->
                host == blocked || host.endsWith(".$blocked")
            }
        }

        private fun isTorrentDownloadUrl(uri: Uri): Boolean {
            val path = uri.path?.lowercase().orEmpty()
            return path.endsWith(".torrent") || path.contains("/torrent/download/")
        }
    }
}
