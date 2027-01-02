import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  APK_DOWNLOAD_OPTIONS,
  PHONE_APK_FILENAME,
  PHONE_APK_HREF,
  PHONE_APK_VERSION,
  TV_APK_FILENAME,
  TV_APK_HREF,
  TV_APK_VERSION,
  resolveApkAsset,
} from "./appDownloads.ts";

const libDir = path.dirname(fileURLToPath(import.meta.url));
const downloadsDir = path.resolve(libDir, "../public/downloads");

test("APK_DOWNLOAD_OPTIONS exposes both independent Phone APK and TV APK choices", () => {
  assert.equal(APK_DOWNLOAD_OPTIONS.length, 2);

  const phone = APK_DOWNLOAD_OPTIONS.find((opt) => opt.id === "phone");
  const tv = APK_DOWNLOAD_OPTIONS.find((opt) => opt.id === "tv");

  assert.ok(phone);
  assert.equal(phone.label, "Phone APK");
  assert.equal(phone.version, PHONE_APK_VERSION);
  assert.equal(phone.filename, PHONE_APK_FILENAME);
  assert.equal(phone.href, PHONE_APK_HREF);
  assert.equal(fs.existsSync(path.join(downloadsDir, "ArvlFlix-Phone.apk")), true);

  assert.ok(tv);
  assert.equal(tv.label, "TV APK");
  assert.equal(tv.version, TV_APK_VERSION);
  assert.equal(tv.filename, TV_APK_FILENAME);
  assert.equal(tv.href, TV_APK_HREF);
  assert.equal(fs.existsSync(path.join(downloadsDir, "ArvlFlix-TV.apk")), true);
});

test("resolveApkAsset falls back safely when versionName or apkUrl is missing", () => {
  assert.deepEqual(
    resolveApkAsset(
      { versionName: "", apkUrl: "/downloads/ArvlFlix-TV.apk" },
      "ArvlFlix-TV"
    ),
    {
      version: "",
      filename: "ArvlFlix-TV.apk",
      href: "/downloads/ArvlFlix-TV.apk",
    }
  );
  assert.deepEqual(
    resolveApkAsset({ versionName: "   ", apkUrl: "" }, "ArvlFlix-Phone"),
    {
      version: "",
      filename: "ArvlFlix-Phone.apk",
      href: "",
    }
  );
  assert.deepEqual(resolveApkAsset(null, "ArvlFlix-Phone"), {
    version: "",
    filename: "ArvlFlix-Phone.apk",
    href: "",
  });
});
