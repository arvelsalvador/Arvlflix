package com.arvlflix.tv.data

import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull

data class ApiOrigins(val web: HttpUrl, val backend: HttpUrl) {
    companion object {
        fun parse(webBaseUrl: String, backendBaseUrl: String, release: Boolean): ApiOrigins {
            return ApiOrigins(
                parseOrigin(webBaseUrl, "WEB_BASE_URL", release),
                parseOrigin(backendBaseUrl, "BACKEND_BASE_URL", release),
            )
        }

        private fun parseOrigin(value: String, name: String, release: Boolean): HttpUrl {
            val url = value.trim().toHttpUrlOrNull()
                ?: throw IllegalArgumentException("$name is missing or is not a valid URL")
            require(url.scheme == "https") {
                "$name must use HTTPS${if (release) " for release builds" else " for app connections"}"
            }
            require(url.encodedPath == "/" && url.query == null && url.fragment == null) {
                "$name must be an origin without a path, query, or fragment"
            }
            require(url.username.isEmpty() && url.password.isEmpty()) {
                "$name must not contain credentials"
            }
            require(url.host !in setOf("localhost", "127.0.0.1", "::1")) {
                "$name must not point to localhost"
            }
            return url
        }
    }
}
