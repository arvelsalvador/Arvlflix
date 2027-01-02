import phoneAppVersion from "@/public/downloads/phone-app-version.json";
import tvAppVersion from "@/public/downloads/tv-app-version.json";

export type ApkPlatformId = "phone" | "tv";

export interface ApkVersionManifest {
  versionName?: string | null;
  apkUrl?: string | null;
}

export interface ApkDownloadAsset {
  version: string;
  filename: string;
  href: string;
}

export interface ApkDownloadOption extends ApkDownloadAsset {
  id: ApkPlatformId;
  label: string;
  description: string;
}

const SAFE_VERSION_RE = /^[0-9A-Za-z._-]+$/;

export function resolveApkAsset(
  manifest: ApkVersionManifest | null | undefined,
  filePrefix: string
): ApkDownloadAsset {
  const rawVersion =
    typeof manifest?.versionName === "string"
      ? manifest.versionName.trim()
      : "";
  const version = SAFE_VERSION_RE.test(rawVersion) ? rawVersion : "";

  if (version) {
    const filename = `${filePrefix}-v${version}.apk`;
    return {
      version,
      filename,
      href: `/downloads/${filename}`,
    };
  }

  const fallbackUrl =
    typeof manifest?.apkUrl === "string" ? manifest.apkUrl.trim() : "";
  if (fallbackUrl) {
    return {
      version: "",
      filename: `${filePrefix}.apk`,
      href: fallbackUrl,
    };
  }

  return {
    version: "",
    filename: `${filePrefix}.apk`,
    href: "",
  };
}

const phoneAsset = resolveApkAsset(phoneAppVersion, "ArvlFlix-Phone");
const tvAsset = resolveApkAsset(tvAppVersion, "ArvlFlix-TV");

export const PHONE_APK_VERSION = phoneAsset.version;
export const PHONE_APK_FILENAME = phoneAsset.filename;
export const PHONE_APK_HREF = phoneAsset.href;

export const TV_APK_VERSION = tvAsset.version;
export const TV_APK_FILENAME = tvAsset.filename;
export const TV_APK_HREF = tvAsset.href;

export const APK_DOWNLOAD_OPTIONS: readonly ApkDownloadOption[] = [
  {
    id: "phone",
    label: "Phone APK",
    description: "Android Phone & Tablet",
    ...phoneAsset,
  },
  {
    id: "tv",
    label: "TV APK",
    description: "Android TV · Google TV · Fire TV",
    ...tvAsset,
  },
];
