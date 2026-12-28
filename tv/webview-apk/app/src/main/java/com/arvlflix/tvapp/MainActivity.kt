package com.arvlflix.tvapp

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Message
import android.os.SystemClock
import android.provider.Settings
import android.view.Gravity
import android.view.InputDevice
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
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
    private lateinit var webView: WebView
    private lateinit var fullscreenContainer: FrameLayout
    private lateinit var errorContainer: LinearLayout
    private lateinit var errorDetailText: TextView
    private lateinit var cursorOverlay: CursorOverlayView

    private var customView: View? = null
    private var customViewCallback: WebChromeClient.CustomViewCallback? = null
    private val popupSinkWebViews = mutableSetOf<WebView>()
    private var lastBackPressMs: Long = 0L
    @Volatile private var updateDownloading: Boolean = false
    @Volatile private var installerLaunched: Boolean = false
    @Volatile private var mandatoryUpdateOpen: Boolean = false
    private var pendingInstallApkFile: File? = null

    private var cursorMode: Boolean = false
    private var playerModeFromJs: Boolean = false
    private var cursorX: Float = 0f
    private var cursorY: Float = 0f
    private var lastPlayerBackMs: Long = 0L

    // In the player the cursor fades after idle; the next key only reveals it.
    private var cursorHidden: Boolean = false
    private val hideCursorRunnable = Runnable {
        if (cursorMode && playerModeFromJs) {
            cursorHidden = true
            cursorOverlay.visibility = View.INVISIBLE
        }
    }

    private val allowedHost: String by lazy {
        runCatching { Uri.parse(BuildConfig.APP_URL).host?.lowercase() }.getOrNull().orEmpty()
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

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
        cursorOverlay = CursorOverlayView(this).apply {
            visibility = View.GONE
            isFocusable = false
            isClickable = false
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        }

        rootContainer.addView(fullscreenContainer)
        rootContainer.addView(cursorOverlay)
        rootContainer.addView(errorContainer)
        setContentView(rootContainer)
        applyFullscreen()

        try {
            webView = WebView(this).apply {
                setBackgroundColor(Color.parseColor("#050B1F"))
                layoutParams = FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT,
                    FrameLayout.LayoutParams.MATCH_PARENT
                )
                isFocusable = true
                isFocusableInTouchMode = true
            }
            rootContainer.addView(webView, 0)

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
        val stack = t.stackTrace.take(4).joinToString("\n") { "at ${it.className}.${it.methodName}:${it.lineNumber}" }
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
        // Allow JS window.open() to succeed via a detached sink WebView in onCreateWindow
        // so live stream embeds don't falsely trigger "sandbox detected" errors when
        // probing popups, while still preventing any popup UI or navigation.
        settings.setSupportMultipleWindows(true)
        settings.javaScriptCanOpenWindowsAutomatically = true
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
        settings.cacheMode = WebSettings.LOAD_DEFAULT
        // Use a clean Android SmartTV Chrome User-Agent (no "; wv" or "Mobile" markers):
        // - Keeps embed servers like BingeAPI serving desktop-class players (not blocked WebView pages)
        // - Includes "Android" and "SmartTV" so live stream embeds (e.g. streamer.st/PPV) skip their
        //   desktop-only PDF-plugin sandbox test (Android WebView has no built-in PDF viewer, which
        //   otherwise triggers "Remove sandbox attributes on the iframe tag")
        // - Keeps the ArvlFlixTV token for TV app context detection.
        val chromeVersion = Regex("Chrome/([0-9.]+)")
            .find(settings.userAgentString)
            ?.groupValues
            ?.getOrNull(1)
            ?: "131.0.0.0"
        val androidRelease = Build.VERSION.RELEASE?.takeIf { it.isNotBlank() } ?: "13"
        settings.userAgentString =
            "Mozilla/5.0 (Linux; Android $androidRelease; SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/$chromeVersion Safari/537.36 ArvlFlixTV"

        runCatching {
            CookieManager.getInstance().setAcceptCookie(true)
            CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true)
        }

        webView.addJavascriptInterface(TvAppBridge(), "ArvlFlixTvApp")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val uri = request?.url ?: return false
                val scheme = uri.scheme?.lowercase() ?: return true
                if (scheme != "http" && scheme != "https") {
                    // Block intent://, market://, and external app redirect hijacks from embed ads
                    return true
                }
                val host = uri.host?.lowercase().orEmpty()
                if (isBlockedAdHost(host)) {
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
            override fun onCreateWindow(
                view: WebView?,
                isDialog: Boolean,
                isUserGesture: Boolean,
                resultMsg: Message?
            ): Boolean {
                val context = view?.context ?: return false
                val transport = resultMsg?.obj as? WebView.WebViewTransport ?: return false

                while (popupSinkWebViews.size >= 3) {
                    destroyPopupSink(popupSinkWebViews.firstOrNull())
                }

                val sinkWebView = WebView(context).apply {
                    settings.javaScriptEnabled = false
                    webViewClient = object : WebViewClient() {
                        override fun shouldOverrideUrlLoading(
                            v: WebView?,
                            request: WebResourceRequest?
                        ): Boolean = true

                        override fun shouldInterceptRequest(
                            v: WebView?,
                            request: WebResourceRequest?
                        ): WebResourceResponse {
                            return WebResourceResponse(
                                "text/plain",
                                "utf-8",
                                ByteArrayInputStream(ByteArray(0))
                            )
                        }
                    }
                    webChromeClient = object : WebChromeClient() {
                        override fun onCloseWindow(window: WebView?) {
                            destroyPopupSink(window)
                        }
                    }
                }
                popupSinkWebViews.add(sinkWebView)
                transport.webView = sinkWebView
                resultMsg.sendToTarget()
                sinkWebView.postDelayed({ destroyPopupSink(sinkWebView) }, 1500L)
                return true
            }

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
                webView.visibility = View.GONE
                applyFullscreen()
            }

            override fun onHideCustomView() {
                val view = customView ?: return
                fullscreenContainer.removeView(view)
                fullscreenContainer.visibility = View.GONE
                webView.visibility = View.VISIBLE
                customView = null
                customViewCallback?.onCustomViewHidden()
                customViewCallback = null
                applyFullscreen()
            }
        }
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (playerModeFromJs) {
                    // Embed fullscreen first, then double-Back leaves the player.
                    if (customView != null) {
                        webView.webChromeClient?.onHideCustomView()
                        return
                    }
                    val now = System.currentTimeMillis()
                    if (now - lastPlayerBackMs < 2000L) {
                        lastPlayerBackMs = 0L
                        webView.evaluateJavascript(
                            "window.__arvlTvExitPlayer && window.__arvlTvExitPlayer()",
                            null
                        )
                    } else {
                        lastPlayerBackMs = now
                        Toast.makeText(
                            this@MainActivity,
                            "Press Back again to exit player",
                            Toast.LENGTH_SHORT
                        ).show()
                    }
                    return
                }
                if (cursorMode) {
                    setCursorMode(false)
                    return
                }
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
            textSize = 22f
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
            isFocusable = true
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

    private fun applyFullscreen() {
        runCatching {
            val decorView = window.peekDecorView() ?: return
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
        if (hasFocus) applyFullscreen()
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
            // User returned from the Android TV installer without completing the update.
            installerLaunched = false
            notifyUpdateState("idle", 0)
        }
    }

    private fun notifyUpdateState(state: String, progress: Int = 0, message: String = "") {
        val safeMsg = message
            .replace("\\", "\\\\")
            .replace("\"", "\\\"")
            .replace("\n", " ")
        val js = "window.dispatchEvent(new CustomEvent('arvlflix-tv-update-state',{detail:{state:'$state',progress:$progress,message:\"$safeMsg\"}}));"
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
                val tmpFile = File(updatesDir, "ArvlFlix-TV.apk.tmp")
                val targetFile = File(updatesDir, "ArvlFlix-TV.apk")

                val conn = (URL(resolvedUri.toString()).openConnection() as HttpURLConnection).apply {
                    instanceFollowRedirects = true
                    connectTimeout = 15_000
                    readTimeout = 60_000
                    setRequestProperty("User-Agent", "ArvlFlixTV/${BuildConfig.VERSION_NAME}")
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

    private fun activeTargetView(): View? {
        return when {
            customView != null -> customView
            ::webView.isInitialized -> webView
            else -> null
        }
    }

    private fun setCursorMode(enabled: Boolean) {
        if (cursorMode == enabled) return
        cursorMode = enabled
        cursorOverlay.removeCallbacks(hideCursorRunnable)
        cursorHidden = false
        if (enabled) {
            val w = rootContainer.width.takeIf { it > 0 } ?: resources.displayMetrics.widthPixels
            val h = rootContainer.height.takeIf { it > 0 } ?: resources.displayMetrics.heightPixels
            cursorX = w * 0.5f
            cursorY = h * 0.5f
            cursorOverlay.visibility = View.VISIBLE
            cursorOverlay.bringToFront()
            errorContainer.bringToFront()
            cursorOverlay.showBanner(if (playerModeFromJs) 3000L else 0L)
            dispatchCursorHover()
            scheduleCursorHide()
        } else {
            cursorOverlay.visibility = View.GONE
        }
    }

    /** Player only: fade the cursor after 4s without input. */
    private fun scheduleCursorHide() {
        cursorOverlay.removeCallbacks(hideCursorRunnable)
        if (cursorMode && playerModeFromJs) {
            cursorOverlay.postDelayed(hideCursorRunnable, 4000L)
        }
    }

    /** Returns true if the cursor was hidden (the key press only reveals it). */
    private fun revealCursorIfHidden(): Boolean {
        scheduleCursorHide()
        if (!cursorHidden) return false
        cursorHidden = false
        cursorOverlay.visibility = View.VISIBLE
        cursorOverlay.invalidate()
        dispatchCursorHover()
        return true
    }

    private fun dispatchCursorHover() {
        val target = activeTargetView() ?: return
        val now = SystemClock.uptimeMillis()
        val ev = MotionEvent.obtain(now, now, MotionEvent.ACTION_HOVER_MOVE, cursorX, cursorY, 0)
        ev.source = InputDevice.SOURCE_MOUSE
        target.dispatchGenericMotionEvent(ev)
        ev.recycle()
    }

    private fun obtainTouchEvent(downTime: Long, eventTime: Long, action: Int, x: Float, y: Float): MotionEvent {
        val props = arrayOf(MotionEvent.PointerProperties().apply {
            id = 0
            toolType = MotionEvent.TOOL_TYPE_FINGER
        })
        val coords = arrayOf(MotionEvent.PointerCoords().apply {
            this.x = x
            this.y = y
            pressure = if (action == MotionEvent.ACTION_UP) 0f else 1f
            size = 1f
        })
        return MotionEvent.obtain(
            downTime, eventTime, action, 1, props, coords,
            0, 0, 1f, 1f, 0, 0, InputDevice.SOURCE_TOUCHSCREEN, 0
        )
    }

    private fun dispatchCursorClick() {
        val target = activeTargetView() ?: return
        val x = cursorX
        val y = cursorY
        val downTime = SystemClock.uptimeMillis()
        val down = obtainTouchEvent(downTime, downTime, MotionEvent.ACTION_DOWN, x, y)
        target.dispatchTouchEvent(down)
        down.recycle()

        // Separate press and release in real time so Chromium's touch-to-click pipeline fires inside iframes.
        target.postDelayed({
            if (!target.isAttachedToWindow) return@postDelayed
            val up = obtainTouchEvent(downTime, SystemClock.uptimeMillis(), MotionEvent.ACTION_UP, x, y)
            target.dispatchTouchEvent(up)
            up.recycle()
        }, 50L)

        cursorOverlay.triggerClickRipple()
    }

    private fun isCursorToggleKey(keyCode: Int): Boolean {
        return keyCode == KeyEvent.KEYCODE_MENU ||
            keyCode == KeyEvent.KEYCODE_INFO ||
            keyCode == KeyEvent.KEYCODE_CAPTIONS ||
            keyCode == KeyEvent.KEYCODE_SETTINGS ||
            keyCode == KeyEvent.KEYCODE_GUIDE ||
            keyCode == KeyEvent.KEYCODE_PROG_BLUE
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        val keyCode = event.keyCode
        val action = event.action

        // The player is always in cursor mode.
        if (playerModeFromJs && !cursorMode) setCursorMode(true)

        if (cursorMode) {
            when (keyCode) {
                KeyEvent.KEYCODE_DPAD_UP,
                KeyEvent.KEYCODE_DPAD_DOWN,
                KeyEvent.KEYCODE_DPAD_LEFT,
                KeyEvent.KEYCODE_DPAD_RIGHT -> {
                    if (action == KeyEvent.ACTION_DOWN) {
                        if (revealCursorIfHidden()) return true
                        val density = resources.displayMetrics.density
                        val stepDp = when {
                            event.repeatCount >= 5 -> 48f
                            event.repeatCount >= 1 -> 28f
                            else -> 14f
                        }
                        val stepPx = stepDp * density
                        when (keyCode) {
                            KeyEvent.KEYCODE_DPAD_UP -> cursorY -= stepPx
                            KeyEvent.KEYCODE_DPAD_DOWN -> cursorY += stepPx
                            KeyEvent.KEYCODE_DPAD_LEFT -> cursorX -= stepPx
                            KeyEvent.KEYCODE_DPAD_RIGHT -> cursorX += stepPx
                        }
                        val maxW = (rootContainer.width.takeIf { it > 0 } ?: resources.displayMetrics.widthPixels).toFloat()
                        val maxH = (rootContainer.height.takeIf { it > 0 } ?: resources.displayMetrics.heightPixels).toFloat()
                        cursorX = cursorX.coerceIn(4f, (maxW - 4f).coerceAtLeast(4f))
                        cursorY = cursorY.coerceIn(4f, (maxH - 4f).coerceAtLeast(4f))
                        cursorOverlay.invalidate()
                        dispatchCursorHover()
                    }
                    return true
                }

                KeyEvent.KEYCODE_DPAD_CENTER,
                KeyEvent.KEYCODE_ENTER,
                KeyEvent.KEYCODE_NUMPAD_ENTER -> {
                    if (action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
                        if (!revealCursorIfHidden()) dispatchCursorClick()
                    }
                    return true
                }

                else -> {
                    if (isCursorToggleKey(keyCode)) {
                        // Outside the player the toggle key exits cursor mode.
                        if (action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
                            if (playerModeFromJs) revealCursorIfHidden() else setCursorMode(false)
                        }
                        return true
                    }
                }
            }
            return super.dispatchKeyEvent(event)
        }

        if (isCursorToggleKey(keyCode)) {
            if (action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
                setCursorMode(true)
            }
            return true
        }

        return super.dispatchKeyEvent(event)
    }

    private inner class TvAppBridge {
        @JavascriptInterface
        fun isTvApk(): Boolean = true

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

        /** hudOpen is ignored: the player has no HUD in the APK anymore. */
        @JavascriptInterface
        fun setPlayerContext(inPlayer: Boolean, @Suppress("UNUSED_PARAMETER") hudOpen: Boolean) {
            runOnUiThread {
                if (inPlayer == playerModeFromJs) return@runOnUiThread
                playerModeFromJs = inPlayer
                lastPlayerBackMs = 0L
                // Restart cursor mode so player banner/fade settings apply.
                this@MainActivity.setCursorMode(false)
                if (inPlayer) this@MainActivity.setCursorMode(true)
            }
        }

        @JavascriptInterface
        fun setCursorMode(enabled: Boolean) {
            runOnUiThread {
                this@MainActivity.setCursorMode(enabled || playerModeFromJs)
            }
        }

        @JavascriptInterface
        fun toggleCursorMode() {
            runOnUiThread {
                this@MainActivity.setCursorMode(!cursorMode || playerModeFromJs)
            }
        }
    }

    private inner class CursorOverlayView(context: Context) : View(context) {
        private val density = resources.displayMetrics.density
        private val arrowPath = Path()
        private var clickRippleUntilMs = 0L
        // 0 = banner always shown (cursor mode outside the player).
        private var bannerUntilMs = 0L

        fun showBanner(durationMs: Long) {
            bannerUntilMs = if (durationMs > 0L) SystemClock.uptimeMillis() + durationMs else 0L
            invalidate()
            if (durationMs > 0L) postDelayed({ invalidate() }, durationMs + 50L)
        }

        private val glowPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(120, 47, 107, 255)
            style = Paint.Style.STROKE
            strokeWidth = 3f * density
        }
        private val ripplePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(200, 91, 155, 255)
            style = Paint.Style.STROKE
            strokeWidth = 2.5f * density
        }
        private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            style = Paint.Style.FILL
        }
        private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#050B1F")
            style = Paint.Style.STROKE
            strokeWidth = 2.2f * density
            strokeJoin = Paint.Join.ROUND
        }
        private val bannerBgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(215, 7, 16, 41)
            style = Paint.Style.FILL
        }
        private val bannerBorderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#2F6BFF")
            style = Paint.Style.STROKE
            strokeWidth = 1.5f * density
        }
        private val bannerTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textSize = 13f * density
            textAlign = Paint.Align.CENTER
            isFakeBoldText = true
        }
        private val bannerRect = RectF()

        fun triggerClickRipple() {
            clickRippleUntilMs = SystemClock.uptimeMillis() + 240L
            invalidate()
            postDelayed({ invalidate() }, 250L)
        }

        override fun onDraw(canvas: Canvas) {
            super.onDraw(canvas)
            val showBanner = bannerUntilMs == 0L || SystemClock.uptimeMillis() < bannerUntilMs
            if (showBanner) drawBanner(canvas)

            if (SystemClock.uptimeMillis() < clickRippleUntilMs) {
                canvas.drawCircle(cursorX, cursorY, 18f * density, ripplePaint)
            }
            canvas.drawCircle(cursorX + 4f * density, cursorY + 4f * density, 11f * density, glowPaint)

            val s = 1.15f * density
            arrowPath.reset()
            arrowPath.moveTo(cursorX, cursorY)
            arrowPath.lineTo(cursorX, cursorY + 20f * s)
            arrowPath.lineTo(cursorX + 5.5f * s, cursorY + 15.5f * s)
            arrowPath.lineTo(cursorX + 9.5f * s, cursorY + 23f * s)
            arrowPath.lineTo(cursorX + 12.5f * s, cursorY + 21.5f * s)
            arrowPath.lineTo(cursorX + 8.5f * s, cursorY + 14f * s)
            arrowPath.lineTo(cursorX + 15f * s, cursorY + 14f * s)
            arrowPath.close()

            canvas.drawPath(arrowPath, fillPaint)
            canvas.drawPath(arrowPath, strokePaint)
        }

        private fun drawBanner(canvas: Canvas) {
            val label = if (playerModeFromJs) {
                "D-pad: Move cursor · OK: Click · Back twice: Exit player"
            } else {
                "Cursor Mode · D-pad: Move · OK: Click · Back: Exit"
            }
            val textWidth = bannerTextPaint.measureText(label)
            val padX = 16f * density
            val bannerH = 30f * density
            val top = 16f * density
            val cx = width * 0.5f
            bannerRect.set(
                cx - textWidth * 0.5f - padX,
                top,
                cx + textWidth * 0.5f + padX,
                top + bannerH
            )
            canvas.drawRoundRect(bannerRect, bannerH * 0.5f, bannerH * 0.5f, bannerBgPaint)
            canvas.drawRoundRect(bannerRect, bannerH * 0.5f, bannerH * 0.5f, bannerBorderPaint)
            val textY = top + bannerH * 0.5f - (bannerTextPaint.descent() + bannerTextPaint.ascent()) * 0.5f
            canvas.drawText(label, cx, textY, bannerTextPaint)
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        if (::webView.isInitialized) {
            webView.saveState(outState)
        }
    }

    private fun destroyPopupSink(sink: WebView?) {
        if (sink == null) return
        if (!popupSinkWebViews.remove(sink)) return
        runCatching {
            sink.stopLoading()
            sink.destroy()
        }
    }

    override fun onDestroy() {
        popupSinkWebViews.toList().forEach { destroyPopupSink(it) }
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
    }
}
