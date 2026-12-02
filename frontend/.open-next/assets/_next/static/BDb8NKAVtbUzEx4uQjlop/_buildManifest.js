self.__BUILD_MANIFEST = {
  "__rewrites": {
    "afterFiles": [
      {
        "source": "/api/stream"
      },
      {
        "source": "/api/prefetch"
      },
      {
        "source": "/api/video/:path*"
      },
      {
        "source": "/api/health"
      },
      {
        "source": "/api/status/:path*"
      },
      {
        "source": "/api/torrent-subtitles/:path*"
      },
      {
        "source": "/api/proxy/:path*"
      },
      {
        "source": "/api/sports/:path*"
      }
    ],
    "beforeFiles": [],
    "fallback": []
  },
  "sortedPages": [
    "/_app",
    "/_error"
  ]
};self.__BUILD_MANIFEST_CB && self.__BUILD_MANIFEST_CB()