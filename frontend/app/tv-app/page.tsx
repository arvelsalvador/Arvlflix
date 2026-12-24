import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import logoMark from "@/public/icons/logo-mark.png";
import tvAppVersion from "@/public/downloads/tv-app-version.json";

const TV_APK_VERSION = tvAppVersion.versionName;
const TV_APK_FILENAME = `ArvlFlix-TV-v${TV_APK_VERSION}.apk`;
const TV_APK_HREF = `/downloads/${TV_APK_FILENAME}`;

export const metadata: Metadata = {
  title: "Download ArvlFlix for Android TV (.APK) | ArvlFlix",
  description:
    "Download the official ArvlFlix Android TV & Google TV app (.APK) for fullscreen movies, series, anime, and live sports with TV remote support and built-in popup blocking.",
};

export default function TvDownloadPage() {
  return (
    <div className="min-h-screen bg-transparent text-white flex flex-col">
      <main className="animate-arvl-page-in relative z-20 flex-1 mx-auto w-full max-w-2xl px-4 sm:px-6 py-10 sm:py-16 flex flex-col justify-center">
        <div className="mb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0A1330]/90 hover:border-transparent hover:bg-[#3568FF] px-3.5 py-1.5 text-xs font-semibold text-slate-200 hover:text-white transition"
          >
            <span aria-hidden="true">&larr;</span>
            <span>Back to ArvlFlix</span>
          </Link>
        </div>

        <div className="rounded-[var(--arvl-radius-lg)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0B1228]/90 p-6 sm:p-8 shadow-[0_24px_70px_rgba(0,0,0,0.7)] backdrop-blur-md">
          <div className="flex items-center gap-3.5">
            <div className="flex size-14 shrink-0 items-center justify-center rounded-[var(--arvl-radius-md)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#122047]">
              <Image
                src={logoMark}
                alt="ArvlFlix"
                width={36}
                height={36}
                priority
                className="size-9 object-contain"
              />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                Android TV · Google TV · Fire TV
              </span>
              <h1 className="mt-1 font-[family-name:var(--font-poppins)] text-2xl sm:text-3xl font-bold tracking-tight text-white">
                ArvlFlix TV App
              </h1>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            Watch movies, series, anime, and live sports in fullscreen on your
            TV with remote navigation and built-in popup &amp; ad blocking.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a
              href={TV_APK_HREF}
              download={TV_APK_FILENAME}
              className="inline-flex items-center justify-center gap-2 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-transparent bg-[#3568FF] hover:bg-[#4778FF] px-6 py-3 text-sm font-semibold text-white transition"
            >
              <svg
                className="size-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 3v12" />
                <path d="m7 10 5 5 5-5" />
                <path d="M5 21h14" />
              </svg>
              <span>Download ArvlFlix-TV.apk (3.4 MB)</span>
            </a>
            <span className="text-xs text-slate-400">
              v{TV_APK_VERSION} · Android 6.0+ · Android TV &amp; Google TV
            </span>
          </div>

          <div className="mt-7 border-t-[1.7px] border-[var(--arvl-outline-color)] pt-6">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#8AB4FF]">
              How to install on your TV
            </h2>
            <ol className="mt-3 space-y-2.5 text-xs sm:text-sm text-slate-300">
              <li className="flex items-start gap-2.5 rounded-[var(--arvl-radius-md)] border-[1.7px] border-[var(--arvl-outline-color)] bg-white/[0.03] p-3">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#3568FF] text-[11px] font-bold text-white">
                  1
                </span>
                <span>
                  Open the <strong className="text-white">Downloader</strong>{" "}
                  app (or any browser) on your Android TV / Google TV and go to{" "}
                  <strong className="text-[#93C5FD]">
                    arvlflix.vercel.app/tv-app
                  </strong>
                  .
                </span>
              </li>
              <li className="flex items-start gap-2.5 rounded-[var(--arvl-radius-md)] border-[1.7px] border-[var(--arvl-outline-color)] bg-white/[0.03] p-3">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#3568FF] text-[11px] font-bold text-white">
                  2
                </span>
                <span>
                  Click <strong className="text-white">Download ArvlFlix-TV.apk</strong>{" "}
                  above (or send the file from your phone using{" "}
                  <strong className="text-white">Send Files to TV</strong>).
                </span>
              </li>
              <li className="flex items-start gap-2.5 rounded-[var(--arvl-radius-md)] border-[1.7px] border-[var(--arvl-outline-color)] bg-white/[0.03] p-3">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#3568FF] text-[11px] font-bold text-white">
                  3
                </span>
                <span>
                  Open the downloaded APK, allow{" "}
                  <strong className="text-white">Install unknown apps</strong>{" "}
                  if prompted, then tap <strong className="text-white">Install</strong>.
                </span>
              </li>
            </ol>
          </div>
        </div>
      </main>
    </div>
  );
}
