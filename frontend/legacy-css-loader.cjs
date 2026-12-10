const postcss = require("postcss");
const { transform } = require("lightningcss");

// Older Smart TV browsers (Chromium < 99 / 111) drop entire @layer blocks and
// ignore oklch(), media-query range syntax, and nested CSS emitted by Tailwind v4.
const LEGACY_TARGETS = {
  chrome: 70 << 16,
  safari: (13 << 16) | (1 << 8),
};

function unwrapLayers(css) {
  const root = postcss.parse(css);
  const propertiesNodes = [];

  let foundLayer = true;
  while (foundLayer) {
    foundLayer = false;
    root.walkAtRules("layer", (atRule) => {
      foundLayer = true;
      if (!atRule.nodes || atRule.nodes.length === 0) {
        atRule.remove();
        return;
      }

      if (atRule.params.trim() === "properties") {
        // Tailwind emits @layer properties at the bottom as an @property fallback;
        // hoist it to the top so utilities and custom rules keep precedence.
        propertiesNodes.push(...atRule.nodes);
        atRule.remove();
        return;
      }

      atRule.replaceWith(atRule.nodes);
    });
  }

  if (propertiesNodes.length > 0) {
    root.prepend(...propertiesNodes);
  }

  return root.toString();
}

function downlevelCss(source, filename = "styles.css", minify = false) {
  const unlayered = unwrapLayers(source);
  const { code } = transform({
    filename,
    code: Buffer.from(unlayered),
    targets: LEGACY_TARGETS,
    minify,
    errorRecovery: true,
  });
  return code.toString();
}

module.exports = function legacyCssLoader(source) {
  if (typeof source !== "string" || !source.trim()) return source;
  const minify = process.env.NODE_ENV === "production";
  return downlevelCss(source, this.resourcePath || "styles.css", minify);
};

module.exports.downlevelCss = downlevelCss;
