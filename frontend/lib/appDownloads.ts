import phoneAppVersion from "@/public/downloads/phone-app-version.json";
import tvAppVersion from "@/public/downloads/tv-app-version.json";

export const PHONE_APK_VERSION = phoneAppVersion.versionName;
export const PHONE_APK_FILENAME = `ArvlFlix-Phone-v${PHONE_APK_VERSION}.apk`;
export const PHONE_APK_HREF = `/downloads/${PHONE_APK_FILENAME}`;

export const TV_APK_VERSION = tvAppVersion.versionName;
export const TV_APK_FILENAME = `ArvlFlix-TV-v${TV_APK_VERSION}.apk`;
export const TV_APK_HREF = `/downloads/${TV_APK_FILENAME}`;
