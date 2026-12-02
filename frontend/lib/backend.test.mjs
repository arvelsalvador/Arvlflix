import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";

function loadBackendHelper(backendUrl) {
  const env = { ...process.env };
  if (backendUrl === undefined) {
    delete env.NEXT_PUBLIC_BACKEND_URL;
  } else {
    env.NEXT_PUBLIC_BACKEND_URL = backendUrl;
  }

  const backendModuleUrl = new URL("./backend.ts", import.meta.url).href;
  const script = `
    import(${JSON.stringify(backendModuleUrl)}).then((helper) => {
      console.log(JSON.stringify({
        BACKEND_URL: helper.BACKEND_URL,
        relativeUrl: helper.resolveBackendUrl("/api/video/hash"),
        absoluteUrl: helper.resolveBackendUrl("https://cdn.example/video.m3u8")
      }));
    });
  `;
  const output = execFileSync(
    process.execPath,
    ["--import", "tsx", "--eval", script],
    { cwd: process.cwd(), env, encoding: "utf8" },
  );
  return JSON.parse(output);
}

const noBackend = loadBackendHelper(undefined);
const backendWithoutSlash = loadBackendHelper("https://stream.example");
const backendWithSlash = loadBackendHelper("https://stream.example/");

test("keeps relative URLs when no public backend origin is configured", () => {
  assert.equal(noBackend.BACKEND_URL, "");
  assert.equal(noBackend.relativeUrl, "/api/video/hash");
});

test("resolves relative API paths against a configured backend origin", () => {
  assert.equal(
    backendWithoutSlash.relativeUrl,
    "https://stream.example/api/video/hash",
  );
});

test("normalizes configured origins with a trailing slash", () => {
  assert.equal(backendWithSlash.BACKEND_URL, "https://stream.example");
  assert.equal(
    backendWithSlash.relativeUrl,
    "https://stream.example/api/video/hash",
  );
});

test("preserves already-absolute HTTPS stream URLs", () => {
  assert.equal(
    backendWithSlash.absoluteUrl,
    "https://cdn.example/video.m3u8",
  );
});

test("requires an explicit backend origin for production rewrites", async () => {
  const previousEnvironment = {
    nodeEnv: process.env.NODE_ENV,
    backendUrl: process.env.BACKEND_URL,
    apiUrl: process.env.API_URL,
  };
  process.env.NODE_ENV = "production";
  delete process.env.BACKEND_URL;
  delete process.env.API_URL;

  try {
    await assert.rejects(
      import("../next.config.ts?production-without-backend"),
      /BACKEND_URL/,
    );
  } finally {
    if (previousEnvironment.nodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = previousEnvironment.nodeEnv;
    }

    if (previousEnvironment.backendUrl === undefined) {
      delete process.env.BACKEND_URL;
    } else {
      process.env.BACKEND_URL = previousEnvironment.backendUrl;
    }

    if (previousEnvironment.apiUrl === undefined) {
      delete process.env.API_URL;
    } else {
      process.env.API_URL = previousEnvironment.apiUrl;
    }
  }
});

test("rejects localhost backend origins in production rewrites", async () => {
  const previousEnvironment = {
    nodeEnv: process.env.NODE_ENV,
    backendUrl: process.env.BACKEND_URL,
    apiUrl: process.env.API_URL,
  };
  process.env.NODE_ENV = "production";
  process.env.BACKEND_URL = "http://localhost:3001";
  delete process.env.API_URL;

  try {
    await assert.rejects(
      import("../next.config.ts?production-localhost-backend"),
      /non-local HTTPS origin/,
    );
  } finally {
    if (previousEnvironment.nodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = previousEnvironment.nodeEnv;
    }

    if (previousEnvironment.backendUrl === undefined) {
      delete process.env.BACKEND_URL;
    } else {
      process.env.BACKEND_URL = previousEnvironment.backendUrl;
    }

    if (previousEnvironment.apiUrl === undefined) {
      delete process.env.API_URL;
    } else {
      process.env.API_URL = previousEnvironment.apiUrl;
    }
  }
});

test("requires a non-local HTTPS site origin for production builds", async () => {
  const previousEnvironment = {
    nodeEnv: process.env.NODE_ENV,
    backendUrl: process.env.BACKEND_URL,
    apiUrl: process.env.API_URL,
    publicBackendUrl: process.env.NEXT_PUBLIC_BACKEND_URL,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
  };
  process.env.NODE_ENV = "production";
  process.env.BACKEND_URL = "https://stream.example";
  delete process.env.API_URL;
  process.env.NEXT_PUBLIC_BACKEND_URL = "https://stream.example";
  delete process.env.NEXT_PUBLIC_SITE_URL;

  try {
    await assert.rejects(
      import("../next.config.ts?production-without-site-origin"),
      /NEXT_PUBLIC_SITE_URL.*non-local HTTPS/,
    );
  } finally {
    if (previousEnvironment.nodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = previousEnvironment.nodeEnv;
    }

    if (previousEnvironment.backendUrl === undefined) {
      delete process.env.BACKEND_URL;
    } else {
      process.env.BACKEND_URL = previousEnvironment.backendUrl;
    }

    if (previousEnvironment.apiUrl === undefined) {
      delete process.env.API_URL;
    } else {
      process.env.API_URL = previousEnvironment.apiUrl;
    }

    if (previousEnvironment.publicBackendUrl === undefined) {
      delete process.env.NEXT_PUBLIC_BACKEND_URL;
    } else {
      process.env.NEXT_PUBLIC_BACKEND_URL = previousEnvironment.publicBackendUrl;
    }

    if (previousEnvironment.siteUrl === undefined) {
      delete process.env.NEXT_PUBLIC_SITE_URL;
    } else {
      process.env.NEXT_PUBLIC_SITE_URL = previousEnvironment.siteUrl;
    }
  }
});

test("requires a public backend origin for production playback", async () => {
  const previousEnvironment = {
    nodeEnv: process.env.NODE_ENV,
    backendUrl: process.env.BACKEND_URL,
    apiUrl: process.env.API_URL,
    publicBackendUrl: process.env.NEXT_PUBLIC_BACKEND_URL,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
  };
  process.env.NODE_ENV = "production";
  process.env.BACKEND_URL = "https://stream.example";
  delete process.env.API_URL;
  delete process.env.NEXT_PUBLIC_BACKEND_URL;
  process.env.NEXT_PUBLIC_SITE_URL = "https://app.example";

  try {
    await assert.rejects(
      import("../next.config.ts?production-without-public-backend"),
      /NEXT_PUBLIC_BACKEND_URL.*non-local HTTPS/,
    );
  } finally {
    if (previousEnvironment.nodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = previousEnvironment.nodeEnv;
    }

    if (previousEnvironment.backendUrl === undefined) {
      delete process.env.BACKEND_URL;
    } else {
      process.env.BACKEND_URL = previousEnvironment.backendUrl;
    }

    if (previousEnvironment.apiUrl === undefined) {
      delete process.env.API_URL;
    } else {
      process.env.API_URL = previousEnvironment.apiUrl;
    }

    if (previousEnvironment.publicBackendUrl === undefined) {
      delete process.env.NEXT_PUBLIC_BACKEND_URL;
    } else {
      process.env.NEXT_PUBLIC_BACKEND_URL = previousEnvironment.publicBackendUrl;
    }

    if (previousEnvironment.siteUrl === undefined) {
      delete process.env.NEXT_PUBLIC_SITE_URL;
    } else {
      process.env.NEXT_PUBLIC_SITE_URL = previousEnvironment.siteUrl;
    }
  }
});

test("rejects localhost public backend origins in production", async () => {
  const previousEnvironment = {
    nodeEnv: process.env.NODE_ENV,
    backendUrl: process.env.BACKEND_URL,
    apiUrl: process.env.API_URL,
    publicBackendUrl: process.env.NEXT_PUBLIC_BACKEND_URL,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
  };
  process.env.NODE_ENV = "production";
  process.env.BACKEND_URL = "https://stream.example";
  delete process.env.API_URL;
  process.env.NEXT_PUBLIC_BACKEND_URL = "https://localhost:3001";
  process.env.NEXT_PUBLIC_SITE_URL = "https://app.example";

  try {
    await assert.rejects(
      import("../next.config.ts?production-localhost-public-backend"),
      /NEXT_PUBLIC_BACKEND_URL.*non-local HTTPS/,
    );
  } finally {
    if (previousEnvironment.nodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = previousEnvironment.nodeEnv;
    }

    if (previousEnvironment.backendUrl === undefined) {
      delete process.env.BACKEND_URL;
    } else {
      process.env.BACKEND_URL = previousEnvironment.backendUrl;
    }

    if (previousEnvironment.apiUrl === undefined) {
      delete process.env.API_URL;
    } else {
      process.env.API_URL = previousEnvironment.apiUrl;
    }

    if (previousEnvironment.publicBackendUrl === undefined) {
      delete process.env.NEXT_PUBLIC_BACKEND_URL;
    } else {
      process.env.NEXT_PUBLIC_BACKEND_URL =
        previousEnvironment.publicBackendUrl;
    }

    if (previousEnvironment.siteUrl === undefined) {
      delete process.env.NEXT_PUBLIC_SITE_URL;
    } else {
      process.env.NEXT_PUBLIC_SITE_URL = previousEnvironment.siteUrl;
    }
  }
});

test("rejects localhost frontend origins in production", async () => {
  const previousEnvironment = {
    nodeEnv: process.env.NODE_ENV,
    backendUrl: process.env.BACKEND_URL,
    apiUrl: process.env.API_URL,
    publicBackendUrl: process.env.NEXT_PUBLIC_BACKEND_URL,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
  };
  process.env.NODE_ENV = "production";
  process.env.BACKEND_URL = "https://stream.example";
  delete process.env.API_URL;
  process.env.NEXT_PUBLIC_BACKEND_URL = "https://stream.example";
  process.env.NEXT_PUBLIC_SITE_URL = "https://localhost:3000";

  try {
    await assert.rejects(
      import("../next.config.ts?production-localhost-site"),
      /NEXT_PUBLIC_SITE_URL.*non-local HTTPS/,
    );
  } finally {
    if (previousEnvironment.nodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = previousEnvironment.nodeEnv;
    }

    if (previousEnvironment.backendUrl === undefined) {
      delete process.env.BACKEND_URL;
    } else {
      process.env.BACKEND_URL = previousEnvironment.backendUrl;
    }

    if (previousEnvironment.apiUrl === undefined) {
      delete process.env.API_URL;
    } else {
      process.env.API_URL = previousEnvironment.apiUrl;
    }

    if (previousEnvironment.publicBackendUrl === undefined) {
      delete process.env.NEXT_PUBLIC_BACKEND_URL;
    } else {
      process.env.NEXT_PUBLIC_BACKEND_URL = previousEnvironment.publicBackendUrl;
    }

    if (previousEnvironment.siteUrl === undefined) {
      delete process.env.NEXT_PUBLIC_SITE_URL;
    } else {
      process.env.NEXT_PUBLIC_SITE_URL = previousEnvironment.siteUrl;
    }
  }
});
