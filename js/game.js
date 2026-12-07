/* SKYSTACK game engine — Canvas 2D, ported from GameView.java. */
(function () {
  "use strict";

  var R = window.SKYSTACK_RENDER;
  var C = window.SKYSTACK_COLOR;
  var SKINS = window.SKYSTACK_SKINS;
  var rgba = C.rgba;
  var blockRgb = C.blockRgb;

  var MENU = "menu";
  var PLAY = "play";
  var OVER = "over";
  var PAUSED = "paused";

  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function easeOut(x) { var inv = 1 - clamp01(x); return 1 - inv * inv * inv; }
  function rand(a, b) { return a + Math.random() * (b - a); }

  function Block(x, width, level, color, perfect) {
    this.x = x;
    this.width = width;
    this.level = level;
    this.color = color;
    this.perfect = perfect;
  }

  function Particle() {
    this.x = 0; this.y = 0; this.vx = 0; this.vy = 0;
    this.g = 0; this.life = 0; this.maxLife = 1; this.size = 1;
    this.color = "#fff";
  }

  function Debris() {
    this.x = 0; this.y = 0; this.w = 0; this.h = 0;
    this.vx = 0; this.vy = 0; this.rot = 0; this.vr = 0;
    this.life = 0; this.maxLife = 1; this.color = "#fff";
  }

  function FloatText(text, x, y, color) {
    this.text = text;
    this.x = x;
    this.y = y;
    this.color = color;
    this.life = 0.9;
  }

  function Deco() {
    this.x = 0; this.y = 0; this.w = 0;
    this.speed = 0; this.alpha = 0; this.phase = 0; this.color = "#fff";
  }

  function Game(canvas, opts) {
    opts = opts || {};
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.store = opts.store;
    this.callbacks = opts.callbacks || {};
    this.t = opts.t || function (k) { return k; };

    this.state = MENU;
    this.time = 0;
    this.last = 0;
    this.dpr = 1;
    this.w = 0; this.h = 0; this.u = 0; this.fw = 0; this.fx = 0;
    this.bh = 32; this.groundY = 0; this.baseW = 0;

    this.blocks = [];
    this.dust = [];
    this.falling = [];
    this.floats = [];
    this.decos = [];
    this.stars = [];

    this.score = 0; this.combo = 0; this.runBestCombo = 0; this.perfects = 0;
    this.best = this.store ? this.store.data.best : 0;
    this.moving = false; this.mx = 0; this.mw = 0; this.mvx = 0; this.mdir = 1;
    this.cam = 0; this.camTarget = 0;
    this.overT = 0;
    this.flash = 0;
    this.shakeTime = 0; this.shakeDur = 0; this.shakeMag = 0;
    this.ringT = 99; this.ringX = 0; this.ringY = 0;
    this.tapLock = 0;
    this.scorePulse = 0;
    this.comboTimer = 0; this.comboShown = 0;
    this.showHint = false;
    this.skyHue = 200; this.skyTarget = 200; this.skyGrad = null; this.sunGrad = null;
    this.reduceMotion = false;

    this.skinIndex = 0;
    if (this.store) {
      for (var i = 0; i < SKINS.length; i++) {
        if (SKINS[i].id === this.store.data.skin) { this.skinIndex = i; break; }
      }
    }
    this.skin = SKINS[this.skinIndex];
    this.skyHue = this.skin.baseHue;
    this.skyTarget = this.skin.baseHue;

    this._loop = this._loop.bind(this);
    this._onPointer = this._onPointer.bind(this);
    this.canvas.addEventListener("pointerdown", this._onPointer);

    this.resize();
    this.last = 0;
    requestAnimationFrame(this._loop);
  }

  /* ------------------------------------------------------------------ layout */

  Game.prototype.resize = function () {
    var rect = this.canvas.getBoundingClientRect();
    var w = Math.max(1, Math.round(rect.width || window.innerWidth));
    var h = Math.max(1, Math.round(rect.height || window.innerHeight));
    var dpr = Math.min(window.devicePixelRatio || 1, 2);

    var oldFw = this.fw || w;
    var wasRun = this.state === PLAY || this.state === PAUSED || this.state === OVER;

    this.dpr = dpr;
    this.w = w;
    this.h = h;
    this.u = Math.min(w, h);
    this.fw = Math.min(w, 720);
    this.fx = (w - this.fw) * 0.5;
    this.bh = Math.max(20, Math.min(h * 0.052, this.fw * 0.088));
    this.groundY = h * 0.86;
    this.baseW = this.fw * 0.66;

    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);

    if (wasRun && oldFw > 0 && Math.abs(oldFw - this.fw) > 0.5) {
      var sx = this.fw / oldFw;
      for (var i = 0; i < this.blocks.length; i++) {
        this.blocks[i].x *= sx;
        this.blocks[i].width *= sx;
      }
      this.mx *= sx;
      this.mw *= sx;
      this.mvx *= sx;
      this.dust.length = 0;
      this.floats.length = 0;
      this.falling.length = 0;
    }

    if (wasRun) {
      this.groundY = h * 0.86;
      this.camTarget = this.camTargetFor(this.blocks.length ? this.blocks[this.blocks.length - 1].level : 0);
      this.cam = this.camTarget;
    }

    this.buildBackground();
    this.buildDecos();
  };

  Game.prototype.buildBackground = function () {
    var ctx = this.ctx;
    var top = C.skyRgb(this.skin, this.skyHue, true);
    var bottom = C.skyRgb(this.skin, this.skyHue, false);
    var grad = ctx.createLinearGradient(0, 0, 0, this.h);
    grad.addColorStop(0, rgba(top, 1));
    grad.addColorStop(1, rgba(bottom, 1));
    this.skyGrad = grad;

    var sunX = this.w * 0.84;
    var sunY = this.h * 0.13;
    var sun = ctx.createRadialGradient(sunX, sunY, 1, sunX, sunY, Math.max(this.w, this.h) * 0.55);
    sun.addColorStop(0, "rgba(255,255,255,0.16)");
    sun.addColorStop(0.45, "rgba(255,255,255,0.045)");
    sun.addColorStop(1, "rgba(255,255,255,0)");
    this.sunGrad = sun;

    this.stars = [];
    var count = this.reduceMotion ? 24 : 48;
    for (var i = 0; i < count; i++) {
      this.stars.push({
        x: Math.random() * this.w,
        y: Math.random() * this.h * 1.3,
        r: (0.9 + Math.random() * 1.7) * (this.dpr > 1 ? 1 : 0.9),
        a: 0.10 + Math.random() * 0.32
      });
    }
  };

  Game.prototype.buildSky = function () {
    if (this.w <= 0 || this.h <= 0) return;
    var top = C.skyRgb(this.skin, this.skyHue, true);
    var bottom = C.skyRgb(this.skin, this.skyHue, false);
    var grad = this.ctx.createLinearGradient(0, 0, 0, this.h);
    grad.addColorStop(0, rgba(top, 1));
    grad.addColorStop(1, rgba(bottom, 1));
    this.skyGrad = grad;
  };

  Game.prototype.buildDecos = function () {
    this.decos.length = 0;
    var n = 10;
    for (var i = 0; i < n; i++) {
      var q = new Deco();
      q.y = Math.random() * this.h;
      this.placeDeco(q);
      q.speed = this.u * (0.010 + Math.random() * 0.026);
      this.decos.push(q);
    }
  };

  Game.prototype.placeDeco = function (q) {
    q.w = this.u * (0.08 + Math.random() * 0.10);
    var left = Math.random() < 0.5;
    q.x = left ? Math.random() * this.w * 0.20 : this.w - q.w - Math.random() * this.w * 0.20;
    q.color = rgba(blockRgb(this.skin, Math.floor(Math.random() * 18)), 1);
    q.alpha = 0.035 + Math.random() * 0.045;
    q.phase = Math.random() * Math.PI * 2;
  };

  Game.prototype.camTargetFor = function (level) {
    var desiredTop = this.h * 0.46;
    return Math.max(0, level * this.bh - (this.groundY - desiredTop - this.bh));
  };

  Game.prototype.contactY = function (level) {
    return this.groundY - level * this.bh + this.cam;
  };

  Game.prototype.movingTopY = function () {
    if (!this.blocks.length) return 0;
    var lvl = this.blocks[this.blocks.length - 1].level + 1;
    return this.groundY - lvl * this.bh + this.cam - this.bh;
  };

  Game.prototype.perfectTol = function () { return Math.max(8, this.fw * 0.018); };
  Game.prototype.minOverlap = function () { return Math.max(12, this.fw * 0.055); };
  Game.prototype.minX = function () { return -this.mw * 0.25; };
  Game.prototype.maxX = function () { return this.fw - this.mw * 0.75; };

  /* ------------------------------------------------------------------ flow */

  Game.prototype.startRun = function () {
    if (this.w <= 0 || this.h <= 0) return;
    this.state = PLAY;
    this.score = 0;
    this.combo = 0;
    this.runBestCombo = 0;
    this.perfects = 0;
    this.overT = 0;
    this.scorePulse = 0;
    this.comboTimer = 0;
    this.comboShown = 0;
    this.tapLock = 0.06;
    this.flash = 0;
    this.shakeTime = 0;
    this.shakeMag = 0;
    this.ringT = 99;
    this.moving = false;
    this.blocks.length = 0;
    this.dust.length = 0;
    this.falling.length = 0;
    this.floats.length = 0;

    this.cam = 0;
    this.camTarget = 0;
    this.skyHue = this.skin.baseHue;
    this.skyTarget = this.skin.baseHue;
    this.buildSky();

    this.baseW = this.fw * 0.66;
    this.blocks.push(new Block((this.fw - this.baseW) * 0.5, this.baseW, 0, blockRgb(this.skin, 0), false));

    this.store.data.games++;
    this.store.save();
    this.showHint = this.store.data.games <= 3;

    this.spawnNext(Math.random() < 0.5 ? 1 : -1);
    this.emit("sfx", "ui");
    this.emit("runstart");
    this.emit("state", PLAY);
    this.emit("score", 0, 0);
  };

  Game.prototype.spawnNext = function (side) {
    if (!this.blocks.length) return;
    var top = this.blocks[this.blocks.length - 1];
    this.mw = top.width;
    this.mdir = side >= 0 ? 1 : -1;
    var speed = this.fw * (0.32 + Math.min(top.level, 70) * 0.0065);
    speed = Math.min(speed, this.fw * 0.72);
    this.mvx = this.mdir * speed;
    this.mx = this.mdir > 0 ? this.minX() : this.maxX();
    this.moving = true;
  };

  Game.prototype.drop = function () {
    if (this.state !== PLAY || !this.moving || this.tapLock > 0) return false;
    this.tapLock = 0.07;
    this.place();
    return true;
  };

  Game.prototype.place = function () {
    if (!this.moving || this.state !== PLAY || !this.blocks.length) return;

    var top = this.blocks[this.blocks.length - 1];
    var left = Math.max(this.mx, top.x);
    var right = Math.min(this.mx + this.mw, top.x + top.width);
    var overlap = right - left;
    var perfect = Math.abs(this.mx - top.x) <= this.perfectTol();

    if (!perfect && overlap < this.minOverlap()) {
      this.fail();
      return;
    }

    var nx, nw, gain;
    if (perfect) {
      nx = top.x;
      nw = top.width;
      this.combo++;
      if (this.combo > this.runBestCombo) this.runBestCombo = this.combo;
      this.perfects++;
      gain = 1 + Math.min(this.combo, 10);
      this.comboShown = this.combo;
      this.comboTimer = 0.95;

      if (this.combo === 4 || this.combo === 8) {
        var grow = Math.max(12, this.fw * 0.022);
        if (nw < this.baseW - 0.5) {
          var oldWidth = nw;
          nw = Math.min(this.baseW, nw + grow);
          nx -= (nw - oldWidth) * 0.5;
          if (nx < 0) nx = 0;
          if (nx + nw > this.fw) nx = Math.max(0, this.fw - nw);
          var ly = top.level + 1;
          this.floats.push(new FloatText(this.t("wider"), nx + nw * 0.5,
            this.contactY(ly) - this.bh * 1.45, this.skin.accent));
          this.flash = Math.max(this.flash, 0.10);
          this.emit("sfx", "milestone");
        } else {
          this.floats.push(new FloatText(this.t("max_width"), nx + nw * 0.5,
            this.contactY(top.level + 1) - this.bh * 1.45, "rgba(255,255,255,0.68)"));
        }
      }
      this.effectsPerfect(nx, nw, top.level + 1);
    } else {
      nx = left;
      nw = overlap;
      this.combo = 0;
      gain = 1;
      this.addTrimDebris(top, nx, nw, top.level + 1);
      this.effectsNormal(nx, nw, top.level + 1);
    }

    this.score += gain;
    this.scorePulse = 1;
    var nb = new Block(nx, nw, top.level + 1, blockRgb(this.skin, top.level + 1), perfect);
    this.blocks.push(nb);
    this.camTarget = this.camTargetFor(nb.level);
    this.skyTarget = (this.skin.baseHue + nb.level * this.skin.hueStep) % 360;
    if (nb.level % 6 === 0) this.emit("sfx", "milestone");

    this.floats.push(new FloatText("+" + gain, nx + nw * 0.5,
      this.contactY(nb.level) - this.bh * 0.75, perfect ? this.skin.accent : "rgba(255,255,255,0.90)"));

    this.moving = false;
    this.spawnNext(-this.mdir);
    this.emit("score", this.score, this.combo, perfect, gain);
    this.emit("place", { perfect: perfect, combo: this.combo, gain: gain, score: this.score });
  };

  Game.prototype.addTrimDebris = function (top, nx, nw) {
    var level = top.level + 1;
    var bw = this.mw;
    var x, wd;
    if (this.mx < top.x) {
      x = this.mx;
      wd = top.x - this.mx;
    } else {
      x = nx + nw;
      wd = (this.mx + bw) - (nx + nw);
    }
    if (wd < 1) return;
    var vy = -this.h * 0.045;
    var vx = (this.mx < top.x ? -1 : 1) * this.fw * 0.10;
    this.addDebris(x, this.contactY(level) - this.bh, wd, this.bh, vx, vy, blockRgb(this.skin, level));
  };

  Game.prototype.addDebris = function (x, y, w, h, vx, vy, color) {
    var q = new Debris();
    q.x = x; q.y = y; q.w = w; q.h = h;
    q.vx = vx; q.vy = vy; q.color = rgba(color, 1);
    q.rot = 0;
    q.vr = (Math.random() * 2 - 1) * 4.5;
    q.life = q.maxLife = 2.6;
    this.falling.push(q);
  };

  Game.prototype.shake = function (mag, dur) {
    if (this.reduceMotion) return;
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeDur = dur;
    this.shakeTime = dur;
  };

  Game.prototype.effectsNormal = function (nx, nw, level) {
    var cy = this.contactY(level);
    var col = blockRgb(this.skin, level);
    this.spawnDust(nx, cy, "rgba(255,255,255,0.8)", 7, this.fw * 0.10, 1.2);
    this.spawnDust(nx + nw, cy, "rgba(255,255,255,0.8)", 7, this.fw * 0.10, 1.2);
    this.spawnDust(nx + nw * 0.5, cy, rgba(col, 1), 4, this.fw * 0.06, 1);
    this.shake(this.fw * 0.0045, 0.14);
    this.flash = Math.max(this.flash, 0.06);
    this.emit("sfx", "tap", level);
    this.emit("vibrate", 7);
  };

  Game.prototype.effectsPerfect = function (nx, nw, level) {
    var cy = this.contactY(level);
    var count = this.reduceMotion ? 10 : 22;
    for (var i = 0; i < count; i++) {
      var q = new Particle();
      q.x = nx + Math.random() * nw;
      q.y = cy + (Math.random() * 2 - 1) * this.bh * 0.25;
      var ang = Math.random() * Math.PI * 2;
      var sp = this.fw * (0.05 + Math.random() * 0.22);
      q.vx = Math.cos(ang) * sp;
      q.vy = Math.sin(ang) * sp - this.fw * 0.05;
      q.g = this.fw * 0.30;
      q.life = q.maxLife = 0.35 + Math.random() * 0.55;
      q.size = (1.5 + Math.random() * 3.5) * (this.dpr > 1 ? 1 : 0.9);
      q.color = Math.random() < 0.5 ? this.skin.accent : "rgba(255,255,255,1)";
      this.dust.push(q);
    }
    this.ringX = nx + nw * 0.5;
    this.ringY = cy;
    this.ringT = 0;
    this.shake(this.fw * 0.008, 0.22);
    this.flash = Math.max(this.flash, 0.16);
    this.emit("sfx", "perfect", this.combo);
    this.emit("vibrate", 16);
  };

  Game.prototype.spawnDust = function (x, y, color, count, power, up) {
    for (var i = 0; i < count; i++) {
      var q = new Particle();
      q.x = x + (Math.random() * 2 - 1) * this.fw * 0.006;
      q.y = y + (Math.random() * 2 - 1) * this.bh * 0.12;
      q.vx = (Math.random() * 2 - 1) * power;
      q.vy = -(0.2 + Math.random()) * power * 0.9 * up;
      q.g = power * 2.6;
      q.life = q.maxLife = 0.22 + Math.random() * 0.38;
      q.size = (1.2 + Math.random() * 3) * (this.dpr > 1 ? 1 : 0.9);
      q.color = color;
      this.dust.push(q);
    }
    if (this.dust.length > 160) this.dust.splice(0, this.dust.length - 160);
  };

  Game.prototype.fail = function () {
    if (this.state !== PLAY) return;
    if (this.moving) {
      var top = this.blocks[this.blocks.length - 1];
      this.addDebris(this.mx, this.movingTopY(), this.mw, this.bh,
        this.mvx * 0.35, -this.h * 0.03, blockRgb(this.skin, top.level + 1));
    }
    this.moving = false;
    this.state = OVER;
    this.overT = 0;
    this.comboTimer = 0;
    this.tapLock = 0;

    var newRecord = this.score > this.best;
    if (newRecord) this.best = this.score;
    if (this.runBestCombo > this.store.data.streakBest) this.store.data.streakBest = this.runBestCombo;

    var runCoins = 2 + Math.floor(this.score / 3) + this.perfects + Math.floor(this.runBestCombo / 2);
    if (newRecord) runCoins += 5;

    this.store.data.best = this.best;
    this.store.data.streakBest = this.runBestCombo > this.store.data.streakBest
      ? this.runBestCombo : this.store.data.streakBest;
    this.store.data.coins += runCoins;
    this.store.data.lastRun = { score: this.score, combo: this.runBestCombo, time: Date.now() };
    this.store.addScore(this.score, this.runBestCombo);
    this.store.save();

    this.shake(this.fw * 0.012, 0.42);
    this.flash = Math.max(this.flash, 0.10);
    this.emit("sfx", "over");
    this.emit("vibrate", 80);
    this.emit("state", OVER);
    this.emit("runend", {
      score: this.score,
      best: this.best,
      newRecord: newRecord,
      streak: this.runBestCombo,
      coins: runCoins,
      perfects: this.perfects
    });
  };

  Game.prototype.toMenu = function () {
    this.state = MENU;
    this.moving = false;
    this.blocks.length = 0;
    this.dust.length = 0;
    this.falling.length = 0;
    this.floats.length = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.overT = 0;
    this.cam = 0;
    this.camTarget = 0;
    this.skyTarget = this.skin.baseHue;
    if (this.score > this.best) this.best = this.score;
    this.store.save();
    this.emit("state", MENU);
  };

  Game.prototype.pause = function () {
    if (this.state !== PLAY) return false;
    this.state = PAUSED;
    this.emit("state", PAUSED);
    return true;
  };

  Game.prototype.resume = function () {
    if (this.state !== PAUSED) return false;
    this.state = PLAY;
    this.last = 0;
    this.emit("state", PLAY);
    return true;
  };

  Game.prototype.setSkin = function (index) {
    if (index < 0 || index >= SKINS.length) return;
    this.skinIndex = index;
    this.skin = SKINS[index];
    this.skyHue = this.skin.baseHue;
    this.skyTarget = this.skin.baseHue;
    this.buildSky();
    this.buildDecos();
  };

  Game.prototype.setReducedMotion = function (on) {
    this.reduceMotion = !!on;
    if (on) {
      this.shakeTime = 0;
      this.shakeMag = 0;
    }
    this.buildBackground();
  };

  Game.prototype.syncProfile = function () {
    this.best = this.store.data.best;
    for (var i = 0; i < SKINS.length; i++) {
      if (SKINS[i].id === this.store.data.skin) { this.setSkin(i); break; }
    }
  };

  Game.prototype.emit = function (name) {
    var cb = this.callbacks[name];
    if (!cb) return;
    var args = Array.prototype.slice.call(arguments, 1);
    cb.apply(null, args);
  };

  Game.prototype._onPointer = function (event) {
    if (this.state !== PLAY) return;
    if (event.button != null && event.button !== 0) return;
    event.preventDefault();
    this.drop();
  };

  /* ------------------------------------------------------------------ update */

  Game.prototype._loop = function (ts) {
    if (!this.last) this.last = ts;
    var dt = (ts - this.last) / 1000;
    this.last = ts;
    if (!isFinite(dt) || dt < 0) dt = 0;
    if (dt > 0.05) dt = 0.05;
    this.update(dt);
    this.draw();
    requestAnimationFrame(this._loop);
  };

  Game.prototype.update = function (dt) {
    this.time += dt;
    this.tapLock = Math.max(0, this.tapLock - dt);
    this.scorePulse = Math.max(0, this.scorePulse - dt * 3.6);
    this.comboTimer = Math.max(0, this.comboTimer - dt);
    this.flash = Math.max(0, this.flash - dt * 2.7);
    this.ringT += dt;
    this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.shakeTime <= 0) this.shakeMag = 0;

    var da = ((this.skyTarget - this.skyHue + 540) % 360) - 180;
    if (Math.abs(da) > 0.05) {
      this.skyHue = (this.skyHue + da * Math.min(1, dt * 2.2) + 360) % 360;
      if (Math.abs(da) > 1.2) this.buildSky();
    }

    if (this.state === PLAY) {
      if (this.moving) {
        this.mx += this.mvx * dt;
        if (this.mx < this.minX()) {
          this.mx = this.minX();
          this.mvx = Math.abs(this.mvx);
        } else if (this.mx > this.maxX()) {
          this.mx = this.maxX();
          this.mvx = -Math.abs(this.mvx);
        }
        this.mdir = this.mvx >= 0 ? 1 : -1;
      }
      this.cam += (this.camTarget - this.cam) * Math.min(1, dt * 9);
      if (Math.abs(this.camTarget - this.cam) < 0.3) this.cam = this.camTarget;
    } else if (this.state === OVER) {
      this.overT += dt;
      this.cam += (this.camTarget - this.cam) * Math.min(1, dt * 5);
    }

    this.updateEffects(dt);
    this.updateDecos(dt);
  };

  Game.prototype.updateEffects = function (dt) {
    for (var i = this.dust.length - 1; i >= 0; i--) {
      var q = this.dust[i];
      q.life -= dt;
      if (q.life <= 0) { this.dust.splice(i, 1); continue; }
      q.vy += q.g * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
    }
    for (var j = this.falling.length - 1; j >= 0; j--) {
      var d = this.falling[j];
      d.life -= dt;
      if (d.life <= 0 || d.y > this.h + 400) { this.falling.splice(j, 1); continue; }
      d.vy += this.h * 1.15 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rot += d.vr * dt;
    }
    for (var k = this.floats.length - 1; k >= 0; k--) {
      var f = this.floats[k];
      f.life -= dt;
      if (f.life <= 0) { this.floats.splice(k, 1); continue; }
      f.y -= this.h * 0.035 * dt;
    }
  };

  Game.prototype.updateDecos = function (dt) {
    if (this.reduceMotion) return;
    for (var i = 0; i < this.decos.length; i++) {
      var q = this.decos[i];
      q.y -= q.speed * dt;
      if (q.y < -q.w * 0.4) {
        q.y = this.h + q.w * (0.3 + Math.random() * 0.9);
        this.placeDeco(q);
      }
    }
  };

  /* ------------------------------------------------------------------ draw */

  Game.prototype.draw = function () {
    var ctx = this.ctx;
    if (!ctx || this.w <= 0 || this.h <= 0) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);

    this.drawSky(ctx);
    this.drawDecos(ctx);

    if (this.state === PLAY || this.state === PAUSED || this.state === OVER) {
      var sx = 0, sy = 0;
      if (this.shakeTime > 0 && this.shakeDur > 0) {
        var k = this.shakeTime / this.shakeDur;
        var m = this.shakeMag * k * k;
        sx = (Math.random() * 2 - 1) * m;
        sy = (Math.random() * 2 - 1) * m;
      }
      ctx.save();
      ctx.translate(sx, sy);
      ctx.translate(this.fx, 0);
      this.drawWorld(ctx);
      ctx.restore();

      if (this.state === OVER) {
        ctx.fillStyle = "rgba(3,7,15," + Math.min(0.48, this.overT * 1.4) + ")";
        ctx.fillRect(0, 0, this.w, this.h);
      }
    }

    if (this.flash > 0.001) {
      ctx.fillStyle = "rgba(255,255,255," + Math.min(1, this.flash * 1.5) + ")";
      ctx.fillRect(0, 0, this.w, this.h);
    }
  };

  Game.prototype.drawSky = function (ctx) {
    ctx.fillStyle = this.skyGrad || "#0b1020";
    ctx.fillRect(0, 0, this.w, this.h);

    var period = this.h * 1.3;
    for (var i = 0; i < this.stars.length; i++) {
      var s = this.stars[i];
      var yy = s.y - this.cam * 0.08;
      yy = ((yy % period) + period) % period;
      yy -= this.h * 0.08;
      if (yy < -8 || yy > this.h + 8) continue;
      var tw = this.reduceMotion ? 1 : (0.65 + 0.35 * Math.sin(this.time * 1.1 + i * 0.7));
      ctx.fillStyle = "rgba(255,255,255," + clamp01(s.a * tw) + ")";
      ctx.beginPath(); ctx.arc(s.x, yy, s.r, 0, Math.PI * 2); ctx.fill();
    }

    if (this.sunGrad) {
      ctx.fillStyle = this.sunGrad;
      ctx.beginPath(); ctx.arc(this.w * 0.84, this.h * 0.13, Math.max(this.w, this.h) * 0.55, 0, Math.PI * 2); ctx.fill();
    }

    ctx.fillStyle = "rgba(255,255,255,0.03)";
    ctx.beginPath();
    ctx.arc(this.w * 0.14 + Math.sin(this.time * 0.15) * this.w * 0.02, this.h * 0.72, this.w * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.02)";
    ctx.beginPath();
    ctx.arc(this.w * 0.95, this.h * 0.30 + Math.cos(this.time * 0.12) * this.h * 0.02, this.w * 0.26, 0, Math.PI * 2);
    ctx.fill();

    R.drawAmbient(ctx, this.w, this.h, this.skin, this.time, this.cam, this.u);

    /* On wide screens, a very subtle frame helps the play column feel intentional. */
    if (this.fx > 1 && (this.state === PLAY || this.state === PAUSED || this.state === OVER)) {
      var side = Math.min(this.fx, 180);
      var lg = ctx.createLinearGradient(0, 0, side, 0);
      lg.addColorStop(0, "rgba(3,7,15,0.30)");
      lg.addColorStop(1, "rgba(3,7,15,0)");
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, side, this.h);
      var rg = ctx.createLinearGradient(this.w, 0, this.w - side, 0);
      rg.addColorStop(0, "rgba(3,7,15,0.30)");
      rg.addColorStop(1, "rgba(3,7,15,0)");
      ctx.fillStyle = rg;
      ctx.fillRect(this.w - side, 0, side, this.h);
    }
  };

  Game.prototype.drawDecos = function (ctx) {
    for (var i = 0; i < this.decos.length; i++) {
      var q = this.decos[i];
      var x = q.x + Math.sin(this.time * 0.35 + q.phase) * this.w * 0.012;
      var hh = q.w * 0.22;
      ctx.save();
      ctx.globalAlpha = q.alpha;
      R.roundRect(ctx, x, q.y, q.w, hh, hh * 0.22);
      ctx.fillStyle = q.color;
      ctx.fill();
      ctx.globalAlpha = q.alpha * 0.5;
      R.roundRect(ctx, x + hh * 0.2, q.y + hh * 0.15, q.w - hh * 0.4, hh * 0.27, hh * 0.12);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.restore();
    }
  };

  Game.prototype.drawWorld = function (ctx) {
    var fw = this.fw;
    var bh = this.bh;
    var baseBottom = this.groundY + this.cam;

    if (baseBottom < this.h + bh * 2) {
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.beginPath();
      ctx.ellipse(fw * 0.5, baseBottom + bh * 0.16, this.baseW * 0.56, bh * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();

      var pw = this.baseW * 1.16;
      var ph = bh * 0.15;
      R.roundRect(ctx, fw * 0.5 - pw * 0.5, baseBottom - ph * 0.25, pw, ph * 1.1, ph * 0.30);
      ctx.fillStyle = "#0A1326";
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.10)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    for (var i = 0; i < this.blocks.length; i++) {
      var b = this.blocks[i];
      var bottom = this.groundY - b.level * bh + this.cam;
      var top = bottom - bh;
      if (top > this.h + bh || bottom < -bh) continue;
      R.drawBlock(ctx, b.x, top, b.width, bh, this.skin, b.color, {
        alpha: 1,
        perfect: b.perfect
      });
    }

    for (var j = 0; j < this.falling.length; j++) {
      var q = this.falling[j];
      var a = Math.min(1, q.life / 0.4);
      ctx.save();
      ctx.translate(q.x + q.w * 0.5, q.y + q.h * 0.5);
      ctx.rotate(q.rot);
      ctx.globalAlpha = a;
      R.roundRect(ctx, -q.w * 0.5, -q.h * 0.5, q.w, q.h, bh * 0.08);
      ctx.fillStyle = q.color;
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fillRect(-q.w * 0.42, -q.h * 0.5 + bh * 0.08, q.w * 0.84, bh * 0.14);
      ctx.restore();
    }

    if (this.state === PLAY && this.moving && this.blocks.length) {
      var lvl = this.blocks[this.blocks.length - 1].level + 1;
      var mt = this.movingTopY();
      var col = blockRgb(this.skin, lvl);
      for (var k = 3; k >= 1; k--) {
        R.drawBlock(ctx, this.mx - this.mvx * 0.016 * k, mt, this.mw, bh, this.skin, col, {
          alpha: 0.05 * (4 - k)
        });
      }
      R.drawBlock(ctx, this.mx, mt, this.mw, bh, this.skin, col, { alpha: 1 });
    }

    for (var d = 0; d < this.dust.length; d++) {
      var p = this.dust[d];
      var pa = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = pa;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    var pu = Math.min(this.fw, this.h);
    for (var f = 0; f < this.floats.length; f++) {
      var ft = this.floats[f];
      var fa = Math.min(1, ft.life / 0.5);
      ctx.save();
      ctx.globalAlpha = fa;
      ctx.fillStyle = ft.color;
      ctx.font = "900 " + Math.round(pu * 0.045) + 'px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,0.4)";
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 2;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    if (this.ringT < 0.55) {
      var rk = this.ringT / 0.55;
      ctx.strokeStyle = rgba(C.hexToRgb(this.skin.accent), (1 - rk) * 0.8);
      ctx.lineWidth = (1 - rk) * 5 + 1;
      ctx.beginPath();
      ctx.arc(this.ringX, this.ringY, this.fw * 0.02 + rk * this.fw * 0.20, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (this.state === PLAY && this.moving && this.showHint && this.score < 2) {
      var hAlpha = 0.55 + 0.35 * Math.sin(this.time * 4.2);
      var hy = this.movingTopY() - pu * 0.055;
      if (hy > pu * 0.16) {
        ctx.save();
        ctx.globalAlpha = hAlpha;
        ctx.fillStyle = this.skin.accent;
        ctx.font = "700 " + Math.round(pu * 0.025) + 'px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(this.t("tap_game_hint").toUpperCase(), fw * 0.5, hy);
        ctx.restore();
      }
    }
  };

  Game.prototype.getBest = function () { return this.best; };
  Game.prototype.getState = function () { return this.state; };

  window.SKYSTACK_GAME = { Game: Game, MENU: MENU, PLAY: PLAY, OVER: OVER, PAUSED: PAUSED };
})();
