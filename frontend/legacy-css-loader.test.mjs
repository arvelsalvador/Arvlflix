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
      .bg-gradient-to-r {
        --tw-gradient-position: to right in oklab;
        background-image: linear-gradient(var(--tw-gradient-position), #000, #fff);
      }
      .-translate-x-1\\/2 {
        --tw-translate-x: -50%;
        translate: var(--tw-translate-x) var(--tw-translate-y);
      }
      .box {
        inset: 0;
        color: oklch(0.623 0.214 259.815);
        @media (width >= 48rem) {
          display: flex;
        }
      }
    }
    @layer properties {
      @supports (-webkit-hyphens: none) {
        *, ::before, ::after { --tw-shadow: 0 0 #0000; }
      }
    }
  `;

  const output = downlevelCss(input, "globals.css", false);

  assert.doesNotMatch(output, /@layer\b/, "no @layer directives should remain");
  assert.doesNotMatch(output, /oklch\(/, "oklch() colors should be converted");
  assert.doesNotMatch(output, /in oklab/, "gradient oklab interpolation should be stripped");
  assert.doesNotMatch(output, /width\s*>=\s*48rem/, "media range syntax should be downleveled");
  assert.doesNotMatch(output, /-webkit-hyphens/, "@layer properties @supports wrapper should be unwrapped");
  assert.match(output, /min-width:\s*48rem/);
  assert.match(output, /top:\s*0/);
  assert.match(output, /display:\s*flex/);
  assert.match(output, /@supports not \(translate: 0\)/);
  assert.match(output, /transform:\s*translate\(var\(--tw-translate-x, 0\), var\(--tw-translate-y, 0\)\)/);
  assert.ok(
    output.indexOf("--tw-shadow") < output.indexOf(".box"),
    "@layer properties should be hoisted before utilities",
  );
});
