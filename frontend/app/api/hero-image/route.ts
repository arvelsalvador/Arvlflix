import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

const MIME_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
};

const IMAGE_EXT_REGEX = /\.(png|jpe?g|webp|avif|gif)$/i;

async function findHeroImage(): Promise<{ filePath: string; ext: string } | null> {
  const candidateDirs = [
    path.join(process.cwd(), "public", "images", "background"),
    path.join(process.cwd(), "images", "background"),
  ];

  for (const dir of candidateDirs) {
    try {
      const entries = await readdir(/*turbopackIgnore: true*/ dir, {
        withFileTypes: true,
      });
      const imageFiles = entries
        .filter((entry) => entry.isFile() && IMAGE_EXT_REGEX.test(entry.name))
        .map((entry) => entry.name)
        .sort((a, b) => {
          const priority = (name: string) =>
            /^(hero|background|bg|portrait)/i.test(name) ? 0 : 1;
          return priority(a) - priority(b) || a.localeCompare(b);
        });

      if (imageFiles.length === 0) continue;

      const chosen = imageFiles[0];
      return {
        filePath: path.join(/*turbopackIgnore: true*/ dir, chosen),
        ext: path.extname(chosen).toLowerCase(),
      };
    } catch {
      // Directory doesn't exist or isn't readable; try next location
    }
  }

  return null;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const checkOnly = searchParams.get("check") === "1";

  const found = await findHeroImage();

  if (checkOnly) {
    return NextResponse.json(
      { available: Boolean(found) },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (!found) {
    return NextResponse.json(
      { error: "No hero background image found in images/background" },
      { status: 404 }
    );
  }

  const buffer = await readFile(/*turbopackIgnore: true*/ found.filePath);
  const contentType = MIME_TYPES[found.ext] ?? "application/octet-stream";

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "no-cache",
    },
  });
}
