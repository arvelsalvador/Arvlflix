import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { downlevelCss } = require("./legacy-css-loader.cjs");

test("unwraps @layer blocks, hoists @layer properties, and downlevels modern CSS", () => {
  const input = `
    @layer properties;
    @layer theme, base, utilities;
    @layer theme {
      :root { --color-accent: oklch(0.623 0.214 259.815); }
    }
    @layer base {
      button { background: transparent; }
    }
    @layer utilities {
      .box {
        inset: 0;
        color: oklch(0.623 0.214 259.815);
        @media (width >= 48rem) {
          display: flex;
        }
      }
    }
    @layer properties {
      *, ::before, ::after { --tw-shadow: 0 0 #0000; }
    }
  `;

  const output = downlevelCss(input, "globals.css", false);

  assert.doesNotMatch(output, /@layer\b/, "no @layer directives should remain");
  assert.doesNotMatch(output, /oklch\(/, "oklch() colors should be converted");
  assert.doesNotMatch(output, /width\s*>=\s*48rem/, "media range syntax should be downleveled");
  assert.match(output, /min-width:\s*48rem/);
  assert.match(output, /top:\s*0/);
  assert.match(output, /display:\s*flex/);
  assert.ok(
    output.indexOf("--tw-shadow") < output.indexOf(".box"),
    "@layer properties should be hoisted before utilities",
  );
});
