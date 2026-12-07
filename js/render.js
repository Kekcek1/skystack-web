/* Canvas drawing primitives: blocks, 12 surface patterns, skin previews, ambient overlays. */
(function () {
  "use strict";

  var C = window.SKYSTACK_COLOR;
  var rgba = C.rgba;
  var blockRgb = C.blockRgb;

  function roundRect(ctx, x, y, w, h, r) {
    var rr = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, w, h, rr);
      return;
    }
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function alphaColor(hex, a) {
    return rgba(C.hexToRgb(hex), a);
  }

  /* ---------------------------------------------------------------- block patterns */

  function patternPath(ctx, x, y, bw, bh, skin, alpha) {
    var line = Math.max(1, Math.min(bw, bh) * 0.035);
    var ink = 0.42 * alpha;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, bw, bh);
    ctx.clip();

    switch (skin.pattern) {
      case "brick": {
        var row = bh * 0.42;
        ctx.strokeStyle = alphaColor("#000000", 0.38 * alpha);
        ctx.lineWidth = line;
        for (var yy = y + row; yy < y + bh; yy += row) {
          ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + bw, yy); ctx.stroke();
        }
        ctx.strokeStyle = alphaColor("#000000", 0.24 * alpha);
        var rowIndex = 0;
        for (var ry = y; ry < y + bh; ry += row) {
          var offset = (rowIndex % 2 === 0) ? 0 : bw * 0.25;
          for (var xx = x + offset; xx < x + bw; xx += bw * 0.5) {
            ctx.beginPath(); ctx.moveTo(xx, ry); ctx.lineTo(xx, Math.min(y + bh, ry + row)); ctx.stroke();
          }
          rowIndex++;
        }
        ctx.strokeStyle = alphaColor("#ffffff", 0.18 * alpha);
        ctx.beginPath(); ctx.moveTo(x, y + bh * 0.12); ctx.lineTo(x + bw, y + bh * 0.12); ctx.stroke();
        break;
      }

      case "wood": {
        ctx.strokeStyle = alphaColor("#000000", 0.33 * alpha);
        ctx.lineWidth = Math.max(1, line * 0.8);
        for (var k = 0; k < 3; k++) {
          var wy = y + bh * (0.25 + k * 0.24);
          ctx.beginPath();
          ctx.moveTo(x, wy);
          ctx.bezierCurveTo(x + bw * 0.16, wy - bh * 0.10, x + bw * 0.28, wy - bh * 0.10, x + bw * 0.52, wy + bh * 0.02);
          ctx.bezierCurveTo(x + bw * 0.70, wy + bh * 0.10, x + bw * 0.88, wy + bh * 0.02, x + bw, wy - bh * 0.04);
          ctx.stroke();
        }
        ctx.fillStyle = alphaColor("#000000", 0.35 * alpha);
        ctx.beginPath(); ctx.ellipse(x + bw * 0.24, y + bh * 0.48, bh * 0.055, bh * 0.065, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(x + bw * 0.74, y + bh * 0.62, bh * 0.045, bh * 0.052, 0, 0, Math.PI * 2); ctx.fill();
        break;
      }

      case "ivy": {
        ctx.strokeStyle = alphaColor("#3C9A4A", 0.75 * alpha);
        ctx.lineWidth = Math.max(1.5, bh * 0.045);
        ctx.beginPath();
        ctx.moveTo(x + bw * 0.08, y + bh * 0.05);
        ctx.bezierCurveTo(x + bw * 0.20, y + bh * 0.30, x + bw * 0.02, y + bh * 0.62, x + bw * 0.16, y + bh * 0.98);
        ctx.stroke();
        for (var l = 0; l < 5; l++) {
          var lx = x + bw * (0.10 + (l % 2) * 0.07);
          var ly = y + bh * (0.14 + l * 0.17);
          ctx.fillStyle = alphaColor(l % 2 === 0 ? "#74C69D" : "#2D6A4F", 0.80 * alpha);
          ctx.beginPath(); ctx.ellipse(lx, ly, bh * 0.075, bh * 0.038, -0.35, 0, Math.PI * 2); ctx.fill();
        }
        break;
      }

      case "sun": {
        var sx = x + bw * 0.82;
        var sy = y + bh * 0.28;
        ctx.fillStyle = alphaColor("#FFD166", 0.70 * alpha);
        ctx.beginPath(); ctx.arc(sx, sy, bh * 0.14, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = alphaColor("#FFB703", 0.55 * alpha);
        ctx.lineWidth = Math.max(1, bh * 0.03);
        for (var s = 0; s < 5; s++) {
          var ang = Math.PI * (0.15 + s * 0.17);
          ctx.beginPath();
          ctx.moveTo(sx + Math.cos(ang) * bh * 0.20, sy + Math.sin(ang) * bh * 0.20);
          ctx.lineTo(sx + Math.cos(ang) * bh * 0.34, sy + Math.sin(ang) * bh * 0.34);
          ctx.stroke();
        }
        break;
      }

      case "neon": {
        ctx.strokeStyle = alphaColor("#00E5FF", 0.42 * alpha);
        ctx.lineWidth = Math.max(1, line * 0.8);
        for (var nx = x + bw * 0.18; nx < x + bw; nx += bw * 0.18) {
          ctx.beginPath(); ctx.moveTo(nx, y + bh * 0.09); ctx.lineTo(nx, y + bh * 0.91); ctx.stroke();
        }
        ctx.beginPath(); ctx.moveTo(x, y + bh * 0.50); ctx.lineTo(x + bw, y + bh * 0.50); ctx.stroke();
        ctx.strokeStyle = alphaColor("#ffffff", 0.55 * alpha);
        ctx.beginPath(); ctx.moveTo(x + bw * 0.08, y + bh * 0.18); ctx.lineTo(x + bw * 0.38, y + bh * 0.18); ctx.stroke();
        break;
      }

      case "wave": {
        ctx.strokeStyle = alphaColor("#BDE0FE", 0.50 * alpha);
        ctx.lineWidth = Math.max(1.2, bh * 0.035);
        for (var wv = 0; wv < 2; wv++) {
          var yy2 = y + bh * (0.35 + wv * 0.28);
          ctx.beginPath();
          ctx.moveTo(x, yy2);
          ctx.bezierCurveTo(x + bw * 0.22, yy2 - bh * 0.18, x + bw * 0.38, yy2 + bh * 0.18, x + bw * 0.58, yy2);
          ctx.bezierCurveTo(x + bw * 0.76, yy2 - bh * 0.15, x + bw * 0.90, yy2 + bh * 0.10, x + bw, yy2);
          ctx.stroke();
        }
        break;
      }

      case "dots": {
        ctx.fillStyle = alphaColor("#FFF0F3", 0.55 * alpha);
        for (var drow = 0; drow < 2; drow++) {
          for (var dcol = 0; dcol < 5; dcol++) {
            var dx = x + bw * (0.12 + dcol * 0.19 + (drow % 2) * 0.06);
            var dy = y + bh * (0.34 + drow * 0.34);
            ctx.beginPath(); ctx.arc(dx, dy, bh * 0.055, 0, Math.PI * 2); ctx.fill();
          }
        }
        break;
      }

      case "metal": {
        ctx.strokeStyle = alphaColor("#000000", 0.46 * alpha);
        ctx.lineWidth = Math.max(1, line * 0.7);
        for (var mx = x + bw * 0.20; mx < x + bw; mx += bw * 0.20) {
          ctx.beginPath(); ctx.moveTo(mx, y + bh * 0.10); ctx.lineTo(mx - bw * 0.10, y + bh * 0.90); ctx.stroke();
        }
        ctx.fillStyle = alphaColor("#ffffff", 0.55 * alpha);
        var rr = bh * 0.055;
        [[0.08, 0.18], [0.92, 0.18], [0.08, 0.82], [0.92, 0.82]].forEach(function (p) {
          ctx.beginPath(); ctx.arc(x + bw * p[0], y + bh * p[1], rr, 0, Math.PI * 2); ctx.fill();
        });
        break;
      }

      case "lava": {
        ctx.strokeStyle = alphaColor("#FFB703", 0.85 * alpha);
        ctx.lineWidth = Math.max(1.5, bh * 0.05);
        ctx.beginPath();
        ctx.moveTo(x + bw * 0.05, y + bh * 0.25);
        ctx.lineTo(x + bw * 0.24, y + bh * 0.48);
        ctx.lineTo(x + bw * 0.12, y + bh * 0.72);
        ctx.lineTo(x + bw * 0.34, y + bh * 0.90);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x + bw * 0.58, y + bh * 0.10);
        ctx.lineTo(x + bw * 0.48, y + bh * 0.42);
        ctx.lineTo(x + bw * 0.72, y + bh * 0.58);
        ctx.lineTo(x + bw * 0.62, y + bh * 0.92);
        ctx.stroke();
        ctx.strokeStyle = alphaColor("#FF5D00", 0.55 * alpha);
        ctx.lineWidth = Math.max(1, line * 0.7);
        ctx.beginPath(); ctx.moveTo(x + bw * 0.72, y + bh * 0.18); ctx.lineTo(x + bw * 0.90, y + bh * 0.36); ctx.stroke();
        break;
      }

      case "ice": {
        ctx.strokeStyle = alphaColor("#ffffff", 0.45 * alpha);
        ctx.lineWidth = Math.max(1, line * 0.75);
        var ix = x + bw * 0.42;
        var iy = y + bh * 0.55;
        ctx.beginPath(); ctx.moveTo(x + bw * 0.18, y + bh * 0.10); ctx.lineTo(ix, iy); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ix, iy); ctx.lineTo(x + bw * 0.20, y + bh * 0.92); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ix, iy); ctx.lineTo(x + bw * 0.78, y + bh * 0.25); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ix, iy); ctx.lineTo(x + bw * 0.82, y + bh * 0.80); ctx.stroke();
        break;
      }

      case "stars": {
        ctx.fillStyle = alphaColor("#ffffff", 0.72 * alpha);
        for (var st = 0; st < 6; st++) {
          var stx = x + bw * (0.12 + ((st * 37) % 76) * 0.01);
          var sty = y + bh * (0.22 + ((st * 53) % 56) * 0.01);
          var stR = bh * (0.025 + (st % 3) * 0.015);
          ctx.beginPath(); ctx.arc(stx, sty, stR, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = alphaColor("#C77DFF", 0.55 * alpha);
        ctx.beginPath(); ctx.arc(x + bw * 0.70, y + bh * 0.42, bh * 0.035, 0, Math.PI * 2); ctx.fill();
        break;
      }

      default: break;
    }
    ctx.restore();
  }

  /* ---------------------------------------------------------------- block */

  function drawBlock(ctx, x, yTop, bw, bh, skin, color, opts) {
    if (!(bw > 0.4) || !(bh > 0.4)) return;
    opts = opts || {};
    var alpha = opts.alpha == null ? 1 : opts.alpha;
    if (alpha <= 0.002) return;
    var rad = Math.min(bh * 0.10, 7);
    var accent = opts.accent || skin.accent;
    var col = typeof color === "string" ? color : rgba(color, alpha);

    ctx.save();
    ctx.globalAlpha = alpha;

    roundRect(ctx, x, yTop, bw, bh, rad);
    ctx.fillStyle = col;
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,0.18)";
    roundRect(ctx, x + rad * 0.5, yTop + rad * 0.35, Math.max(0, bw - rad), bh * 0.19, rad * 0.6);
    ctx.fill();

    ctx.fillStyle = "rgba(0,0,0,0.14)";
    ctx.fillRect(x, yTop + bh * 0.87, bw, bh * 0.13);

    if (skin.pattern && skin.pattern !== "none") {
      patternPath(ctx, x, yTop, bw, bh, skin, alpha);
    }

    if (opts.perfect) {
      roundRect(ctx, x, yTop, bw, bh, rad);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.2;
      ctx.globalAlpha = alpha * 0.78;
      ctx.stroke();
    }

    ctx.restore();
  }

  /* ---------------------------------------------------------------- preview */

  function drawSkinPreview(canvas, skin) {
    if (!canvas || !skin) return;
    var rect = canvas.getBoundingClientRect();
    var cssW = Math.max(1, rect.width || canvas.width || 300);
    var cssH = Math.max(1, rect.height || canvas.height || 120);
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    var ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    var top = C.skyRgb(skin, skin.baseHue, true);
    var bottom = C.skyRgb(skin, skin.baseHue, false);
    var grad = ctx.createLinearGradient(0, 0, 0, cssH);
    grad.addColorStop(0, rgba(top, 0.95));
    grad.addColorStop(1, rgba(bottom, 0.95));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cssW, cssH);

    var sun = ctx.createRadialGradient(cssW * 0.82, cssH * 0.16, 1, cssW * 0.82, cssH * 0.16, cssW * 0.55);
    sun.addColorStop(0, "rgba(255,255,255,0.17)");
    sun.addColorStop(0.55, "rgba(255,255,255,0.04)");
    sun.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, cssW, cssH);

    /* tiny ambient stars */
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    for (var i = 0; i < 9; i++) {
      var sx = ((i * 43) % 97) / 97 * cssW;
      var sy = ((i * 67) % 61) / 61 * cssH * 0.62;
      ctx.beginPath(); ctx.arc(sx, sy, 0.7 + (i % 3) * 0.5, 0, Math.PI * 2); ctx.fill();
    }

    var bars = 4;
    var barH = Math.max(9, Math.min(cssH * 0.115, 22));
    var maxW = cssW * 0.62;
    var baseY = cssH * 0.82;
    ctx.fillStyle = "rgba(0,0,0,0.24)";
    ctx.beginPath();
    ctx.ellipse(cssW * 0.5, baseY + 2, maxW * 0.48, barH * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();

    for (var k = 0; k < bars; k++) {
      var bw = maxW * (1 - k * 0.12);
      var by = baseY - k * barH * 1.34 - barH;
      var bx = cssW * 0.5 - bw * 0.5;
      drawBlock(ctx, bx, by, bw, barH, skin, blockRgb(skin, k * 2), { alpha: 1 });
    }

    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.fillRect(0, 0, cssW, 1);
  }

  /* ---------------------------------------------------------------- full-screen ambient */

  function drawAmbient(ctx, w, h, skin, time, cam, u) {
    if (!skin || !skin.pattern || skin.pattern === "none") return;
    cam = cam || 0;
    u = u || Math.min(w, h);
    ctx.save();
    ctx.lineCap = "round";

    switch (skin.pattern) {
      case "brick": {
        var step = u * 0.055;
        ctx.strokeStyle = "rgba(255,255,255,0.045)";
        ctx.lineWidth = 1;
        for (var y = ((h * 0.30 + cam * 0.05) % step + step) % step; y < h; y += step) {
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        }
        ctx.strokeStyle = "rgba(255,255,255,0.03)";
        for (var yy = 0; yy < h; yy += step * 2) {
          for (var xx = -(step * 2) + ((Math.floor(yy / step) % 2) * step); xx < w; xx += step * 2) {
            ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx, yy + step); ctx.stroke();
          }
        }
        break;
      }
      case "wood": {
        ctx.strokeStyle = "rgba(255,255,255,0.05)";
        ctx.lineWidth = 1.2;
        for (var wk = 0; wk < 8; wk++) {
          var wy = (wk * h * 0.13 + cam * 0.03) % h;
          ctx.beginPath(); ctx.moveTo(0, wy); ctx.lineTo(w, wy + u * 0.012); ctx.stroke();
        }
        break;
      }
      case "ivy": {
        ctx.strokeStyle = "rgba(45,106,79,0.35)";
        ctx.lineWidth = Math.max(2, u * 0.0045);
        ctx.beginPath();
        ctx.moveTo(u * 0.04, -h * 0.05);
        ctx.bezierCurveTo(u * 0.20, h * 0.25, -u * 0.02, h * 0.55, u * 0.14, h * 1.05);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(w - u * 0.04, -h * 0.05);
        ctx.bezierCurveTo(w - u * 0.22, h * 0.20, w + u * 0.02, h * 0.60, w - u * 0.12, h * 1.05);
        ctx.stroke();
        ctx.fillStyle = "rgba(116,198,157,0.17)";
        for (var lk = 0; lk < 7; lk++) {
          var ly = h * (0.10 + lk * 0.13);
          ctx.beginPath(); ctx.ellipse(u * 0.055, ly, u * 0.045, u * 0.017, 0.2, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(w - u * 0.055, ly + h * 0.035, u * 0.045, u * 0.017, -0.2, 0, Math.PI * 2); ctx.fill();
        }
        break;
      }
      case "sun": {
        ctx.strokeStyle = "rgba(255,209,102,0.08)";
        ctx.lineWidth = 1.2;
        for (var sk = 0; sk < 4; sk++) {
          var sy = h * (0.18 + sk * 0.09) + cam * 0.02;
          ctx.beginPath(); ctx.moveTo(w * 0.55, sy); ctx.lineTo(w, sy + h * 0.03); ctx.stroke();
        }
        break;
      }
      case "neon": {
        ctx.strokeStyle = "rgba(0,229,255,0.035)";
        ctx.lineWidth = 1;
        for (var nx = 0; nx < w; nx += u * 0.15) {
          ctx.beginPath(); ctx.moveTo(nx, 0); ctx.lineTo(nx, h); ctx.stroke();
        }
        for (var ny = ((cam * 0.05) % (u * 0.15) + u * 0.15) % (u * 0.15); ny < h; ny += u * 0.15) {
          ctx.beginPath(); ctx.moveTo(0, ny); ctx.lineTo(w, ny); ctx.stroke();
        }
        break;
      }
      case "wave": {
        ctx.strokeStyle = "rgba(76,201,240,0.10)";
        ctx.lineWidth = Math.max(1.5, u * 0.002);
        for (var wvk = 0; wvk < 3; wvk++) {
          var wy2 = h * (0.72 + wvk * 0.08);
          ctx.beginPath();
          ctx.moveTo(0, wy2);
          for (var wx = 0; wx < w; wx += u * 0.15) {
            ctx.quadraticCurveTo(wx + u * 0.075, wy2 - u * 0.025, wx + u * 0.15, wy2);
          }
          ctx.stroke();
        }
        break;
      }
      case "dots": {
        ctx.fillStyle = "rgba(255,255,255,0.07)";
        for (var drow = 0; drow < 8; drow++) {
          for (var dcol = 0; dcol < 5; dcol++) {
            var dx = (dcol + 0.5) * w / 5;
            var dy = (drow + 0.5) * h / 8 + cam * 0.02;
            ctx.beginPath(); ctx.arc(dx, dy, u * 0.008, 0, Math.PI * 2); ctx.fill();
          }
        }
        break;
      }
      case "metal": {
        ctx.strokeStyle = "rgba(255,255,255,0.045)";
        ctx.lineWidth = 1;
        for (var mx2 = 0; mx2 < w; mx2 += u * 0.22) {
          ctx.beginPath(); ctx.moveTo(mx2, 0); ctx.lineTo(mx2, h); ctx.stroke();
        }
        break;
      }
      case "lava": {
        ctx.fillStyle = "rgba(255,93,0,0.10)";
        ctx.beginPath(); ctx.arc(w * 0.5, h * 1.02, w * 0.45, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(255,183,3,0.16)";
        ctx.lineWidth = Math.max(1, u * 0.0025);
        for (var lk2 = 0; lk2 < 4; lk2++) {
          var lx2 = w * (0.18 + lk2 * 0.22);
          ctx.beginPath();
          ctx.moveTo(lx2, h * 0.88);
          ctx.lineTo(lx2 + u * 0.03, h * 0.95);
          ctx.lineTo(lx2 - u * 0.02, h * 1.02);
          ctx.stroke();
        }
        break;
      }
      case "ice": {
        ctx.strokeStyle = "rgba(189,224,254,0.10)";
        ctx.lineWidth = 1.3;
        for (var ik = 0; ik < 5; ik++) {
          var ix2 = w * (0.10 + ik * 0.20);
          ctx.beginPath(); ctx.moveTo(ix2, 0); ctx.lineTo(ix2 + u * 0.10, h); ctx.stroke();
        }
        break;
      }
      case "stars": {
        ctx.fillStyle = "rgba(255,255,255,0.13)";
        for (var st2 = 0; st2 < 9; st2++) {
          var stx2 = w * (0.08 + ((st2 * 41) % 88) * 0.01);
          var sty2 = h * (0.05 + ((st2 * 67) % 88) * 0.01) + cam * 0.05;
          var sr = u * (0.004 + (st2 % 3) * 0.003) * (1 + 0.12 * Math.sin(time * 1.3 + st2));
          ctx.beginPath(); ctx.arc(stx2, sty2, sr, 0, Math.PI * 2); ctx.fill();
        }
        break;
      }
      default: break;
    }
    ctx.restore();
  }

  window.SKYSTACK_RENDER = {
    roundRect: roundRect,
    drawBlock: drawBlock,
    drawBlockPattern: patternPath,
    drawSkinPreview: drawSkinPreview,
    drawAmbient: drawAmbient
  };
})();
