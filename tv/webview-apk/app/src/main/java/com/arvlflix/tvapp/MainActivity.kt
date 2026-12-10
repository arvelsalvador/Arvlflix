package com.arvlflix.tvapp

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.net.Uri
import android.os.Bundle
import android.os.SystemClock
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
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import java.io.ByteArrayInputStream

class MainActivity : AppCompatActivity() {

    private lateinit var rootContainer: FrameLayout
    private lateinit var webView: WebView
    private lateinit var fullscreenContainer: FrameLayout
    private lateinit var errorContainer: LinearLayout
    private lateinit var errorDetailText: TextView
    private lateinit var cursorOverlay: CursorOverlayView

    private var customView: View? = null
    private var customViewCallback: WebChromeClient.CustomViewCallback? = null
    private var lastBackPressMs: Long = 0L

    private var cursorMode: Boolean = false
    private var playerModeFromJs: Boolean = false
    private var playerHudOpenFromJs: Boolean = false
    private var cursorX: Float = 0f
    private var cursorY: Float = 0f

    // Per-server cursor spots: embed host -> "fx,fy" screen fractions of
    // where the user last clicked (usually that player's Settings gear),
    // so cursor mode reopens aimed at the right place.
    private val cursorSpots by lazy {
        getSharedPreferences("arvlflix_cursor_spots", Context.MODE_PRIVATE)
    }
    private var currentPlayerHost: String = ""
    private var cursorDownTimeMs: Long = 0L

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
        settings.setSupportMultipleWindows(false) // Block pop-up windows
        settings.javaScriptCanOpenWindowsAutomatically = false
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
        settings.cacheMode = WebSettings.LOAD_DEFAULT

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
                if (cursorMode) {
                    setCursorMode(false)
                    return
                }
                if (customView != null) {
                    webView.webChromeClient?.onHideCustomView()
                    return
                }
                if (webView.canGoBack()) {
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

    private fun currentUrlLooksLikePlayer(): Boolean {
        if (!::webView.isInitialized) return false
        val url = webView.url?.lowercase().orEmpty()
        return url.contains("/tv/play/") ||
            url.contains("/movie/") ||
            url.contains("/series/") ||
            url.contains("/anime/")
    }

    private fun isInPlayerContext(): Boolean {
        return playerModeFromJs || customView != null || currentUrlLooksLikePlayer()
    }

    private fun activeTargetView(): View? {
        return when {
            customView != null -> customView
            ::webView.isInitialized -> webView
            else -> null
        }
    }

    private fun rememberedCursorFraction(): Pair<Float, Float>? {
        val host = currentPlayerHost.takeIf { it.isNotEmpty() } ?: return null
        val raw = cursorSpots.getString("spot_$host", null) ?: return null
        val parts = raw.split(",")
        if (parts.size != 2) return null
        val fx = parts[0].toFloatOrNull() ?: return null
        val fy = parts[1].toFloatOrNull() ?: return null
        return fx.coerceIn(0f, 1f) to fy.coerceIn(0f, 1f)
    }

    private fun saveCursorSpot(showToast: Boolean = false) {
        val host = currentPlayerHost.takeIf { it.isNotEmpty() } ?: return
        val w = rootContainer.width.takeIf { it > 0 } ?: return
        val h = rootContainer.height.takeIf { it > 0 } ?: return
        cursorSpots.edit()
            .putString("spot_$host", "${cursorX / w},${cursorY / h}")
            .apply()
        if (showToast) {
            Toast.makeText(this, "Spot saved for this server", Toast.LENGTH_SHORT).show()
        }
    }

    private fun setCursorMode(enabled: Boolean, startAtPlayerBar: Boolean = false) {
        if (cursorMode == enabled) return
        cursorMode = enabled
        if (enabled) {
            val w = rootContainer.width.takeIf { it > 0 } ?: resources.displayMetrics.widthPixels
            val h = rootContainer.height.takeIf { it > 0 } ?: resources.displayMetrics.heightPixels
            val spot = rememberedCursorFraction()
            cursorX = when {
                spot != null -> spot.first * w
                startAtPlayerBar -> w * 0.78f
                else -> w * 0.5f
            }
            cursorY = when {
                spot != null -> spot.second * h
                startAtPlayerBar -> h * 0.90f
                else -> h * 0.5f
            }
            cursorOverlay.visibility = View.VISIBLE
            cursorOverlay.bringToFront()
            errorContainer.bringToFront()
            cursorOverlay.invalidate()
            dispatchCursorHover()
        } else {
            cursorOverlay.visibility = View.GONE
            runCatching {
                if (::webView.isInitialized) {
                    webView.evaluateJavascript(
                        "window.__arvlTvCursorClosed && window.__arvlTvCursorClosed()",
                        null
                    )
                }
            }
        }
    }

    private fun dispatchCursorHover() {
        val target = activeTargetView() ?: return
        val now = SystemClock.uptimeMillis()
        val ev = MotionEvent.obtain(now, now, MotionEvent.ACTION_HOVER_MOVE, cursorX, cursorY, 0)
        ev.source = InputDevice.SOURCE_MOUSE
        target.dispatchGenericMotionEvent(ev)
        ev.recycle()
    }

    private fun dispatchCursorClick() {
        val target = activeTargetView() ?: return
        // Remember where the user clicked: next cursor session for this
        // server host starts here (usually the gear/settings icon).
        saveCursorSpot()
        // Hover first so hover-only player toolbars appear, then a real
        // mouse down/up (embed fullscreen views keep touch dispatch).
        dispatchCursorHover()
        val downTime = SystemClock.uptimeMillis()
        val down = MotionEvent.obtain(downTime, downTime, MotionEvent.ACTION_DOWN, cursorX, cursorY, 0)
        val up = MotionEvent.obtain(downTime, downTime + 45L, MotionEvent.ACTION_UP, cursorX, cursorY, 0)
        if (customView != null) {
            down.source = InputDevice.SOURCE_TOUCHSCREEN
            up.source = InputDevice.SOURCE_TOUCHSCREEN
            target.dispatchTouchEvent(down)
            target.dispatchTouchEvent(up)
        } else {
            down.source = InputDevice.SOURCE_MOUSE
            up.source = InputDevice.SOURCE_MOUSE
            target.dispatchGenericMotionEvent(down)
            target.dispatchGenericMotionEvent(up)
        }
        down.recycle()
        up.recycle()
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

        if (cursorMode) {
            when (keyCode) {
                KeyEvent.KEYCODE_DPAD_UP,
                KeyEvent.KEYCODE_DPAD_DOWN,
                KeyEvent.KEYCODE_DPAD_LEFT,
                KeyEvent.KEYCODE_DPAD_RIGHT -> {
                    if (action == KeyEvent.ACTION_DOWN) {
                        val density = resources.displayMetrics.density
                        val stepDp = when {
                            event.repeatCount >= 5 -> 38f
                            event.repeatCount >= 1 -> 20f
                            else -> 9f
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
                    // Click on release so a long press can save this spot
                    // as the server's settings position instead of clicking.
                    if (action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
                        cursorDownTimeMs = SystemClock.uptimeMillis()
                    } else if (action == KeyEvent.ACTION_UP) {
                        if (cursorDownTimeMs > 0L &&
                            SystemClock.uptimeMillis() - cursorDownTimeMs >= 600L
                        ) {
                            saveCursorSpot(showToast = true)
                        } else {
                            dispatchCursorClick()
                        }
                        cursorDownTimeMs = 0L
                    }
                    return true
                }

                else -> {
                    if (isCursorToggleKey(keyCode)) {
                        if (action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
                            setCursorMode(false)
                        }
                        return true
                    }
                }
            }
            return super.dispatchKeyEvent(event)
        }

        if (isCursorToggleKey(keyCode)) {
            if (action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
                setCursorMode(true, startAtPlayerBar = isInPlayerContext())
            }
            return true
        }

        if ((playerModeFromJs && !playerHudOpenFromJs) || customView != null) {
            if (keyCode == KeyEvent.KEYCODE_DPAD_DOWN) {
                if (action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
                    setCursorMode(true, startAtPlayerBar = true)
                }
                return true
            }
            if (keyCode == KeyEvent.KEYCODE_DPAD_UP) {
                if (action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
                    if (customView != null) {
                        // Leave the embed's own fullscreen first, otherwise
                        // the HUD would open in the hidden WebView behind it.
                        webView.webChromeClient?.onHideCustomView()
                    }
                    if (playerModeFromJs && ::webView.isInitialized) {
                        webView.evaluateJavascript("window.__arvlTvOpenHud && window.__arvlTvOpenHud()", null)
                    }
                }
                return true
            }
        }

        // Dedicated media keys: route to the page only while our HUD owns
        // focus; while the embed iframe is focused it handles them itself.
        val mediaAction = when (keyCode) {
            KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE,
            KeyEvent.KEYCODE_MEDIA_PLAY,
            KeyEvent.KEYCODE_MEDIA_PAUSE -> "playpause"
            KeyEvent.KEYCODE_MEDIA_FAST_FORWARD -> "ff"
            KeyEvent.KEYCODE_MEDIA_REWIND -> "rew"
            else -> null
        }
        if (mediaAction != null && playerModeFromJs && playerHudOpenFromJs &&
            action == KeyEvent.ACTION_DOWN && event.repeatCount == 0 &&
            ::webView.isInitialized
        ) {
            webView.evaluateJavascript(
                "window.__arvlTvMediaKey && window.__arvlTvMediaKey('$mediaAction')",
                null
            )
            return true
        }

        return super.dispatchKeyEvent(event)
    }

    private inner class TvAppBridge {
        @JavascriptInterface
        fun isTvApk(): Boolean = true

        @JavascriptInterface
        fun setPlayerContext(inPlayer: Boolean, hudOpen: Boolean) {
            runOnUiThread {
                playerModeFromJs = inPlayer
                playerHudOpenFromJs = hudOpen
                if (!inPlayer && cursorMode) {
                    setCursorMode(false)
                }
            }
        }

        @JavascriptInterface
        fun setPlayerServerHost(host: String) {
            runOnUiThread {
                currentPlayerHost = host.trim().lowercase()
            }
        }

        @JavascriptInterface
        fun setCursorMode(enabled: Boolean) {
            runOnUiThread {
                this@MainActivity.setCursorMode(enabled, startAtPlayerBar = isInPlayerContext())
            }
        }

        @JavascriptInterface
        fun toggleCursorMode() {
            runOnUiThread {
                this@MainActivity.setCursorMode(!cursorMode, startAtPlayerBar = isInPlayerContext())
            }
        }
    }

    private inner class CursorOverlayView(context: Context) : View(context) {
        private val density = resources.displayMetrics.density
        private val arrowPath = Path()
        private var clickRippleUntilMs = 0L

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
            val label = "Cursor Mode · D-pad: Move · OK: Click · Hold OK: Save Spot · Back: Exit"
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
    }
}
