"use client";

export type DownloadDevice = "phone" | "pc";
export type DownloadLang = "en" | "tl";

export const PC_DOWNLOAD_STEP_COUNT = 6;
export const PHONE_DOWNLOAD_STEP_COUNT = 5;

interface WatchTutorialDownloadTabProps {
  lang: DownloadLang;
  device: DownloadDevice;
  onSelectDevice: (device: DownloadDevice, enterSteps?: boolean) => void;
  subStep: number;
  onSelectSubStep: (step: number) => void;
}

const DOWNLOAD_COPY: Record<
  DownloadLang,
  {
    chooseTitle: string;
    chooseSubtitle: string;
    phoneCardTitle: string;
    phoneCardSub: string;
    pcCardTitle: string;
    pcCardSub: string;
    changeDevice: string;
    iamLabel: string;
    phoneUser: string;
    pcUser: string;
    stepOf: (current: number, total: number) => string;
    tipLabel: string;
    pcSteps: readonly {
      title: string;
      body: string;
      tip?: string;
    }[];
    phoneSteps: readonly {
      title: string;
      body: string;
      tip?: string;
    }[];
  }
> = {
  en: {
    chooseTitle: "Which device are you using?",
    chooseSubtitle: "Tap your device and we will show the steps that fit it.",
    phoneCardTitle: "Phone",
    phoneCardSub: "Uses the Flud app · 5 steps",
    pcCardTitle: "Laptop / PC",
    pcCardSub: "Uses qBittorrent · 6 steps",
    changeDevice: "Change device",
    iamLabel: "I'm a",
    phoneUser: "Phone user",
    pcUser: "PC user",
    stepOf: (c, total) => `Step ${c} of ${total}`,
    tipLabel: "Tip:",
    pcSteps: [
      {
        title: "Search for qBittorrent",
        body: "On your PC, open your browser and search qbittorrent download. Open the official result from qbittorrent.org.",
      },
      {
        title: "Download and install",
        body: "Under Windows 10+, click Download qBittorrent. Run the installer and finish the setup.",
      },
      {
        title: "Choose your resolution",
        body: "Go back to ArvlFlix and scroll down to Download Torrent (or open the Download modal). Pick .torrent to save the file to your PC, or click Magnet to open directly in qBittorrent.",
        tip: "Using Magnet? It skips the .torrent file and opens straight in qBittorrent (jump to Step 5).",
      },
      {
        title: "Open it with qBittorrent",
        body: "Find the downloaded .torrent file, right-click it, choose Open with, then qBittorrent.",
        tip: "You can also open qBittorrent and click the + button to add the file.",
      },
      {
        title: "Choose where to save",
        body: "A window opens. Save at shows where the movie will go. Keep it or change it, then click OK.",
      },
      {
        title: "Wait for it to finish",
        body: "qBittorrent shows the progress. When it reaches 100%, the movie is in your Downloads folder.",
        tip: "Click + any time to add another .torrent file.",
      },
    ],
    phoneSteps: [
      {
        title: "Install Flud",
        body: "Open the Play Store, search Flud - Torrent Downloader and tap Install. Open it once to finish the setup.",
        tip: "The button says Install first. It changes to Open once the app is installed.",
      },
      {
        title: "Choose your resolution",
        body: "Go back to ArvlFlix and scroll down to Download Torrent (or open the Download modal). Tap .torrent to save the file, or tap Magnet to open Flud directly.",
        tip: "Using Magnet? Flud opens automatically—you can skip straight to Step 4.",
      },
      {
        title: "Open the file with Flud",
        body: "When you see File downloaded, tap Open, then choose Flud.",
      },
      {
        title: "Set the save location",
        body: "Flud opens Add torrent. Tap the pencil next to Storage path and choose where to save. Then tap + at the top right.",
        tip: "Storage path says Not set until you choose a folder.",
      },
      {
        title: "Wait for it to finish",
        body: "Flud shows Torrent added successfully and the download starts. When it is done, the movie goes to your gallery.",
        tip: "Find finished downloads under the FINISHED tab.",
      },
    ],
  },
  tl: {
    chooseTitle: "Anong device ang gamit mo?",
    chooseSubtitle: "Piliin ang device mo para makita ang tamang gabay.",
    phoneCardTitle: "Phone",
    phoneCardSub: "Gamit ang Flud app · 5 hakbang",
    pcCardTitle: "Laptop / PC",
    pcCardSub: "Gamit ang qBittorrent · 6 hakbang",
    changeDevice: "Palit ng device",
    iamLabel: "Ako ay",
    phoneUser: "Phone user",
    pcUser: "PC user",
    stepOf: (c, total) => `Hakbang ${c} ng ${total}`,
    tipLabel: "Tip:",
    pcSteps: [
      {
        title: "Hanapin ang qBittorrent",
        body: "Sa iyong PC, buksan ang browser at i-search ang qbittorrent download. Buksan ang opisyal na link mula sa qbittorrent.org.",
      },
      {
        title: "I-download at i-install",
        body: "Sa ilalim ng Windows 10+, i-click ang Download qBittorrent. Patakbuhin ang installer at tapusin ang setup.",
      },
      {
        title: "Piliin ang resolution",
        body: "Bumalik sa ArvlFlix at mag-scroll pababa sa Download Torrent (o buksan ang Download modal). Piliin ang .torrent para i-save ang file, o i-click ang Magnet para direktang magbukas sa qBittorrent.",
        tip: "Kung Magnet ang pinili mo, diretso na itong magbubukas sa qBittorrent (tumuloy na sa Hakbang 5).",
      },
      {
        title: "Buksan gamit ang qBittorrent",
        body: "Hanapin ang na-download na .torrent file, i-right-click ito, piliin ang Open with, tapos qBittorrent.",
        tip: "Pwede mo ring buksan ang qBittorrent at pindutin ang + button para idagdag ang file.",
      },
      {
        title: "Piliin kung saan ise-save",
        body: "May magbubukas na window. Makikita sa Save at kung saan mapupunta ang movie. Panatilihin o palitan ito, tapos i-click ang OK.",
      },
      {
        title: "Hintaying matapos",
        body: "Makikita sa qBittorrent ang progress. Kapag umabot na sa 100%, nasa Downloads folder mo na ang movie.",
        tip: "I-click ang + anumang oras para magdagdag pa ng ibang .torrent file.",
      },
    ],
    phoneSteps: [
      {
        title: "I-install ang Flud",
        body: "Buksan ang Play Store, i-search ang Flud - Torrent Downloader at pindutin ang Install. Buksan ito nang isang beses para matapos ang setup.",
        tip: "Install muna ang nakalagay sa button. Magiging Open ito kapag na-install na ang app.",
      },
      {
        title: "Piliin ang resolution",
        body: "Bumalik sa ArvlFlix at mag-scroll pababa sa Download Torrent (o buksan ang Download modal). Pindutin ang .torrent para i-save ang file, o Magnet para direktang magbukas sa Flud.",
        tip: "Kung Magnet ang pinili mo, kusang magbubukas ang Flud—pwede ka nang dumiretso sa Hakbang 4.",
      },
      {
        title: "Buksan gamit ang Flud",
        body: "Kapag nakita mo ang File downloaded, pindutin ang Open, tapos piliin ang Flud.",
      },
      {
        title: "Piliin ang save folder",
        body: "Magbubukas ang Add torrent sa Flud. Pindutin ang lapis sa tabi ng Storage path at piliin kung saan ise-save. Tapos pindutin ang + sa kanang itaas.",
        tip: "Not set ang nakalagay sa Storage path hanggang pumili ka ng folder.",
      },
      {
        title: "Hintaying matapos",
        body: "Lalabas sa Flud ang Torrent added successfully at magsisimula ang download. Kapag tapos na, mapupunta ang movie sa iyong gallery.",
        tip: "Makikita ang mga tapos nang download sa FINISHED tab.",
      },
    ],
  },
};

function PcStepVisual({ step }: { step: number }) {
  if (step === 0) {
    // Step 1: Google Search for qBittorrent
    return (
      <div className="rounded-xl border border-white/[0.08] bg-[#1b1c1f] p-3.5 text-left text-[11px] text-slate-300 space-y-3">
        <div className="flex items-center gap-2.5">
          <span className="font-bold text-sm tracking-tight text-white">
            Google
          </span>
          <div className="flex-1 rounded-full bg-[#2a2b2f] border border-white/10 px-3 py-1.5 text-[11px] text-slate-200">
            qbittorrent download
          </div>
        </div>
        <div className="flex items-center gap-3 border-b border-white/[0.08] pb-1.5 text-[9.5px] text-slate-400 overflow-hidden">
          <span className="text-white font-semibold border-b-2 border-[#4F8BFF] pb-1 -mb-1.5">
            All
          </span>
          <span>Shopping</span>
          <span>Images</span>
          <span>Videos</span>
          <span>News</span>
        </div>
        <div className="space-y-1 pt-0.5">
          <div className="flex items-center gap-2">
            <span className="flex size-5 items-center justify-center rounded-full bg-[#2F6BFF]/30 text-[9px] font-bold text-[#8AB4FF]">
              qb
            </span>
            <div className="leading-tight">
              <p className="text-[10.5px] font-semibold text-slate-200">
                qBittorrent
              </p>
              <p className="text-[9px] text-slate-400">
                https://www.qbittorrent.org › download
              </p>
            </div>
          </div>
          <div className="pt-1">
            <span className="relative inline-flex items-center rounded-lg border-2 border-[#4F8BFF] bg-[#131f42] px-2.5 py-0.5 text-sm font-semibold text-[#a58cff] shadow-[0_0_16px_rgba(79,139,255,0.5)]">
              <span className="absolute -left-2.5 -top-2.5 flex size-4 items-center justify-center rounded-full bg-white text-[9.5px] font-bold text-[#0B1228]">
                1
              </span>
              Download
            </span>
          </div>
          <p className="text-[9.5px] leading-relaxed text-slate-400 pt-0.5">
            You can also download it from here. Download qBittorrent v5.3.1.
            Official Windows, macOS &amp; Linux installers...
          </p>
        </div>
      </div>
    );
  }

  if (step === 1) {
    // Step 2: qBittorrent Download page (Windows 10+)
    return (
      <div className="rounded-xl border border-white/[0.08] bg-[#1b1c1f] p-3.5 text-left text-[11px] space-y-2.5">
        <p className="text-xs font-bold text-slate-200 border-b border-white/[0.08] pb-1.5">
          Windows 10+
        </p>
        <div className="flex items-start gap-3.5 pt-1">
          {/* 4-pane Windows icon */}
          <div className="grid grid-cols-2 gap-0.5 shrink-0 size-10 pt-1">
            <span className="rounded-tl-sm bg-[#F25022]" />
            <span className="rounded-tr-sm bg-[#7FBA00]" />
            <span className="rounded-bl-sm bg-[#00A4EF]" />
            <span className="rounded-br-sm bg-[#FFB900]" />
          </div>
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="relative inline-flex items-center rounded-lg border-2 border-[#4F8BFF] bg-[#132046] px-2.5 py-1 text-[11px] font-semibold text-[#7DB2FF] underline shadow-[0_0_16px_rgba(79,139,255,0.5)]">
                <span className="absolute -left-2.5 -top-2.5 flex size-4 items-center justify-center rounded-full bg-white text-[9.5px] font-bold text-[#0B1228] no-underline">
                  1
                </span>
                Download qBittorrent v5.3.1
              </span>
              <span className="text-[10px] text-slate-400">
                (multiple installer choice)
              </span>
            </div>
            <p className="text-[9.5px] text-slate-400">
              ▸ (Additional download options)
            </p>
            <p className="text-[9.5px] text-slate-400">
              ▸ Checksums and library versions
            </p>
            <p className="text-[10px] text-[#6CA3FF] underline">
              Download latest development builds{" "}
              <span className="text-slate-400 no-underline">
                (sign in to GitHub required)
              </span>
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (step === 2) {
    // Step 3: ArvlFlix Download Torrent resolution picker
    return (
      <div className="rounded-xl border border-white/[0.08] bg-[#0B1124] p-3.5 text-left space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <svg
              className="size-3.5 text-emerald-400"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 3v12" />
              <path d="m7 10 5 5 5-5" />
              <path d="M5 21h14" />
            </svg>
            <span className="text-[11px] font-bold tracking-wider text-white uppercase">
              DOWNLOAD TORRENT
            </span>
          </div>
          <span className="text-[11px] font-semibold text-[#7BA8FF]">
            All (10)
          </span>
        </div>

        <div className="relative rounded-xl border-2 border-[#4F8BFF] bg-[#0E1630]/80 p-2 shadow-[0_0_20px_rgba(79,139,255,0.4)]">
          <span className="absolute -left-2.5 -top-2.5 flex size-5 items-center justify-center rounded-full bg-white text-[10px] font-bold text-[#0B1228]">
            1
          </span>
          <div className="grid grid-cols-2 gap-2">
            {[
              { q: "2160p", badge: ".TORRENT", sub: "BLURAY · 7.82 GB" },
              { q: "1080p", badge: ".TORRENT", sub: "BLURAY · 3.18 GB" },
              { q: "1080p", badge: ".TORRENT", sub: "BLURAY · 1.74 GB" },
              { q: "1080p", badge: "MAGNET", sub: "TPB · 4.16 GB" },
            ].map((item, i) => (
              <div
                key={i}
                className="rounded-lg border border-white/[0.08] bg-white/[0.04] p-2.5"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-white">{item.q}</span>
                  <span className="text-[9px] font-bold text-emerald-400">
                    {item.badge}
                  </span>
                </div>
                <p className="mt-1 text-[9.5px] text-slate-400">{item.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (step === 3) {
    // Step 4: Right-click .torrent -> Open with -> qBittorrent
    return (
      <div className="rounded-xl border border-white/[0.08] bg-[#16171a] p-3 text-left text-[10px] space-y-2">
        <p className="text-[9.5px] text-slate-400">Today</p>
        {/* File row (1) */}
        <div className="relative flex items-center justify-between gap-2 rounded-lg border-2 border-[#4F8BFF] bg-[#1b2747] px-2.5 py-1.5 text-white shadow-[0_0_16px_rgba(79,139,255,0.45)]">
          <span className="absolute -left-2 -top-2 flex size-4 items-center justify-center rounded-full bg-white text-[9.5px] font-bold text-[#0B1228]">
            1
          </span>
          <span className="truncate font-medium">
            The Odyssey (2026) [1080p].torrent
          </span>
          <span className="shrink-0 text-[9px] text-slate-300">21.3 KB</span>
        </div>

        {/* Context menu (2) + Open with submenu (3) */}
        <div className="grid grid-cols-12 gap-1.5 pt-0.5 pl-4">
          <div className="col-span-6 rounded-lg border border-white/10 bg-[#23252a] p-1.5 space-y-1 shadow-xl">
            <div className="relative flex items-center justify-between rounded border-2 border-[#4F8BFF] bg-[#1c2c52] px-2 py-1 text-white font-semibold shadow-[0_0_12px_rgba(79,139,255,0.45)]">
              <span className="absolute -left-2.5 -top-2 flex size-4 items-center justify-center rounded-full bg-white text-[9.5px] font-bold text-[#0B1228]">
                2
              </span>
              <span>Open with</span>
              <span className="text-slate-300">›</span>
            </div>
            <div className="px-2 py-0.5 text-slate-400">Share with</div>
            <div className="px-2 py-0.5 text-slate-400">Copy as path</div>
            <div className="px-2 py-0.5 text-slate-400">Properties</div>
          </div>

          <div className="col-span-6 rounded-lg border border-white/10 bg-[#23252a] p-1.5 space-y-1 self-start shadow-xl">
            <div className="relative flex items-center gap-1.5 rounded border-2 border-[#4F8BFF] bg-[#1c2c52] px-2 py-1 text-white font-semibold shadow-[0_0_12px_rgba(79,139,255,0.45)]">
              <span className="absolute -left-2.5 -top-2 flex size-4 items-center justify-center rounded-full bg-white text-[9.5px] font-bold text-[#0B1228]">
                3
              </span>
              <span className="inline-flex size-3.5 shrink-0 items-center justify-center rounded-full bg-[#2F6BFF] text-[7px] font-bold">
                qb
              </span>
              <span className="truncate">qBittorrent</span>
            </div>
            <div className="px-2 py-0.5 text-slate-400 truncate">
              Choose another app
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (step === 4) {
    // Step 5: qBittorrent Save at dialog -> OK
    return (
      <div className="rounded-xl border border-white/[0.08] bg-[#1b1c1f] p-3.5 text-left text-[10.5px] text-slate-300 space-y-3">
        <div className="flex items-center gap-2">
          <span className="text-slate-400">Torrent Management Mode:</span>
          <span className="rounded border border-white/15 bg-[#2a2b2f] px-2 py-0.5 text-slate-200">
            Manual ▾
          </span>
        </div>

        <div className="space-y-1">
          <p className="text-[10px] font-semibold text-slate-200">Save at</p>
          <div className="relative flex items-center justify-between gap-2 rounded-lg border-2 border-[#4F8BFF] bg-[#141d35] px-2.5 py-1.5 font-mono text-[10.5px] text-white shadow-[0_0_16px_rgba(79,139,255,0.45)]">
            <span className="absolute -left-2.5 -top-2.5 flex size-4 items-center justify-center rounded-full bg-white font-sans text-[9.5px] font-bold text-[#0B1228]">
              1
            </span>
            <span className="truncate">C:\Users\YourName\Downloads</span>
            <span className="text-slate-400">▾</span>
          </div>
          <label className="flex items-center gap-1.5 pt-1 text-[9.5px] text-slate-400">
            <span className="inline-block size-3 rounded-xs border border-white/25 bg-white/5" />
            <span>Remember last used save path</span>
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-white/[0.08] pt-2.5">
          <span className="relative inline-flex items-center justify-center rounded-lg border-2 border-[#4F8BFF] bg-[#2a2f3d] px-5 py-1 text-xs font-semibold text-white shadow-[0_0_16px_rgba(79,139,255,0.5)]">
            <span className="absolute -left-2.5 -top-2.5 flex size-4 items-center justify-center rounded-full bg-white text-[9.5px] font-bold text-[#0B1228]">
              2
            </span>
            OK
          </span>
          <span className="rounded-lg border border-white/15 bg-[#26272b] px-4 py-1 text-xs text-slate-300">
            Cancel
          </span>
        </div>
      </div>
    );
  }

  // Step 6: qBittorrent Progress window
  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#1b1c1f] overflow-hidden text-left text-[10px] text-slate-300">
      {/* Window title & toolbar */}
      <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#222429] px-3 py-1.5">
        <div className="flex items-center gap-2">
          <span className="relative inline-flex size-5 items-center justify-center rounded border-2 border-[#4F8BFF] bg-[#162752] text-xs font-bold text-[#7DB2FF] shadow-[0_0_12px_rgba(79,139,255,0.55)]">
            <span className="absolute -left-2 -top-2 flex size-3.5 items-center justify-center rounded-full bg-white text-[8.5px] font-bold text-[#0B1228]">
              2
            </span>
            +
          </span>
          <span className="text-[10px] font-semibold text-slate-200">
            qBittorrent
          </span>
        </div>
        <span className="text-[9px] text-slate-400">Downloading</span>
      </div>

      {/* Table header & row */}
      <div className="p-2.5 space-y-2">
        <div className="grid grid-cols-12 gap-1 border-b border-white/[0.08] pb-1 text-[8.5px] font-semibold uppercase text-slate-500">
          <span className="col-span-4">Name</span>
          <span className="col-span-4">Progress</span>
          <span className="col-span-2">Status</span>
          <span className="col-span-2 text-right">Speed</span>
        </div>

        <div className="grid grid-cols-12 items-center gap-1 rounded bg-[#252830] px-1.5 py-2">
          <span className="col-span-4 truncate font-medium text-emerald-300">
            The Odyssey...
          </span>
          <div className="col-span-4 relative">
            <span className="absolute -left-2 -top-2.5 z-10 flex size-4 items-center justify-center rounded-full bg-white text-[9px] font-bold text-[#0B1228]">
              1
            </span>
            <div className="h-3.5 w-full overflow-hidden rounded-full border border-emerald-400/70 bg-black/50 shadow-[0_0_12px_rgba(52,211,153,0.4)]">
              <div className="flex h-full w-3/4 items-center justify-center bg-emerald-500/80 text-[8px] font-bold text-black">
                75.4%
              </div>
            </div>
          </div>
          <span className="col-span-2 truncate text-[9px] text-emerald-300">
            Downloading
          </span>
          <span className="col-span-2 text-right font-mono text-[9px] text-slate-200">
            6.8 MB/s
          </span>
        </div>

        <div className="flex items-center justify-between border-t border-white/[0.06] pt-1.5 text-[9px] text-slate-400">
          <span>ETA: 4m</span>
          <span>Seeds: 48 · Saved to Downloads</span>
        </div>
      </div>
    </div>
  );
}

function PhoneStepVisual({ step }: { step: number }) {
  if (step === 0) {
    // Step 1: Play Store -> Flud - Torrent Downloader -> Install / Open
    return (
      <div className="mx-auto max-w-[320px] rounded-2xl border border-white/[0.08] bg-[#141518] p-4 text-left space-y-4">
        <div className="flex items-start gap-3">
          {/* Flud teal drop icon */}
          <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#23C4C7] to-[#0E95A0] shadow-md">
            <svg className="size-7 fill-white" viewBox="0 0 24 24">
              <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
            </svg>
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="relative rounded-lg border-2 border-[#4F8BFF] bg-[#131e3b] px-2 py-1 shadow-[0_0_16px_rgba(79,139,255,0.45)]">
              <span className="absolute -left-2.5 -top-2.5 flex size-4 items-center justify-center rounded-full bg-white text-[9.5px] font-bold text-[#0B1228]">
                1
              </span>
              <p className="text-xs font-bold leading-snug text-white">
                Flud - Torrent Downloader
              </p>
            </div>
            <p className="text-[10px] font-medium text-[#7BA8FF]">
              Delphi Softwares
            </p>
            <p className="text-[9px] text-slate-400">
              Contains ads · In-app purchases
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 divide-x divide-white/10 text-center text-[10px]">
          <div>
            <p className="font-bold text-white">4.7 ★</p>
            <p className="text-[8.5px] text-slate-400">411K reviews</p>
          </div>
          <div>
            <p className="font-bold text-white">3+</p>
            <p className="text-[8.5px] text-slate-400">Rated for 3+</p>
          </div>
          <div>
            <p className="font-bold text-white">10M+</p>
            <p className="text-[8.5px] text-slate-400">Downloads</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <span className="flex items-center justify-center rounded-full border border-white/15 py-1.5 text-[11px] font-semibold text-slate-300">
            Uninstall
          </span>
          <span className="relative flex items-center justify-center rounded-full border-2 border-[#4F8BFF] bg-[#A8C7FA] py-1.5 text-[11px] font-bold text-[#062E6F] shadow-[0_0_18px_rgba(79,139,255,0.5)]">
            <span className="absolute -left-2 -top-2.5 flex size-4 items-center justify-center rounded-full bg-white text-[9.5px] font-bold text-[#0B1228]">
              2
            </span>
            Open
          </span>
        </div>
      </div>
    );
  }

  if (step === 1) {
    // Step 2: Download Torrent resolution picker + Download movie? prompt
    return (
      <div className="mx-auto max-w-[330px] space-y-2.5 text-left">
        <div className="rounded-xl border border-white/[0.08] bg-[#0B1124] p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold tracking-wider text-white uppercase">
              ↓ DOWNLOAD TORRENT
            </span>
            <span className="text-[10px] font-semibold text-[#7BA8FF]">
              All (12)
            </span>
          </div>
          <div className="relative rounded-xl border-2 border-[#4F8BFF] bg-[#0E1630]/80 p-1.5 shadow-[0_0_16px_rgba(79,139,255,0.4)]">
            <span className="absolute -left-2.5 -top-2.5 flex size-4 items-center justify-center rounded-full bg-white text-[9.5px] font-bold text-[#0B1228]">
              1
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { q: "2160p", sub: "WEB · 4.87 GB" },
                { q: "1080p", sub: "BLURAY · 2 GB" },
                { q: "1080p", sub: "WEB · 2.01 GB" },
                { q: "1080p", sub: "WEB · 1.82 GB" },
              ].map((item, i) => (
                <div
                  key={i}
                  className="rounded-lg border border-white/[0.08] bg-white/[0.04] p-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-white">
                      {item.q}
                    </span>
                    <span className="text-[8px] font-bold text-emerald-400">
                      .TORRENT
                    </span>
                  </div>
                  <p className="mt-0.5 text-[8.5px] text-slate-400">
                    {item.sub}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Download movie? modal prompt */}
        <div className="rounded-xl border border-white/12 bg-[#10182F] p-3 space-y-2.5 shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-white">Download movie?</p>
              <p className="text-[10px] text-slate-400">Obsession</p>
            </div>
            <span className="text-xs text-slate-400">✕</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="relative flex-1 inline-flex items-center justify-center gap-1 rounded-lg border-2 border-[#4F8BFF] bg-[#2F6BFF] py-1.5 text-[11px] font-semibold text-white shadow-[0_0_16px_rgba(79,139,255,0.5)]">
              <span className="absolute -left-2 -top-2.5 flex size-4 items-center justify-center rounded-full bg-white text-[9.5px] font-bold text-[#0B1228]">
                2
              </span>
              <span>↓ Download</span>
            </span>
            <span className="rounded-lg border border-white/12 bg-white/[0.05] px-3 py-1.5 text-[11px] text-slate-300">
              Not now
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (step === 2) {
    // Step 3: Browser "File downloaded -> Open" banner
    return (
      <div className="mx-auto max-w-[330px] rounded-2xl border border-white/[0.08] bg-[#0B1124] p-3 text-left space-y-3">
        <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-[#4F8BFF] bg-[#141720] px-3 py-2.5 shadow-[0_0_18px_rgba(79,139,255,0.45)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-sm text-emerald-400">✓</span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white">File downloaded</p>
              <p className="truncate text-[9.5px] text-slate-400">
                (21.78 KB) movie.torrent
              </p>
            </div>
          </div>
          <span className="relative shrink-0 rounded-lg border-2 border-emerald-400 bg-emerald-950/50 px-3 py-1 text-xs font-bold text-emerald-200 shadow-[0_0_14px_rgba(52,211,153,0.45)]">
            <span className="absolute -left-2.5 -top-2.5 flex size-4 items-center justify-center rounded-full bg-white text-[9.5px] font-bold text-[#0B1228]">
              1
            </span>
            Open
          </span>
        </div>

        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 space-y-2 opacity-65">
          <div className="flex items-center justify-between text-[10px] text-slate-400">
            <span>Cast</span>
            <span className="text-slate-300">Obsession (2025)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-amber-300">★ 8.1/10</span>
            <div className="h-1.5 flex-1 rounded-full bg-white/10 overflow-hidden">
              <div className="h-full w-4/5 bg-[#4F8BFF]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (step === 3) {
    // Step 4: Flud "Add torrent" -> Storage path pencil (1) -> + button (2)
    return (
      <div className="mx-auto max-w-[300px] rounded-2xl border border-white/[0.08] bg-[#141619] overflow-hidden text-left">
        <div className="flex items-center justify-between border-b border-white/[0.08] px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-white">
            <span>←</span>
            <span>Add torrent</span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-[10.5px] text-slate-400">Cancel</span>
            <span className="relative flex size-7 items-center justify-center rounded-lg border-2 border-[#4F8BFF] bg-[#15244a] text-sm font-bold text-white shadow-[0_0_14px_rgba(79,139,255,0.5)]">
              <span className="absolute -left-2 -top-2 flex size-4 items-center justify-center rounded-full bg-white text-[9.5px] font-bold text-[#0B1228]">
                2
              </span>
              +
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 border-b border-white/[0.08] text-center text-[10px] font-bold uppercase tracking-wider">
          <span className="border-b-2 border-[#23C4C7] py-2 text-white">
            INFORMATION
          </span>
          <span className="py-2 text-slate-400">FILES</span>
        </div>

        <div className="p-3.5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                NAME
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-slate-200">
                Obsession (2025) [1080p] [BluRay]
              </p>
            </div>
            <span className="text-[#23C4C7] text-xs">✎</span>
          </div>

          <div className="relative flex items-center justify-between rounded-xl border-2 border-[#4F8BFF] bg-[#111c36] px-3 py-2.5 shadow-[0_0_16px_rgba(79,139,255,0.45)]">
            <span className="absolute -left-2.5 -top-2.5 flex size-4 items-center justify-center rounded-full bg-white text-[9.5px] font-bold text-[#0B1228]">
              1
            </span>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider text-slate-300">
                STORAGE PATH
              </p>
              <p className="mt-0.5 text-xs font-medium text-rose-300">
                Not set
              </p>
            </div>
            <span className="text-[#23C4C7] text-sm">✎</span>
          </div>
        </div>
      </div>
    );
  }

  // Step 5: Flud Downloading + "Torrent added successfully." toast
  return (
    <div className="mx-auto max-w-[320px] space-y-2.5 text-left">
      <div className="rounded-xl border border-white/[0.08] bg-[#141619] overflow-hidden">
        <div className="grid grid-cols-3 border-b border-white/[0.08] text-center text-[9.5px] font-bold uppercase tracking-wider">
          <span className="border-b-2 border-[#23C4C7] py-2 text-white">ALL</span>
          <span className="py-2 text-slate-400">QUEUED</span>
          <span className="py-2 text-slate-400">FINISHED</span>
        </div>
        <div className="p-2.5">
          <div className="relative flex items-center gap-2.5 rounded-xl border-2 border-emerald-400/80 bg-emerald-950/20 p-2.5 shadow-[0_0_16px_rgba(52,211,153,0.3)]">
            <span className="absolute -left-2 -top-2.5 flex size-4 items-center justify-center rounded-full bg-white text-[9.5px] font-bold text-[#0B1228]">
              1
            </span>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-bold text-white">
              ❚❚
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-semibold text-white">
                Obsession (2025) [1080p] [BluRay]
              </p>
              <div className="mt-1.5 h-1 w-full rounded-full bg-white/15 overflow-hidden">
                <div className="h-full w-1/3 bg-[#23C4C7]" />
              </div>
              <p className="mt-1 text-[9px] text-slate-400">
                Downloading · 34% · 680 MB / 2.0 GB
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Toast confirmation */}
      <div className="relative flex items-center justify-center rounded-xl border border-white/[0.08] bg-[#141619] p-3">
        <div className="relative inline-flex items-center gap-2 rounded-xl border-2 border-[#4F8BFF] bg-[#22252d] px-3.5 py-2 text-xs font-medium text-white shadow-[0_0_16px_rgba(79,139,255,0.45)]">
          <span className="absolute -left-2.5 -top-2.5 flex size-4 items-center justify-center rounded-full bg-white text-[9.5px] font-bold text-[#0B1228]">
            2
          </span>
          <span className="flex size-4 items-center justify-center rounded bg-[#23C4C7] text-[9px] text-white">
            💧
          </span>
          <span>Torrent added successfully.</span>
        </div>
      </div>
    </div>
  );
}

export default function WatchTutorialDownloadTab({
  lang,
  device,
  onSelectDevice,
  subStep,
  onSelectSubStep,
}: WatchTutorialDownloadTabProps) {
  const t = DOWNLOAD_COPY[lang];
  const steps = device === "pc" ? t.pcSteps : t.phoneSteps;
  const totalSteps = steps.length;

  // Device chooser landing screen (subStep < 0)
  if (subStep < 0) {
    return (
      <div className="space-y-3">
        <div>
          <h3 className="font-[family-name:var(--font-poppins)] text-base sm:text-lg font-bold text-white leading-tight">
            {t.chooseTitle}
          </h3>
          <p className="mt-0.5 text-[11px] sm:text-xs text-slate-400">
            {t.chooseSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Phone card */}
          <button
            type="button"
            onClick={() => onSelectDevice("phone", true)}
            className={`group relative flex flex-col items-center justify-between rounded-[var(--arvl-radius-md)] border-[1.7px] p-4 text-center transition cursor-pointer ${
              device === "phone"
                ? "border-transparent bg-[#3568FF]/20"
                : "border-[var(--arvl-outline-color)] bg-[#0E1733]/65 hover:bg-[#101C3F]/75"
            }`}
          >
            {/* Top-right checkmark */}
            <span
              aria-hidden="true"
              className={`absolute right-3 top-3 flex size-6 items-center justify-center rounded-full border-[1.7px] transition ${
                device === "phone"
                  ? "border-transparent bg-[#3568FF] text-white"
                  : "border-[var(--arvl-outline-color)] bg-white/[0.04] text-slate-400 group-hover:text-white"
              }`}
            >
              <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </span>

            {/* Phone bezel illustration with Flud mini screen */}
            <div className="my-1 flex h-[136px] items-center justify-center">
              <div className="flex h-[132px] w-[72px] flex-col overflow-hidden rounded-[14px] border-[2.5px] border-[#334678] bg-[#12151B] shadow-[0_10px_28px_rgba(0,0,0,0.65)]">
                <div className="flex items-center justify-between border-b border-white/10 px-1.5 py-1 text-[5.5px] font-bold text-slate-200">
                  <span>Flud</span>
                  <span className="text-slate-400">⋮</span>
                </div>
                <div className="grid grid-cols-3 border-b border-white/10 text-center text-[4.5px] font-bold text-slate-400">
                  <span className="border-b border-[#23C4C7] py-0.5 text-white">ALL</span>
                  <span className="py-0.5">QUEUED</span>
                  <span className="py-0.5">DONE</span>
                </div>
                <div className="flex-1 p-1.5 space-y-1 text-left">
                  <div className="flex items-center gap-1 rounded bg-white/[0.05] p-1">
                    <span className="size-2.5 shrink-0 rounded-full bg-white/15" />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="h-1 w-full rounded bg-white/40" />
                      <div className="h-0.5 w-2/3 rounded bg-[#23C4C7]" />
                    </div>
                  </div>
                </div>
                <div className="px-1.5 pb-1.5 flex items-center justify-between gap-1">
                  <span className="truncate rounded bg-emerald-500/20 px-1 py-0.5 text-[4.5px] text-emerald-300">
                    Added
                  </span>
                  <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[5px] font-bold text-white">
                    +
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-2">
              <p className="font-[family-name:var(--font-poppins)] text-sm sm:text-base font-bold text-white">
                {t.phoneCardTitle}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                {t.phoneCardSub}
              </p>
            </div>
          </button>

          {/* Laptop / PC card */}
          <button
            type="button"
            onClick={() => onSelectDevice("pc", true)}
            className={`group relative flex flex-col items-center justify-between rounded-[var(--arvl-radius-md)] border-[1.7px] p-4 text-center transition cursor-pointer ${
              device === "pc"
                ? "border-transparent bg-[#3568FF]/20"
                : "border-[var(--arvl-outline-color)] bg-[#0E1733]/65 hover:bg-[#101C3F]/75"
            }`}
          >
            {/* Top-right checkmark */}
            <span
              aria-hidden="true"
              className={`absolute right-3 top-3 flex size-6 items-center justify-center rounded-full border-[1.7px] transition ${
                device === "pc"
                  ? "border-transparent bg-[#3568FF] text-white"
                  : "border-[var(--arvl-outline-color)] bg-white/[0.04] text-slate-400 group-hover:text-white"
              }`}
            >
              <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </span>

            {/* Laptop bezel illustration with qBittorrent mini screen */}
            <div className="my-1 flex h-[136px] flex-col items-center justify-center">
              <div className="flex h-[112px] w-[176px] flex-col overflow-hidden rounded-t-[10px] border-[2.5px] border-[#334678] bg-[#181A1F] shadow-[0_10px_28px_rgba(0,0,0,0.65)]">
                <div className="flex items-center gap-1 border-b border-white/10 bg-[#22252C] px-2 py-1">
                  <span className="size-1.5 rounded-full bg-[#4F8BFF]" />
                  <span className="size-1.5 rounded-full bg-emerald-400" />
                  <span className="size-1.5 rounded-full bg-amber-400" />
                  <span className="ml-1 text-[5.5px] font-semibold text-slate-300">
                    qBittorrent
                  </span>
                </div>
                <div className="grid flex-1 grid-cols-12">
                  <div className="col-span-3 border-r border-white/[0.07] p-1 space-y-1">
                    <div className="h-1 w-4/5 rounded bg-white/25" />
                    <div className="h-1 w-full rounded bg-emerald-400/40" />
                    <div className="h-1 w-3/4 rounded bg-white/15" />
                    <div className="h-1 w-2/3 rounded bg-white/15" />
                  </div>
                  <div className="col-span-9 p-1.5 space-y-1.5">
                    <div className="flex items-center gap-1 rounded bg-white/[0.06] px-1 py-1">
                      <div className="h-1 w-1/3 rounded bg-emerald-300/75" />
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/50">
                        <div className="h-full w-3/4 bg-emerald-400" />
                      </div>
                    </div>
                    <div className="space-y-1 pt-2 border-t border-white/[0.06]">
                      <div className="h-1 w-3/4 rounded bg-white/15" />
                      <div className="h-1 w-1/2 rounded bg-white/10" />
                    </div>
                  </div>
                </div>
              </div>
              {/* Laptop base */}
              <div className="h-2.5 w-[204px] rounded-b-lg bg-gradient-to-b from-[#3B4E80] to-[#1F2D54] shadow-md" />
            </div>

            <div className="mt-2">
              <p className="font-[family-name:var(--font-poppins)] text-sm sm:text-base font-bold text-white">
                {t.pcCardTitle}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                {t.pcCardSub}
              </p>
            </div>
          </button>
        </div>
      </div>
    );
  }

  const safeStep = Math.max(0, Math.min(totalSteps - 1, subStep));
  const current = steps[safeStep] ?? steps[0];

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onSelectSubStep(-1)}
          className="inline-flex items-center gap-1 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-white/[0.03] hover:bg-white/[0.08] px-3 py-1 text-[11px] font-semibold text-[#8AB4FF] hover:text-white transition cursor-pointer"
        >
          <span>← {t.changeDevice}</span>
        </button>
        <span className="text-[11px] font-semibold text-slate-400">
          {device === "phone" ? t.phoneCardTitle : t.pcCardTitle}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-start">
        {/* Left visual preview */}
        <div className="md:col-span-7 rounded-[var(--arvl-radius-md)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0E1733]/75 p-2.5 sm:p-3">
          {device === "pc" ? (
            <PcStepVisual step={safeStep} />
          ) : (
            <PhoneStepVisual step={safeStep} />
          )}
        </div>

        {/* Right step indicator + explanation */}
        <div className="md:col-span-5 space-y-2.5 pt-0.5">
          {/* Segmented progress bar + Step X of N */}
          <div className="flex items-center gap-2.5">
            <div className="flex flex-1 items-center gap-1">
              {Array.from({ length: totalSteps }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSelectSubStep(idx)}
                  aria-label={t.stepOf(idx + 1, totalSteps)}
                  className={`h-1 flex-1 rounded-full transition cursor-pointer ${
                    idx <= safeStep
                      ? "bg-[#3568FF]"
                      : "bg-white/15 hover:bg-white/30"
                  }`}
                />
              ))}
            </div>
            <span className="shrink-0 text-[10.5px] font-medium text-slate-400">
              {t.stepOf(safeStep + 1, totalSteps)}
            </span>
          </div>

          <div>
            <h3 className="font-[family-name:var(--font-poppins)] text-sm sm:text-base font-bold text-white leading-snug">
              {current.title}
            </h3>
            <p className="mt-1 text-[11.5px] sm:text-xs leading-snug text-slate-300">
              {current.body}
            </p>
          </div>

          {device === "pc" && safeStep === 0 && (
            <a
              href="https://www.qbittorrent.org/download"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0A1330] hover:border-transparent hover:bg-[#3568FF] px-3 py-1 text-[11px] font-semibold text-[#9AB8FF] hover:text-white transition"
            >
              <span>qbittorrent.org/download ↗</span>
            </a>
          )}

          {device === "phone" && safeStep === 0 && (
            <a
              href="https://play.google.com/store/apps/details?id=com.delphicoder.flud"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0A1330] hover:border-transparent hover:bg-[#3568FF] px-3 py-1 text-[11px] font-semibold text-[#9AB8FF] hover:text-white transition"
            >
              <span>Flud on Play Store ↗</span>
            </a>
          )}

          {current.tip && (
            <div className="rounded-[var(--arvl-radius-sm)] border-[1.7px] border-[var(--arvl-outline-color)] bg-[#0E1733]/90 p-2.5 text-[11px] leading-snug text-slate-300">
              <strong className="font-semibold text-white">
                {t.tipLabel}
              </strong>{" "}
              {current.tip}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
