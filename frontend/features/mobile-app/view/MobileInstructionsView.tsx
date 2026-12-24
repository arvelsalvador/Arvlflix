"use client";

import { useState } from "react";
import { useMobileLang } from "../model/mobileI18n";
import {
  BoltIcon,
  DownloadIcon,
  InfoIcon,
  ServerIcon,
  SubtitlesIcon,
} from "./MobileIcons";
import MobileShell from "./MobileShell";

type GuideTab = "streaming" | "download" | "tips";

interface ServerGuideCard {
  name: string;
  tag: string;
  image: string;
  enDesc: string;
  tlDesc: string;
}

const SERVER_GUIDES: ServerGuideCard[] = [
  {
    name: "BingeAPI",
    tag: "Default · Clean",
    image: "/tv/guides/bingeapi.png",
    enDesc:
      "Fast default server for movies and series. Tap the settings gear inside the player to pick quality or subtitles.",
    tlDesc:
      "Mabilis na pangunahing server para sa pelikula at serye. Pindutin ang gear icon sa player para sa linaw at subtitle.",
  },
  {
    name: "VidPro",
    tag: "Multi-server",
    image: "/tv/guides/vidpro.png",
    enDesc:
      "Includes multiple internal mirrors. Tap the server/cloud icon inside the player if playback buffers.",
    tlDesc:
      "May maraming panloob na mirror. Pindutin ang server/cloud icon sa loob ng player kung mabagal ang video.",
  },
  {
    name: "EmbedWave",
    tag: "Clean · Autoplay",
    image: "/tv/guides/embedwave.png",
    enDesc:
      "Lightweight player with clean playback and quick startup on mobile connections.",
    tlDesc:
      "Magaan na player na mabilis mag-load at malinis panoorin sa mobile data o Wi-Fi.",
  },
  {
    name: "VidLink",
    tag: "Subtitles",
    image: "/tv/guides/vidlink.png",
    enDesc:
      "Great subtitle support — use the CC icon inside the player or the subtitle chips below the video.",
    tlDesc:
      "Maganda ang suporta sa subtitle — gamitin ang CC icon sa player o ang subtitle buttons sa ibaba ng video.",
  },
  {
    name: "MegaPlay Sub / Dub",
    tag: "Anime",
    image: "/tv/guides/megaplay.png",
    enDesc:
      "Primary server for Anime with both Subbed and Dubbed options. Switch between Sub and Dub in the server bar.",
    tlDesc:
      "Pangunahing server para sa Anime na may Sub at Dub. Lumipat sa pagitan ng Sub at Dub sa server bar.",
  },
];

const PHONE_DOWNLOAD_STEPS = {
  en: [
    {
      title: "Install Flud from Play Store",
      body: "Search for 'Flud - Torrent Downloader' on Google Play Store, install it, and open it once to finish initial permissions.",
    },
    {
      title: "Open any Movie & tap Download",
      body: "On a movie watch page, tap the Download button next to Save to view available qualities (1080p, 720p, 4K).",
    },
    {
      title: "Tap Magnet or .torrent",
      body: "Tap Magnet to open directly inside Flud (fastest), or tap .torrent to download the file to your Downloads folder.",
    },
    {
      title: "Pick your Save folder & tap +",
      body: "Inside Flud, confirm your Storage path and tap the + icon in the top-right corner to begin downloading.",
    },
    {
      title: "Watch offline anytime",
      body: "Track progress in Flud. Once it reaches 100%, the video file is ready to play offline from your phone gallery or video player.",
    },
  ],
  tl: [
    {
      title: "I-install ang Flud sa Play Store",
      body: "Hanapin ang 'Flud - Torrent Downloader' sa Google Play Store, i-install, at buksan nang isang beses para sa setup.",
    },
    {
      title: "Buksan ang Pelikula at pindutin ang I-download",
      body: "Sa pahina ng pelikula, pindutin ang I-download sa tabi ng I-save para makita ang mga quality (1080p, 720p, 4K).",
    },
    {
      title: "Pindutin ang Magnet o .torrent",
      body: "Pindutin ang Magnet para diretsong magbukas sa Flud (pinakamabilis), o .torrent para ma-save ang file sa telepono.",
    },
    {
      title: "Piliin ang folder at pindutin ang +",
      body: "Sa loob ng Flud, piliin kung saan ise-save ang video at pindutin ang + sa kanang itaas para magsimula.",
    },
    {
      title: "Panoorin kahit offline",
      body: "Hintaying umabot sa 100%. Kapag tapos na, makikita na ang pelikula sa gallery o video player ng telepono mo.",
    },
  ],
} as const;

export default function MobileInstructionsView() {
  const { lang, t } = useMobileLang();
  const [activeTab, setActiveTab] = useState<GuideTab>("streaming");

  const tabs: { id: GuideTab; label: string }[] = [
    {
      id: "streaming",
      label: lang === "tl" ? "Panonood & Servers" : "Streaming & Servers",
    },
    {
      id: "download",
      label: lang === "tl" ? "Pag-download" : "Download",
    },
    {
      id: "tips",
      label: lang === "tl" ? "Mga Tip" : "App Tips",
    },
  ];

  const downloadSteps = PHONE_DOWNLOAD_STEPS[lang];

  return (
    <MobileShell activeBottomTab="instructions">
      <div>
        <h1 className="font-[family-name:var(--font-poppins)] text-[22px] font-extrabold tracking-[-0.02em] text-white">
          {t("instructionsTitle")}
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-[#93A4CE]">
          {t("instructionsSubtitle")}
        </p>
      </div>

      {/* Guide Section Tabs */}
      <div className="apk-no-scrollbar -mx-4 mt-3.5 flex items-center gap-2 overflow-x-auto px-4 pb-1">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-pressed={active}
              className={`min-h-[40px] shrink-0 rounded-[var(--apk-radius-sm)] border-[1.7px] px-4 text-[13px] font-bold transition-all cursor-pointer ${
                active
                  ? "border-transparent bg-[#3568FF] text-white"
                  : "border-[var(--apk-outline-neutral)] bg-[var(--apk-btn-fill)] text-[var(--apk-btn-text)] active:bg-[#1A264F]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Streaming & Servers */}
      {activeTab === "streaming" && (
        <div className="mt-4 space-y-3.5">
          {/* Quick Server Switching Overview */}
          <section className="apk-card rounded-[var(--apk-radius-lg)] p-4 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--apk-radius-sm)] bg-[#11225A] text-[#4B82FF]">
                <ServerIcon className="h-4.5 w-4.5" />
              </span>
              <h2 className="text-[15px] font-extrabold text-white">
                {lang === "tl"
                  ? "Mabilisang Gabay sa Server"
                  : "Quick Server Guide"}
              </h2>
            </div>

            <div className="space-y-2 text-xs leading-relaxed text-[#CBD8F6]">
              <p>
                <strong className="text-[#19CC88]">
                  {lang === "tl" ? "1. Pangunahing Server:" : "1. Main Servers:"}
                </strong>{" "}
                {lang === "tl"
                  ? "Gamitin muna ang BingeAPI, VidPro, EmbedWave, o VidLink (at MegaPlay Sub/Dub para sa Anime). Malinis at pinakamabilis ang mga ito."
                  : "Start with BingeAPI, VidPro, EmbedWave, or VidLink (and MegaPlay Sub/Dub for Anime). These are the cleanest and fastest sources."}
              </p>
              <p>
                <strong className="text-[#4B82FF]">
                  {lang === "tl"
                    ? "2. Alternatibong Server:"
                    : "2. Alternative Servers:"}
                </strong>{" "}
                {lang === "tl"
                  ? "Kung walang video sa Main Servers, buksan ang Alternative Servers sa ibaba ng player bilang backup."
                  : "If a title isn't found on Main Servers, expand Alternative Servers below the player as a backup."}
              </p>
              <p>
                <strong className="text-white">
                  {lang === "tl" ? "3. I-reload:" : "3. Reload Button:"}
                </strong>{" "}
                {lang === "tl"
                  ? "Kapag nag-freeze ang player, pindutin ang I-reload o lumipat sa katabing server."
                  : "If playback stalls, tap Reload or switch to the next server pill."}
              </p>
            </div>
          </section>

          {/* Visual Server Previews */}
          <div className="space-y-3">
            {SERVER_GUIDES.map((guide) => (
              <article
                key={guide.name}
                className="apk-card overflow-hidden rounded-[var(--apk-radius-lg)] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-[6px] border-[1.7px] border-transparent bg-[#3568FF] px-2.5 py-1 text-[11px] font-extrabold text-white shadow">
                    {guide.name}
                  </span>
                  <span className="rounded-[6px] border-[1.7px] border-[var(--apk-outline-neutral)] bg-[#070E2A]/90 px-2.5 py-1 text-[10.5px] font-bold text-[#D7E4FF]">
                    {guide.tag}
                  </span>
                </div>

                <div className="mt-3 overflow-hidden rounded-[var(--apk-radius-sm)] border-[1.7px] border-[var(--apk-outline-neutral)] bg-black">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={guide.image}
                    alt={`${guide.name} player controls guide`}
                    loading="lazy"
                    className="block h-auto w-full object-contain"
                  />
                </div>

                <p className="mt-3 text-xs leading-relaxed text-[#CBD8F6]">
                  {lang === "tl" ? guide.tlDesc : guide.enDesc}
                </p>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Tab 2: Download Movies on Phone */}
      {activeTab === "download" && (
        <div className="mt-4 space-y-3">
          <div className="apk-hero-card rounded-[var(--apk-radius-lg)] p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--apk-radius-sm)] bg-[#0B2E22] text-[#19CC88]">
                <DownloadIcon className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold text-white">
                  {lang === "tl"
                    ? "Mag-download sa Android (gamit ang Flud)"
                    : "Download on Android (using Flud)"}
                </h2>
                <p className="text-[11.5px] text-[#9EB0DC]">
                  {lang === "tl"
                    ? "5 madaling hakbang para makapanood offline"
                    : "5 simple steps to save movies for offline viewing"}
                </p>
              </div>
            </div>
          </div>

          <ol className="space-y-2.5">
            {downloadSteps.map((step, idx) => (
              <li
                key={step.title}
                className="apk-card flex items-start gap-3 rounded-[var(--apk-radius-lg)] p-4"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#3568FF] text-xs font-extrabold text-white">
                  {idx + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-extrabold text-white">
                    {step.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#BCCBEE]">
                    {step.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Tab 3: App Tips & Performance */}
      {activeTab === "tips" && (
        <div className="mt-4 space-y-3">
          <article className="apk-card flex items-start gap-3 rounded-[var(--apk-radius-lg)] p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--apk-radius-sm)] bg-[#0B2E22] text-[#19CC88]">
              <BoltIcon className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-white">
                {t("lowEndMode")}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#BCCBEE]">
                {lang === "tl"
                  ? "Pindutin ang kidlat (lightning icon) sa kanang itaas. Kapag berde ito, nakabawas ang animations at background refresh para mas swabe sa low-spec na telepono."
                  : "Tap the lightning button in the top-right bar. When it glows green, animations and background polling are reduced for smoother performance on budget phones."}
              </p>
            </div>
          </article>

          <article className="apk-card flex items-start gap-3 rounded-[var(--apk-radius-lg)] p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--apk-radius-sm)] bg-[#11225A] text-[#4B82FF]">
              <SubtitlesIcon className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-white">
                {t("subtitleLang")}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#BCCBEE]">
                {lang === "tl"
                  ? "Pumunta sa Higit pa (More) para itakda ang default mong wika ng subtitle (English, Tagalog, Korean, Japanese, at iba pa)."
                  : "Open the More tab to set your default subtitle language (English, Tagalog, Spanish, Korean, Japanese, or Off)."}
              </p>
            </div>
          </article>

          <article className="apk-card flex items-start gap-3 rounded-[var(--apk-radius-lg)] p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--apk-radius-sm)] bg-[#11225A] text-[#4B82FF]">
              <InfoIcon className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-white">
                {lang === "tl" ? "Swipe & Shortcut Tips" : "Navigation Shortcuts"}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#BCCBEE]">
                {lang === "tl"
                  ? "I-swipe pakaliwa o pakanan ang Featured card sa Home para magpalit ng tampok na pelikula, serye, o anime. Pindutin ang gitnang ArvlFlix logo sa ibaba para bumalik agad sa Home."
                  : "Swipe left or right on the Featured card to flip through picks, use the Movies / Series / Anime toggle right inside it, or tap the center ArvlFlix logo in the bottom bar anytime to jump back to Home."}
              </p>
            </div>
          </article>
        </div>
      )}
    </MobileShell>
  );
}
