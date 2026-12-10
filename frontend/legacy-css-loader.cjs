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
        // Tailwind emits @layer properties at the bottom inside a browser-sniffed @supports
        // block; unwrap that @supports and hoist to the top so older Chromium also gets defaults.
        atRule.walkAtRules("supports", (supportsRule) => {
          if (supportsRule.nodes && supportsRule.nodes.length > 0) {
            supportsRule.replaceWith(supportsRule.nodes);
          }
        });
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

  // Strip CSS Color 4 gradient interpolation spaces (e.g. "to right in oklab") that
  // break all gradients on Chromium < 111, and add a transform fallback for standalone `translate:`
  // gated behind @supports not (translate: 0) so modern browsers don't double-translate.
  root.walkDecls((decl) => {
    if (decl.prop === "--tw-gradient-position" && /\sin\s+(?:oklab|oklch|lab|lch|srgb|srgb-linear|hsl|hwb)\b/i.test(decl.value)) {
      decl.value = decl.value.replace(/\s+in\s+(?:oklab|oklch|lab|lch|srgb|srgb-linear|hsl|hwb)\b/gi, "");
    } else if (decl.prop === "translate" && decl.value.includes("--tw-translate-x")) {
      const rule = decl.parent;
      if (rule && rule.type === "rule") {
        const fallback = postcss.atRule({ name: "supports", params: "not (translate: 0)" });
        const fallbackRule = postcss.rule({ selector: rule.selector });
        fallbackRule.append({
          prop: "transform",
          value: "translate(var(--tw-translate-x, 0), var(--tw-translate-y, 0))",
        });
        fallback.append(fallbackRule);
        rule.after(fallback);
      }
    }
  });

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
