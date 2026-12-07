/* 12 visual themes ported from the Android build (Skin.java). */
(function () {
  "use strict";

  var SKINS = [
    {
      id: "classic", nameKey: "skin_classic", descKey: "skin_classic_desc",
      baseHue: 200, hueStep: 6, lightSat: 0.30, lightVal: 1.00, darkSat: 0.56, darkVal: 0.95,
      skyTopSat: 0.62, skyTopVal: 0.15, skyBottomSat: 0.52, skyBottomVal: 0.42,
      accent: "#FFD166", pattern: "none", price: 0, adUnlock: true
    },
    {
      id: "brick", nameKey: "skin_brick", descKey: "skin_brick_desc",
      baseHue: 16, hueStep: 1.5, lightSat: 0.56, lightVal: 0.82, darkSat: 0.70, darkVal: 0.62,
      skyTopSat: 0.55, skyTopVal: 0.15, skyBottomSat: 0.48, skyBottomVal: 0.32,
      accent: "#E07A5F", pattern: "brick", price: 350, adUnlock: true
    },
    {
      id: "wood", nameKey: "skin_wood", descKey: "skin_wood_desc",
      baseHue: 28, hueStep: 2.5, lightSat: 0.50, lightVal: 0.78, darkSat: 0.68, darkVal: 0.54,
      skyTopSat: 0.50, skyTopVal: 0.12, skyBottomSat: 0.46, skyBottomVal: 0.29,
      accent: "#D4A373", pattern: "wood", price: 450, adUnlock: true
    },
    {
      id: "ivy", nameKey: "skin_ivy", descKey: "skin_ivy_desc",
      baseHue: 118, hueStep: 5, lightSat: 0.38, lightVal: 0.88, darkSat: 0.64, darkVal: 0.62,
      skyTopSat: 0.56, skyTopVal: 0.10, skyBottomSat: 0.46, skyBottomVal: 0.27,
      accent: "#7AE582", pattern: "ivy", price: 600, adUnlock: true
    },
    {
      id: "sunset", nameKey: "skin_sunset", descKey: "skin_sunset_desc",
      baseHue: 14, hueStep: 4, lightSat: 0.46, lightVal: 1.00, darkSat: 0.74, darkVal: 0.96,
      skyTopSat: 0.64, skyTopVal: 0.17, skyBottomSat: 0.68, skyBottomVal: 0.46,
      accent: "#FF9E5C", pattern: "sun", price: 900, adUnlock: true
    },
    {
      id: "neon", nameKey: "skin_neon", descKey: "skin_neon_desc",
      baseHue: 286, hueStep: 9, lightSat: 0.52, lightVal: 1.00, darkSat: 0.86, darkVal: 0.96,
      skyTopSat: 0.78, skyTopVal: 0.09, skyBottomSat: 0.66, skyBottomVal: 0.28,
      accent: "#00E5FF", pattern: "neon", price: 1200, adUnlock: true
    },
    {
      id: "ocean", nameKey: "skin_ocean", descKey: "skin_ocean_desc",
      baseHue: 190, hueStep: 5, lightSat: 0.34, lightVal: 0.98, darkSat: 0.66, darkVal: 0.91,
      skyTopSat: 0.66, skyTopVal: 0.11, skyBottomSat: 0.58, skyBottomVal: 0.38,
      accent: "#4CC9F0", pattern: "wave", price: 1500, adUnlock: true
    },
    {
      id: "candy", nameKey: "skin_candy", descKey: "skin_candy_desc",
      baseHue: 330, hueStep: 8, lightSat: 0.24, lightVal: 1.00, darkSat: 0.44, darkVal: 0.98,
      skyTopSat: 0.46, skyTopVal: 0.21, skyBottomSat: 0.34, skyBottomVal: 0.54,
      accent: "#FF8FAB", pattern: "dots", price: 1800, adUnlock: true
    },
    {
      id: "metal", nameKey: "skin_metal", descKey: "skin_metal_desc",
      baseHue: 210, hueStep: 2, lightSat: 0.10, lightVal: 0.80, darkSat: 0.19, darkVal: 0.55,
      skyTopSat: 0.30, skyTopVal: 0.09, skyBottomSat: 0.24, skyBottomVal: 0.24,
      accent: "#A8DADC", pattern: "metal", price: 4000, adUnlock: false
    },
    {
      id: "lava", nameKey: "skin_lava", descKey: "skin_lava_desc",
      baseHue: 8, hueStep: 2, lightSat: 0.95, lightVal: 0.95, darkSat: 0.90, darkVal: 0.66,
      skyTopSat: 0.86, skyTopVal: 0.10, skyBottomSat: 0.76, skyBottomVal: 0.25,
      accent: "#FF5D00", pattern: "lava", price: 6000, adUnlock: false
    },
    {
      id: "ice", nameKey: "skin_ice", descKey: "skin_ice_desc",
      baseHue: 195, hueStep: 4, lightSat: 0.30, lightVal: 0.98, darkSat: 0.55, darkVal: 0.90,
      skyTopSat: 0.55, skyTopVal: 0.12, skyBottomSat: 0.45, skyBottomVal: 0.40,
      accent: "#BDE0FE", pattern: "ice", price: 8000, adUnlock: false
    },
    {
      id: "cosmic", nameKey: "skin_cosmic", descKey: "skin_cosmic_desc",
      baseHue: 260, hueStep: 12, lightSat: 0.50, lightVal: 1.00, darkSat: 0.85, darkVal: 0.90,
      skyTopSat: 0.85, skyTopVal: 0.06, skyBottomSat: 0.70, skyBottomVal: 0.22,
      accent: "#C77DFF", pattern: "stars", price: 15000, adUnlock: false
    }
  ];

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function hsvToRgb(h, s, v) {
    h = ((h % 360) + 360) % 360 / 60;
    s = clamp(s, 0, 1);
    v = clamp(v, 0, 1);
    var c = v * s;
    var x = c * (1 - Math.abs((h % 2) - 1));
    var m = v - c;
    var r = 0, g = 0, b = 0;
    if (h < 1) { r = c; g = x; }
    else if (h < 2) { r = x; g = c; }
    else if (h < 3) { g = c; b = x; }
    else if (h < 4) { g = x; b = c; }
    else if (h < 5) { r = x; b = c; }
    else { r = c; b = x; }
    return [
      Math.round((r + m) * 255),
      Math.round((g + m) * 255),
      Math.round((b + m) * 255)
    ];
  }

  function rgba(rgb, a) {
    var alpha = a == null ? 1 : clamp(a, 0, 1);
    return "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + "," + alpha + ")";
  }

  function hexToRgb(hex) {
    hex = String(hex || "#ffffff").replace("#", "");
    if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    var n = parseInt(hex, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function blockRgb(skin, level) {
    var hue = (skin.baseHue + level * skin.hueStep) % 360;
    var bright = level % 2 === 0;
    if (!bright) hue = (hue + 12) % 360;
    return hsvToRgb(hue, bright ? skin.lightSat : skin.darkSat, bright ? skin.lightVal : skin.darkVal);
  }

  function blockCss(skin, level, alpha) {
    return rgba(blockRgb(skin, level), alpha);
  }

  function skyRgb(skin, hue, top) {
    if (top) return hsvToRgb(hue, skin.skyTopSat, skin.skyTopVal);
    return hsvToRgb(hue + 18, skin.skyBottomSat, skin.skyBottomVal);
  }

  function accentRgb(skin) {
    return hexToRgb(skin.accent);
  }

  window.SKYSTACK_SKINS = SKINS;
  window.SKYSTACK_COLOR = {
    clamp: clamp,
    hsvToRgb: hsvToRgb,
    rgba: rgba,
    hexToRgb: hexToRgb,
    blockRgb: blockRgb,
    blockCss: blockCss,
    skyRgb: skyRgb,
    accentRgb: accentRgb
  };
})();
