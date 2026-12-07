/* UI controller: screens, profile, skins, leaderboards, settings, run flow. */
(function () {
  "use strict";

  var I = window.SKYSTACK_I18N;
  var C = window.SKYSTACK_COLOR;
  var SKINS = window.SKYSTACK_SKINS;
  var R = window.SKYSTACK_RENDER;
  var Store = window.SKYSTACK_STORE.Store;
  var Sound = window.SKYSTACK_SOUND.Sound;
  var AdManager = window.SKYSTACK_ADS.AdManager;
  var RemoteBoard = window.SKYSTACK_REMOTE.RemoteBoard;
  var Game = window.SKYSTACK_GAME.Game;

  function $(id) { return document.getElementById(id); }
  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function pad2(n) { return n < 10 ? "0" + n : String(n); }

  function App() {
    var self = this;
    this.store = new Store();
    this.lang = I.resolve(this.store.data.lang);
    this.sound = new Sound(this.store.data.sound);
    this.remote = new RemoteBoard((window.SKYSTACK_CONFIG && window.SKYSTACK_CONFIG.globalApi) || "auto");

    this.screen = "menu";
    this.activeTab = "local";
    this.lastResult = null;
    this.coinsDoubled = false;
    this.skinDialogIndex = -1;
    this.openModals = [];
    this.installEvent = null;
    this.globalCache = null;
    this.globalLoading = false;
    this.hintTimer = null;
    this.comboTimer = null;
    this.resizeTimer = null;
    this._glowRaf = 0;

    this.el = {};
    [
      "app", "scene", "screens", "btn-back", "brand-home", "btn-sound", "btn-fullscreen",
      "coin-pill", "coin-value", "screen-menu", "screen-skins", "screen-leaders", "screen-over",
      "menu-best", "menu-streak", "menu-games", "menu-hint", "skins-count", "leaders-count",
      "menu-last-score", "menu-last-meta", "last-run", "btn-play", "btn-skins", "btn-leaders",
      "btn-howto", "btn-settings", "skin-grid", "skins-coins", "leaders-best", "board-subtitle",
      "tab-local", "tab-global", "tabs", "board-local", "board-global", "local-rows", "local-empty",
      "global-rows", "global-loading", "global-disconnected", "global-empty", "global-error",
      "global-total", "btn-global-retry", "btn-board-play", "btn-empty-play", "hud", "hud-score",
      "hud-best", "combo-badge", "combo-text", "btn-pause", "game-hint", "over-score", "over-best",
      "over-streak", "over-coins", "over-coins-label", "over-record", "over-global", "btn-double",
      "btn-retry", "btn-over-menu", "over-card", "pause-overlay", "pause-score", "btn-resume",
      "btn-restart", "btn-pause-menu", "modal-skin", "skin-dialog-canvas", "skin-dialog-badge",
      "skin-dialog-title", "skin-dialog-desc", "skin-dialog-price", "btn-skin-ad", "btn-skin-coins",
      "skin-dialog-panel", "modal-settings", "set-sound", "set-vib", "set-motion", "set-lang",
      "set-fullscreen", "set-install", "install-row", "btn-reset", "modal-howto", "ad-overlay",
      "ad-progress-bar", "ad-countdown", "btn-ad-claim", "btn-ad-close", "toast-region",
      "confetti-layer", "btn-install-menu"
    ].forEach(function (id) { self.el[id] = $(id); });
    this.el.skinGrid = $("skin-grid");
    this.el.toastRegion = $("toast-region");
    this.el.confetti = $("confetti-layer");

    this.numberFmt = new Intl.NumberFormat(this.lang === "ru" ? "ru-RU" : "en-US");

    this.ads = new AdManager({
      overlay: this.el["ad-overlay"],
      bar: this.el["ad-progress-bar"],
      countdown: this.el["ad-countdown"],
      claim: this.el["btn-ad-claim"],
      close: this.el["btn-ad-close"],
      t: function (key, params) { return self.t(key, params); }
    });

    this.game = new Game(this.el.scene, {
      store: this.store,
      t: function (key) { return self.t(key); },
      callbacks: {
        state: function (state) { self.onGameState(state); },
        score: function (score, combo, perfect, gain) { self.onScore(score, combo, perfect, gain); },
        runstart: function () { self.onRunStart(); },
        runend: function (result) { self.onRunEnd(result); },
        sfx: function (name, arg) { self.playSfx(name, arg); },
        vibrate: function (ms) { self.vibrate(ms); }
      }
    });

    this.bind();
    this.applyLanguage(true);
    this.applyTheme();
    this.applyMotion();
    this.applySettingsUI();
    this.refreshMenu();
    this.refreshCoins();
    this.updateGameHint();
    this.showScreen("menu");

    this.remote.probe();
    this.registerServiceWorker();
    this.bindInstall();

    window.SKYSTACK_APP_INSTANCE = this;
  }

  /* ------------------------------------------------------------------ text/format */

  App.prototype.t = function (key, params) {
    return I.t(this.lang, key, params);
  };

  App.prototype.fmt = function (n) {
    return this.numberFmt.format(Math.round(Number(n) || 0));
  };

  App.prototype.coinsWord = function (n) {
    return I.coinsWord(n, this.lang);
  };

  App.prototype.date = function (ts) {
    if (!ts) return "";
    var d = new Date(ts);
    if (isNaN(d.getTime())) return "";
    return pad2(d.getDate()) + "." + pad2(d.getMonth() + 1);
  };

  App.prototype.canvasFont = function (weight, size) {
    return weight + " " + Math.round(size) + 'px "Segoe UI", system-ui, -apple-system, sans-serif';
  };

  /* ------------------------------------------------------------------ boot bindings */

  App.prototype.bind = function () {
    var self = this;
    var el = this.el;

    function on(id, ev, fn) {
      var node = $(id);
      if (node) node.addEventListener(ev, fn);
    }

    on("btn-play", "click", function () { self.startRun(); });
    on("btn-retry", "click", function () { self.startRun(); });
    on("btn-board-play", "click", function () { self.startRun(); });
    on("btn-empty-play", "click", function () { self.startRun(); });
    on("btn-skins", "click", function () { self.openSkins(); });
    on("btn-leaders", "click", function () { self.openLeaders(); });
    on("btn-howto", "click", function () { self.openModal("howto"); self.sound.ui(); });
    on("btn-settings", "click", function () { self.openSettings(); });
    on("brand-home", "click", function (e) { e.preventDefault(); self.goMenu(); });
    on("btn-back", "click", function () { self.goBack(); });
    on("btn-sound", "click", function () { self.toggleSound(); });
    on("btn-fullscreen", "click", function () { self.toggleFullscreen(); });
    on("btn-pause", "click", function () { self.pauseGame(); });
    on("btn-resume", "click", function () { self.resumeGame(); });
    on("btn-restart", "click", function () { self.startRun(); });
    on("btn-pause-menu", "click", function () { self.goMenu(); });
    on("btn-over-menu", "click", function () { self.goMenu(); });
    on("btn-double", "click", function () { self.doubleCoins(); });
    on("tab-local", "click", function () { self.setTab("local"); });
    on("tab-global", "click", function () { self.setTab("global"); });
    on("btn-global-retry", "click", function () { self.globalCache = null; self.loadGlobal(true); });
    on("btn-skin-ad", "click", function () { self.unlockSkinWithAd(); });
    on("btn-skin-coins", "click", function () { self.unlockSkinWithCoins(); });
    on("set-sound", "click", function () { self.toggleSound(); });
    on("set-vib", "click", function () { self.toggleVib(); });
    on("set-motion", "click", function () { self.toggleMotion(); });
    on("set-fullscreen", "click", function () { self.toggleFullscreen(); });
    on("set-install", "click", function () { self.promptInstall(); });
    on("btn-install-menu", "click", function () { self.promptInstall(); });
    on("btn-reset", "click", function () { self.resetProgress(); });

    if (el["set-lang"]) {
      el["set-lang"].addEventListener("click", function (e) {
        var b = e.target.closest("button[data-lang]");
        if (!b) return;
        self.setLanguage(b.getAttribute("data-lang"));
      });
    }

    if (el.skinGrid) {
      el.skinGrid.addEventListener("click", function (e) {
        var card = e.target.closest(".skin-card");
        if (!card) return;
        self.onSkinCard(Number(card.getAttribute("data-index")));
      });
    }

    document.querySelectorAll("[data-close]").forEach(function (node) {
      node.addEventListener("click", function () { self.closeModal(node.getAttribute("data-close")); });
    });

    document.addEventListener("keydown", function (e) { self.onKeyDown(e); });
    document.addEventListener("pointerdown", function () { self.sound.unlock(); }, { capture: true, once: true });
    document.addEventListener("pointerdown", function () { self.sound.unlock(); }, { capture: true });

    window.addEventListener("resize", function () { self.scheduleResize(); });
    window.addEventListener("orientationchange", function () { setTimeout(function () { self.scheduleResize(); }, 250); });
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", function () { self.scheduleResize(); });
    }

    document.addEventListener("visibilitychange", function () {
      if (document.hidden && self.game.getState() === "play") self.pauseGame();
    });

    document.addEventListener("fullscreenchange", function () { self.updateFullscreenUI(); self.scheduleResize(); });

    window.addEventListener("online", function () { if (self.screen !== "play") self.toast(self.t("online")); });
    window.addEventListener("offline", function () { self.toast(self.t("offline"), "warn"); });

    if (window.matchMedia) {
      var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
      var handler = function () { self.applyMotion(); };
      if (reduce.addEventListener) reduce.addEventListener("change", handler);
      else if (reduce.addListener) reduce.addListener(handler);
    }

    window.addEventListener("pointermove", function (e) {
      if (!window.matchMedia || !window.matchMedia("(pointer: fine)").matches) return;
      if (self._glowRaf) return;
      self._glowRaf = requestAnimationFrame(function () {
        self._glowRaf = 0;
        var x = (e.clientX / window.innerWidth) * 100;
        var y = (e.clientY / window.innerHeight) * 100;
        self.el.app.style.setProperty("--px", x.toFixed(1) + "%");
        self.el.app.style.setProperty("--py", y.toFixed(1) + "%");
      });
    }, { passive: true });

    if (el.scene) {
      el.scene.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    }

    document.addEventListener("gesturestart", function (e) {
      if (self.screen === "play") e.preventDefault();
    });
  };

  App.prototype.registerServiceWorker = function () {
    if (!("serviceWorker" in navigator) || location.protocol === "file:") return;
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  };

  App.prototype.bindInstall = function () {
    var self = this;
    window.addEventListener("beforeinstallprompt", function (e) {
      e.preventDefault();
      self.installEvent = e;
      self.showInstallUI(true);
    });
    window.addEventListener("appinstalled", function () {
      self.installEvent = null;
      self.showInstallUI(false);
      self.toast(self.t("install_hint"));
    });
    var standalone = window.matchMedia && window.matchMedia("(display-mode: standalone)").matches;
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (standalone) {
      self.showInstallUI(false);
    } else if (ios && location.protocol !== "file:") {
      /* iOS never fires beforeinstallprompt; show the Share instructions instead. */
      self.showInstallUI(true);
    }
  };

  App.prototype.showInstallUI = function (show) {
    if (this.el["btn-install-menu"]) this.el["btn-install-menu"].hidden = !show;
    if (this.el["install-row"]) this.el["install-row"].hidden = !show;
  };

  App.prototype.promptInstall = function () {
    var self = this;
    if (this.installEvent) {
      this.installEvent.prompt();
      this.installEvent.userChoice.then(function () {
        self.installEvent = null;
        self.showInstallUI(false);
      }).catch(function () {
        self.installEvent = null;
        self.showInstallUI(false);
      });
      return;
    }
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (ios) {
      this.toast(this.t("ios_install_hint"), "warn");
      return;
    }
    this.toast(this.t("install_unavailable"), "warn");
  };

  /* ------------------------------------------------------------------ language */

  App.prototype.applyLanguage = function (initial) {
    this.lang = I.resolve(this.store.data.lang);
    this.numberFmt = new Intl.NumberFormat(this.lang === "ru" ? "ru-RU" : "en-US");
    document.documentElement.lang = this.lang;
    document.title = this.t("page_title");

    document.querySelectorAll("[data-i18n]").forEach(function (node) {
      var key = node.getAttribute("data-i18n");
      node.textContent = I.t(document.documentElement.lang, key);
    });

    this.updateAriaLabels();
    this.applySettingsUI();

    if (!initial) {
      this.refreshMenu();
      this.refreshCoins();
      this.updateGameHint();
      if (this.screen === "skins") this.renderSkins();
      if (this.screen === "leaders") this.refreshLeaders();
      if (this.skinDialogIndex >= 0) this.fillSkinDialog(this.skinDialogIndex);
      if (this.lastResult) this.renderOverTexts(this.lastResult);
    }
  };

  App.prototype.updateAriaLabels = function () {
    var t = this.t.bind(this);
    if (this.el["btn-back"]) this.el["btn-back"].setAttribute("aria-label", t("back"));
    if (this.el["btn-sound"]) this.el["btn-sound"].setAttribute("aria-label", t("sound"));
    if (this.el["btn-fullscreen"]) this.el["btn-fullscreen"].setAttribute("aria-label", t("fullscreen"));
    if (this.el["btn-pause"]) this.el["btn-pause"].setAttribute("aria-label", t("pause"));
    document.querySelectorAll(".modal__close").forEach(function (node) {
      node.setAttribute("aria-label", t("close"));
    });
    if (this.el["btn-ad-close"]) this.el["btn-ad-close"].setAttribute("aria-label", t("close"));
    if (this.el["coin-pill"]) this.el["coin-pill"].setAttribute("title", t("coins"));
    if (this.el["set-lang"]) this.el["set-lang"].setAttribute("aria-label", t("language"));
    if (this.el.tabs) this.el.tabs.setAttribute("aria-label", t("board_type"));
    if (this.el["brand-home"]) this.el["brand-home"].setAttribute("aria-label", "SKYSTACK — " + t("menu"));
    if (this.el.scene) this.el.scene.setAttribute("aria-label", this.lang === "ru" ? "Игровое поле SKYSTACK" : "SKYSTACK game field");
  };

  App.prototype.setLanguage = function (setting) {
    if (setting !== "auto" && setting !== "ru" && setting !== "en") return;
    this.store.data.lang = setting;
    this.store.save();
    this.sound.ui();
    this.applyLanguage();
  };

  /* ------------------------------------------------------------------ theme/settings */

  App.prototype.currentSkinIndex = function () {
    for (var i = 0; i < SKINS.length; i++) {
      if (SKINS[i].id === this.store.data.skin) return i;
    }
    return 0;
  };

  App.prototype.applyTheme = function () {
    var index = this.currentSkinIndex();
    var skin = SKINS[index];
    var root = document.documentElement;
    var rgb = C.accentRgb(skin);
    var top = C.skyRgb(skin, skin.baseHue, true);
    root.style.setProperty("--accent", skin.accent);
    root.style.setProperty("--accent-rgb", rgb[0] + ", " + rgb[1] + ", " + rgb[2]);
    root.style.setProperty("--accent-soft", "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ",0.16)");
    root.style.setProperty("--sky-a", C.rgba(top, 1));
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", "rgb(" + top[0] + "," + top[1] + "," + top[2] + ")");
    if (this.game) this.game.setSkin(index);
  };

  App.prototype.applyMotion = function () {
    var media = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var reduce = this.store.data.reduceMotion || media;
    document.documentElement.classList.toggle("reduce-motion", !!reduce);
    if (this.game) this.game.setReducedMotion(!!reduce);
  };

  App.prototype.applySettingsUI = function () {
    var d = this.store.data;
    function sw(node, on) {
      if (!node) return;
      node.setAttribute("aria-checked", on ? "true" : "false");
    }
    sw(this.el["set-sound"], d.sound);
    sw(this.el["set-vib"], d.vib);
    sw(this.el["set-motion"], d.reduceMotion);
    if (this.el["btn-sound"]) this.el["btn-sound"].setAttribute("aria-pressed", d.sound ? "true" : "false");

    if (this.el["set-lang"]) {
      this.el["set-lang"].querySelectorAll("button[data-lang]").forEach(function (b) {
        b.classList.toggle("is-active", b.getAttribute("data-lang") === d.lang);
      });
    }
    this.updateFullscreenUI();
  };

  App.prototype.updateFullscreenUI = function () {
    var on = !!document.fullscreenElement;
    var label = this.t(on ? "disable" : "enable");
    if (this.el["set-fullscreen"]) this.el["set-fullscreen"].textContent = label;
    if (this.el["btn-fullscreen"]) {
      this.el["btn-fullscreen"].setAttribute("aria-pressed", on ? "true" : "false");
    }
  };

  App.prototype.toggleSound = function () {
    var on = !this.store.data.sound;
    this.store.data.sound = on;
    this.store.save();
    this.sound.setEnabled(on);
    this.applySettingsUI();
    if (on) this.toast(this.t("sound"));
  };

  App.prototype.toggleVib = function () {
    this.store.data.vib = !this.store.data.vib;
    this.store.save();
    this.applySettingsUI();
    this.vibrate(18);
    this.sound.ui();
  };

  App.prototype.toggleMotion = function () {
    this.store.data.reduceMotion = !this.store.data.reduceMotion;
    this.store.save();
    this.applyMotion();
    this.applySettingsUI();
    this.sound.ui();
  };

  App.prototype.toggleFullscreen = function () {
    var self = this;
    var doc = document;
    var target = document.documentElement;
    try {
      if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
        var p = target.requestFullscreen ? target.requestFullscreen({ navigationUI: "hide" }) : null;
        if (p && p.catch) {
          p.catch(function () { self.toast(self.t("fullscreen_unavailable"), "warn"); });
        } else if (!target.requestFullscreen) {
          this.toast(this.t("fullscreen_unavailable"), "warn");
        }
      } else {
        var exit = doc.exitFullscreen || doc.webkitExitFullscreen;
        if (exit) exit.call(doc);
      }
    } catch (err) {
      this.toast(this.t("fullscreen_unavailable"), "warn");
    }
    setTimeout(function () { self.scheduleResize(); }, 300);
  };

  App.prototype.resetProgress = function () {
    if (!window.confirm(this.t("reset_confirm"))) return;
    this.store.reset();
    this.sound.setEnabled(this.store.data.sound);
    this.game.syncProfile();
    this.lastResult = null;
    this.coinsDoubled = false;
    this.applyTheme();
    this.applyLanguage();
    this.applyMotion();
    this.applySettingsUI();
    this.refreshMenu();
    this.refreshCoins();
    this.renderSkins();
    this.closeModal("settings");
    this.game.toMenu();
    this.showScreen("menu");
    this.toast(this.t("reset_done"));
    this.sound.ui();
  };

  /* ------------------------------------------------------------------ navigation */

  App.prototype.showScreen = function (name) {
    var map = {
      menu: this.el["screen-menu"],
      skins: this.el["screen-skins"],
      leaders: this.el["screen-leaders"],
      over: this.el["screen-over"]
    };
    this.screen = name;
    this.el.app.setAttribute("data-screen", name === "play" ? "play" : name);
    Object.keys(map).forEach(function (key) {
      if (map[key]) map[key].classList.toggle("is-active", key === name);
    });
    if (this.el.hud) this.el.hud.setAttribute("aria-hidden", name === "play" ? "false" : "true");
    if (this.el["btn-back"]) this.el["btn-back"].hidden = !(name === "skins" || name === "leaders");
    if (this.el.screens) this.el.screens.scrollTop = 0;

    if (name === "menu") {
      this.refreshMenu();
      this.refreshCoins();
    } else if (name === "skins") {
      this.refreshCoins();
      this.renderSkins();
    } else if (name === "leaders") {
      this.refreshLeaders();
    }
  };

  App.prototype.enterPlay = function () {
    this.closeAllModals();
    this.hidePauseOverlay();
    if (this.el.screens) this.el.screens.scrollTop = 0;
    if (this.el.hud) this.el.hud.setAttribute("aria-hidden", "false");
    this.el.app.setAttribute("data-screen", "play");
    this.screen = "play";
    ["screen-menu", "screen-skins", "screen-leaders", "screen-over"].forEach(function (id) {
      var node = $(id);
      if (node) node.classList.remove("is-active");
    });
    if (this.el["btn-back"]) this.el["btn-back"].hidden = true;
    if (this.el["hud-score"]) this.el["hud-score"].textContent = "0";
    if (this.el["hud-best"]) this.el["hud-best"].textContent = this.fmt(this.store.data.best);
    if (this.el["combo-badge"]) {
      this.el["combo-badge"].hidden = true;
      this.el["combo-badge"].classList.remove("is-visible");
    }
    if (this.el["game-hint"]) this.el["game-hint"].classList.remove("is-hidden");
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    this.refreshCoins();
    this.showGameHint(4200);
  };

  App.prototype.goMenu = function () {
    this.closeAllModals();
    this.hidePauseOverlay();
    this.game.toMenu();
    this.showScreen("menu");
    this.sound.ui();
  };

  App.prototype.goBack = function () {
    if (this.openModals.length) {
      this.closeModal(this.openModals[this.openModals.length - 1]);
      return;
    }
    if (this.el["pause-overlay"] && this.el["pause-overlay"].classList.contains("is-open")) {
      this.resumeGame();
      return;
    }
    if (this.screen === "play") {
      this.pauseGame();
      return;
    }
    if (this.screen === "skins" || this.screen === "leaders" || this.screen === "over") {
      this.goMenu();
    }
  };

  App.prototype.openSkins = function () {
    this.game.toMenu();
    this.showScreen("skins");
    this.sound.ui();
  };

  App.prototype.openLeaders = function () {
    this.game.toMenu();
    this.activeTab = "local";
    this.showScreen("leaders");
    this.sound.ui();
  };

  /* ------------------------------------------------------------------ game flow */

  App.prototype.startRun = function () {
    this.sound.unlock();
    this.closeAllModals();
    this.hidePauseOverlay();
    this.lastResult = null;
    this.coinsDoubled = false;
    this.game.startRun();
  };

  App.prototype.onRunStart = function () {
    this.enterPlay();
  };

  App.prototype.onScore = function (score, combo, perfect) {
    if (this.el["hud-score"]) {
      this.el["hud-score"].textContent = this.fmt(score);
      this.el["hud-score"].classList.remove("is-pulse");
      void this.el["hud-score"].offsetWidth;
      this.el["hud-score"].classList.add("is-pulse");
    }
    if (this.el["hud-best"]) this.el["hud-best"].textContent = this.fmt(Math.max(this.store.data.best, score));
    if (this.el["combo-badge"]) {
      if (perfect && combo > 0) {
        if (this.el["combo-text"]) {
          this.el["combo-text"].textContent = this.t("perfect") + (combo > 1 ? "  ×" + combo : "");
        }
        this.el["combo-badge"].hidden = false;
        this.el["combo-badge"].classList.add("is-visible");
        var self = this;
        clearTimeout(this.comboTimer);
        this.comboTimer = setTimeout(function () {
          if (!self.el["combo-badge"]) return;
          self.el["combo-badge"].classList.remove("is-visible");
        }, 950);
        setTimeout(function () {
          if (self.el["combo-badge"] && !self.el["combo-badge"].classList.contains("is-visible")) {
            self.el["combo-badge"].hidden = true;
          }
        }, 1180);
      } else {
        this.el["combo-badge"].classList.remove("is-visible");
        this.el["combo-badge"].hidden = true;
      }
    }
  };

  App.prototype.onRunEnd = function (result) {
    this.lastResult = result;
    this.coinsDoubled = false;
    this.refreshCoins();
    this.renderOver(result);
    this.showScreen("over");
    if (result.newRecord) {
      var self = this;
      setTimeout(function () { self.celebrate(); }, 220);
    }
    this.submitScore(result);
  };

  App.prototype.renderOver = function (result) {
    var reduced = document.documentElement.classList.contains("reduce-motion");
    if (this.el["over-score"]) {
      if (reduced) {
        this.el["over-score"].textContent = this.fmt(result.score);
      } else {
        this.el["over-score"].textContent = "0";
        this.animateNumber(this.el["over-score"], result.score, 650);
      }
    }
    if (this.el["over-best"]) this.el["over-best"].textContent = this.fmt(result.best);
    if (this.el["over-streak"]) this.el["over-streak"].textContent = "×" + result.streak;
    if (this.el["over-record"]) this.el["over-record"].hidden = !result.newRecord;
    if (this.el["over-global"]) {
      this.el["over-global"].hidden = true;
      this.el["over-global"].textContent = "";
    }
    if (this.el["over-coins"]) this.el["over-coins"].textContent = "+" + this.fmt(result.coins);
    if (this.el["over-coins-label"]) this.el["over-coins-label"].textContent = this.coinsWord(result.coins);
    this.setDoubleState(false);
  };

  App.prototype.renderOverTexts = function (result) {
    if (!result) return;
    if (this.el["over-best"]) this.el["over-best"].textContent = this.fmt(result.best);
    if (this.el["over-coins"]) this.el["over-coins"].textContent = "+" + this.fmt(this.coinsDoubled ? result.coins * 2 : result.coins);
    if (this.el["over-coins-label"]) this.el["over-coins-label"].textContent = this.coinsWord(this.coinsDoubled ? result.coins * 2 : result.coins);
    this.setDoubleState(this.coinsDoubled);
    if (this.el["over-record"]) this.el["over-record"].hidden = !result.newRecord;
    if (this.el["over-streak"]) this.el["over-streak"].textContent = "×" + result.streak;
  };

  App.prototype.setDoubleState = function (done) {
    var btn = this.el["btn-double"];
    if (!btn) return;
    var main = btn.querySelector("[data-i18n='double_coins']");
    var sub = btn.querySelector("[data-i18n='double_coins_hint']");
    var use = btn.querySelector("use");
    if (done) {
      btn.classList.add("is-done");
      if (main) main.textContent = this.t("double_done");
      if (sub && this.lastResult) sub.textContent = this.t("coins_doubled", { n: this.fmt(this.lastResult.coins) });
      if (use) use.setAttribute("href", "#i-check");
    } else {
      btn.classList.remove("is-done");
      if (main) main.textContent = this.t("double_coins");
      if (sub) sub.textContent = this.t("double_coins_hint");
      if (use) use.setAttribute("href", "#i-play");
    }
  };

  App.prototype.doubleCoins = function () {
    var self = this;
    if (!this.lastResult) return;
    if (this.coinsDoubled) {
      this.toast(this.t("double_done"));
      return;
    }
    this.sound.unlock();
    this.ads.showRewarded().then(function (rewarded) {
      if (!rewarded) {
        self.toast(self.t("ad_cancelled"), "warn");
        return;
      }
      self.store.data.coins += self.lastResult.coins;
      self.store.save();
      self.coinsDoubled = true;
      self.refreshCoins();
      if (self.el["over-coins"]) self.el["over-coins"].textContent = "+" + self.fmt(self.lastResult.coins * 2);
      if (self.el["over-coins-label"]) self.el["over-coins-label"].textContent = self.coinsWord(self.lastResult.coins * 2);
      self.setDoubleState(true);
      self.playSfx("coin");
      self.toast(self.t("coins_doubled", { n: self.fmt(self.lastResult.coins) }));
      self.celebrate(0.35);
    });
  };

  App.prototype.pauseGame = function () {
    if (this.game.pause()) {
      this.showPauseOverlay();
    }
  };

  App.prototype.showPauseOverlay = function () {
    var el = this.el["pause-overlay"];
    if (!el) return;
    if (this.el["pause-score"]) this.el["pause-score"].textContent = this.fmt(this.game.score || 0);
    el.classList.add("is-open");
    el.setAttribute("aria-hidden", "false");
    var btn = this.el["btn-resume"];
    if (btn) setTimeout(function () { btn.focus({ preventScroll: true }); }, 60);
  };

  App.prototype.hidePauseOverlay = function () {
    var el = this.el["pause-overlay"];
    if (!el) return;
    el.classList.remove("is-open");
    el.setAttribute("aria-hidden", "true");
  };

  App.prototype.resumeGame = function () {
    this.hidePauseOverlay();
    if (this.game.getState() === "paused") this.game.resume();
    this.el.app.setAttribute("data-screen", "play");
    this.screen = "play";
    if (this.el.hud) this.el.hud.setAttribute("aria-hidden", "false");
  };

  App.prototype.onGameState = function (state) {
    if (state === "paused") this.showPauseOverlay();
    else if (state === "play") this.hidePauseOverlay();
  };

  App.prototype.submitScore = function (result) {
    var self = this;
    if (!result || result.score <= 0 || !this.remote.url) return;
    this.remote.probe().then(function (ok) {
      if (!ok) return null;
      return self.remote.submit(self.store.data.name, result.score);
    }).then(function (json) {
      if (!json) return;
      self.globalCache = null;
      if (self.lastResult === result && self.el["over-global"] && json.rank) {
        self.el["over-global"].hidden = false;
        self.el["over-global"].textContent = self.t("global_rank", { rank: json.rank });
      }
    }).catch(function () {});
  };

  App.prototype.vibrate = function (ms) {
    if (!this.store.data.vib) return;
    try {
      if (navigator.vibrate) navigator.vibrate(ms);
    } catch (err) {}
  };

  App.prototype.playSfx = function (name, arg) {
    if (!this.sound.enabled) return;
    switch (name) {
      case "tap": this.sound.tap(arg); break;
      case "perfect": this.sound.perfect(arg); break;
      case "over": this.sound.over(); break;
      case "milestone": this.sound.milestone(); break;
      case "coin": this.sound.coin(); break;
      case "unlock": this.sound.unlock(); break;
      default: this.sound.ui();
    }
  };

  /* ------------------------------------------------------------------ HUD hint */

  App.prototype.updateGameHint = function () {
    if (!this.el["game-hint"]) return;
    var touch = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    if (!touch && window.innerWidth <= 820) touch = true;
    if (!touch && ("ontouchstart" in window || navigator.maxTouchPoints > 0)) touch = true;
    this.el["game-hint"].textContent = touch ? this.t("game_hint_touch") : this.t("game_hint_keys");
  };

  App.prototype.showGameHint = function (duration) {
    var node = this.el["game-hint"];
    if (!node) return;
    node.classList.remove("is-hidden");
    clearTimeout(this.hintTimer);
    this.hintTimer = setTimeout(function () { node.classList.add("is-hidden"); }, duration || 4000);
  };

  /* ------------------------------------------------------------------ menu */

  App.prototype.refreshCoins = function () {
    var value = this.fmt(this.store.data.coins);
    if (this.el["coin-value"]) this.el["coin-value"].textContent = value;
    if (this.el["skins-coins"]) this.el["skins-coins"].textContent = value;
  };

  App.prototype.refreshMenu = function () {
    var d = this.store.data;
    if (this.el["menu-best"]) this.el["menu-best"].textContent = this.fmt(d.best);
    if (this.el["menu-streak"]) this.el["menu-streak"].textContent = this.fmt(d.streakBest);
    if (this.el["menu-games"]) this.el["menu-games"].textContent = this.fmt(d.games);
    if (this.el["skins-count"]) {
      this.el["skins-count"].textContent = this.t("skins_count", { n: this.store.unlockedCount(), total: SKINS.length });
    }
    if (this.el["leaders-count"]) this.el["leaders-count"].textContent = this.t("top10");
    if (this.el["leaders-best"]) this.el["leaders-best"].textContent = this.fmt(d.best);

    var last = d.lastRun;
    if (last && this.el["menu-last-score"]) {
      this.el["menu-last-score"].textContent = this.fmt(last.score);
      this.el["menu-last-meta"].textContent = this.date(last.time) + (last.combo > 0 ? "  ·  ×" + last.combo : "");
      if (this.el["last-run"]) this.el["last-run"].classList.remove("is-empty");
    } else if (this.el["menu-last-score"]) {
      this.el["menu-last-score"].textContent = "—";
      this.el["menu-last-meta"].textContent = this.t("last_run_empty");
      if (this.el["last-run"]) this.el["last-run"].classList.add("is-empty");
    }

    if (this.el["menu-hint"]) {
      this.el["menu-hint"].textContent = d.games > 0 && d.best > 0
        ? this.t("menu_hint_after", { n: this.fmt(d.best) })
        : this.t("first_run");
    }
    this.refreshCoins();
  };

  /* ------------------------------------------------------------------ skins */

  App.prototype.renderSkins = function () {
    var self = this;
    var grid = this.el.skinGrid;
    if (!grid) return;
    var coins = this.store.data.coins;
    var selected = this.store.data.skin;

    grid.innerHTML = SKINS.map(function (skin, i) {
      var unlocked = self.store.isUnlocked(skin.id);
      var isSelected = skin.id === selected;
      var badge = "";
      if (!unlocked) {
        badge = skin.adUnlock
          ? '<span class="skin-card__badge skin-card__badge--ad">' + self.t("ad_badge") + "</span>"
          : '<span class="skin-card__badge skin-card__badge--coin"><span class="coin-dot" aria-hidden="true"></span></span>';
      }
      var status = isSelected ? self.t("selected") : (unlocked ? self.t("select") : self.t("locked"));
      var foot;
      if (isSelected) {
        foot = '<span class="skin-card__lock">' + self.t("selected") + "</span>";
      } else if (unlocked) {
        foot = '<span class="skin-card__lock">' + self.t("select") + "</span>";
      } else {
        foot = '<span class="coin-dot" aria-hidden="true"></span><b>' + self.fmt(skin.price) + "</b>" +
          '<span class="skin-card__lock">' + self.t("locked") + "</span>";
      }
      var cls = "skin-card" + (isSelected ? " is-selected" : "") + (unlocked ? "" : " is-locked");
      return '<button type="button" class="' + cls + '" data-index="' + i + '" style="--i:' + i + '" ' +
        'aria-label="' + escapeHtml(self.t(skin.nameKey) + " — " + status) + '">' +
        '<span class="skin-card__preview"><canvas aria-hidden="true"></canvas>' + badge + "</span>" +
        '<span class="skin-card__body">' +
          '<span class="skin-card__title"><b>' + escapeHtml(self.t(skin.nameKey)) + '</b></span>' +
          '<span class="skin-card__desc">' + escapeHtml(self.t(skin.descKey)) + "</span>" +
          '<span class="skin-card__foot">' + foot + "</span>" +
        "</span></button>";
    }).join("");

    if (this.el["skins-coins"]) this.el["skins-coins"].textContent = this.fmt(coins);
    requestAnimationFrame(function () { self.redrawSkinPreviews(); });
  };

  App.prototype.redrawSkinPreviews = function () {
    if (!this.el.skinGrid) return;
    this.el.skinGrid.querySelectorAll(".skin-card").forEach(function (card) {
      var index = Number(card.getAttribute("data-index"));
      var canvas = card.querySelector("canvas");
      if (canvas && SKINS[index]) R.drawSkinPreview(canvas, SKINS[index]);
    });
  };

  App.prototype.onSkinCard = function (index) {
    var skin = SKINS[index];
    if (!skin) return;
    if (this.store.isUnlocked(skin.id)) {
      if (this.store.data.skin === skin.id) {
        this.sound.ui();
        return;
      }
      this.store.setSkin(skin.id);
      this.game.setSkin(index);
      this.applyTheme();
      this.renderSkins();
      this.refreshMenu();
      this.playSfx("ui");
      this.toast(this.t("skin_selected"));
    } else {
      this.openSkinDialog(index);
    }
  };

  App.prototype.openSkinDialog = function (index) {
    this.skinDialogIndex = index;
    this.fillSkinDialog(index);
    this.openModal("skin");
    this.playSfx("ui");
    var self = this;
    requestAnimationFrame(function () {
      if (self.el["skin-dialog-canvas"] && SKINS[self.skinDialogIndex]) {
        R.drawSkinPreview(self.el["skin-dialog-canvas"], SKINS[self.skinDialogIndex]);
      }
    });
  };

  App.prototype.fillSkinDialog = function (index) {
    var skin = SKINS[index];
    if (!skin) return;
    var unlocked = this.store.isUnlocked(skin.id);
    if (this.el["skin-dialog-title"]) {
      this.el["skin-dialog-title"].textContent = this.t("skin_confirm_title", { name: this.t(skin.nameKey).toUpperCase() });
    }
    if (this.el["skin-dialog-desc"]) this.el["skin-dialog-desc"].textContent = this.t(skin.descKey);
    if (this.el["skin-dialog-price"]) {
      this.el["skin-dialog-price"].textContent = skin.adUnlock
        ? this.t("or_for_coins", { n: this.fmt(skin.price) })
        : this.t("skin_price", { n: this.fmt(skin.price) });
    }
    if (this.el["skin-dialog-badge"]) {
      this.el["skin-dialog-badge"].textContent = skin.adUnlock ? this.t("ad_badge") : this.t("coins_only");
    }
    if (this.el["btn-skin-ad"]) this.el["btn-skin-ad"].hidden = !skin.adUnlock || unlocked;
    if (this.el["btn-skin-coins"]) {
      this.el["btn-skin-coins"].textContent = this.t("skin_price", { n: this.fmt(skin.price) });
      var enough = this.store.data.coins >= skin.price;
      this.el["btn-skin-coins"].classList.toggle("is-disabled", !enough);
      this.el["btn-skin-coins"].setAttribute("aria-disabled", enough ? "false" : "true");
    }
    var canvas = this.el["skin-dialog-canvas"];
    if (canvas) {
      requestAnimationFrame(function () { R.drawSkinPreview(canvas, SKINS[index]); });
    }
  };

  App.prototype.unlockSkinWithCoins = function () {
    var index = this.skinDialogIndex;
    var skin = SKINS[index];
    if (!skin) return;
    if (this.store.data.coins < skin.price) {
      this.toast(this.t("not_enough_coins"), "warn");
      this.playSfx("over");
      var panel = this.el["skin-dialog-panel"];
      if (panel) {
        panel.classList.remove("shake");
        void panel.offsetWidth;
        panel.classList.add("shake");
      }
      return;
    }
    this.store.data.coins -= skin.price;
    this.store.unlock(skin.id);
    this.store.setSkin(skin.id);
    this.game.setSkin(index);
    this.applyTheme();
    this.closeModal("skin");
    this.refreshCoins();
    this.refreshMenu();
    this.renderSkins();
    this.toast(this.t("skin_unlocked"));
    this.playSfx("unlock");
    this.celebrate();
  };

  App.prototype.unlockSkinWithAd = function () {
    var self = this;
    var index = this.skinDialogIndex;
    var skin = SKINS[index];
    if (!skin || this.store.isUnlocked(skin.id)) return;
    this.sound.unlock();
    this.ads.showRewarded().then(function (rewarded) {
      if (!rewarded) {
        self.toast(self.t("ad_cancelled"), "warn");
        return;
      }
      self.store.unlock(skin.id);
      self.store.setSkin(skin.id);
      self.game.setSkin(index);
      self.applyTheme();
      self.closeModal("skin");
      self.refreshCoins();
      self.refreshMenu();
      self.renderSkins();
      self.toast(self.t("skin_unlocked"));
      self.playSfx("unlock");
      self.celebrate();
    });
  };

  /* ------------------------------------------------------------------ leaderboard */

  App.prototype.setTab = function (tab) {
    this.activeTab = tab === "global" ? "global" : "local";
    if (this.el.tabs) this.el.tabs.setAttribute("data-active", this.activeTab);
    if (this.el["tab-local"]) {
      this.el["tab-local"].classList.toggle("is-active", this.activeTab === "local");
      this.el["tab-local"].setAttribute("aria-selected", this.activeTab === "local" ? "true" : "false");
    }
    if (this.el["tab-global"]) {
      this.el["tab-global"].classList.toggle("is-active", this.activeTab === "global");
      this.el["tab-global"].setAttribute("aria-selected", this.activeTab === "global" ? "true" : "false");
    }
    if (this.el["board-local"]) this.el["board-local"].hidden = this.activeTab !== "local";
    if (this.el["board-global"]) this.el["board-global"].hidden = this.activeTab !== "global";
    this.refreshBoardSubtitle();
    if (this.el["global-total"]) this.el["global-total"].textContent = "";
    this.sound.ui();
    if (this.activeTab === "global") {
      if (this.globalCache) this.renderGlobal(this.globalCache);
      else this.loadGlobal(false);
    } else {
      this.renderLocal();
    }
  };

  App.prototype.refreshBoardSubtitle = function () {
    if (!this.el["board-subtitle"]) return;
    this.el["board-subtitle"].textContent = this.activeTab === "global"
      ? this.t("global_leaderboard")
      : this.t("local_leaderboard");
  };

  App.prototype.refreshLeaders = function () {
    this.refreshBoardSubtitle();
    if (this.el.tabs) this.el.tabs.setAttribute("data-active", this.activeTab);
    if (this.el["tab-local"]) {
      this.el["tab-local"].classList.toggle("is-active", this.activeTab === "local");
      this.el["tab-local"].setAttribute("aria-selected", this.activeTab === "local" ? "true" : "false");
    }
    if (this.el["tab-global"]) {
      this.el["tab-global"].classList.toggle("is-active", this.activeTab === "global");
      this.el["tab-global"].setAttribute("aria-selected", this.activeTab === "global" ? "true" : "false");
    }
    if (this.el["leaders-best"]) this.el["leaders-best"].textContent = this.fmt(this.store.data.best);
    if (this.activeTab === "global") {
      if (this.el["board-local"]) this.el["board-local"].hidden = true;
      if (this.el["board-global"]) this.el["board-global"].hidden = false;
      if (this.globalCache) this.renderGlobal(this.globalCache);
      else if (!this.globalLoading) this.loadGlobal(false);
    } else {
      if (this.el["board-local"]) this.el["board-local"].hidden = false;
      if (this.el["board-global"]) this.el["board-global"].hidden = true;
      if (this.el["global-total"]) this.el["global-total"].textContent = "";
      this.renderLocal();
    }
  };

  App.prototype.renderLocal = function () {
    if (!this.el["local-rows"]) return;
    var board = this.store.data.board || [];
    if (!board.length) {
      this.el["local-rows"].innerHTML = "";
      if (this.el["local-empty"]) this.el["local-empty"].hidden = false;
      return;
    }
    if (this.el["local-empty"]) this.el["local-empty"].hidden = true;
    var self = this;
    this.el["local-rows"].innerHTML = board.map(function (entry, i) {
      var meta = self.date(entry.time);
      if (entry.combo > 0) meta += (meta ? "  ·  " : "") + "×" + entry.combo;
      return '<li class="board-row" style="--i:' + i + '">' +
        '<span class="board-row__rank">#' + (i + 1) + "</span>" +
        '<span class="board-row__who"><b>' + escapeHtml(self.t("you")) + "</b><small>" + escapeHtml(meta) + "</small></span>" +
        '<span class="board-row__score">' + self.fmt(entry.score) + "</span></li>";
    }).join("");
  };

  App.prototype.showGlobalView = function (which) {
    var map = {
      loading: "global-loading",
      rows: "global-rows",
      disconnected: "global-disconnected",
      empty: "global-empty",
      error: "global-error"
    };
    var self = this;
    Object.keys(map).forEach(function (key) {
      var node = self.el[map[key]];
      if (node) node.hidden = key !== which;
    });
  };

  App.prototype.loadGlobal = function (force) {
    var self = this;
    if (this.globalLoading) return;
    if (!this.remote.url) {
      this.showGlobalView("disconnected");
      if (this.el["global-total"]) this.el["global-total"].textContent = "";
      return;
    }
    this.globalLoading = true;
    this.showGlobalView("loading");
    if (force) this.remote.available = null;
    this.remote.probe().then(function (ok) {
      if (!ok) {
        self.globalLoading = false;
        self.showGlobalView("disconnected");
        if (self.el["global-total"]) self.el["global-total"].textContent = "";
        return null;
      }
      return self.remote.top(10).then(function (data) {
        self.globalLoading = false;
        self.globalCache = data;
        self.renderGlobal(data);
        return data;
      }).catch(function () {
        self.globalLoading = false;
        self.showGlobalView("error");
      });
    }).catch(function () {
      self.globalLoading = false;
      self.showGlobalView("error");
    });
  };

  App.prototype.renderGlobal = function (data) {
    if (!this.el["global-rows"]) return;
    if (!data || !Array.isArray(data.entries)) {
      this.showGlobalView("error");
      return;
    }
    if (this.el["global-total"]) {
      this.el["global-total"].textContent = data.total != null
        ? this.t("global_total", { n: this.fmt(data.total) }) : "";
    }
    if (!data.entries.length) {
      this.el["global-rows"].innerHTML = "";
      this.showGlobalView("empty");
      return;
    }
    var self = this;
    this.el["global-rows"].innerHTML = data.entries.map(function (entry, i) {
      var rank = entry.rank || (i + 1);
      var name = entry.name || "SKY-000000";
      var mine = name === self.store.data.name;
      return '<li class="board-row' + (mine ? " is-you" : "") + '" style="--i:' + i + '">' +
        '<span class="board-row__rank">#' + rank + "</span>" +
        '<span class="board-row__who"><b>' + escapeHtml(name) + "</b>" +
          "<small>" + (mine ? escapeHtml(self.t("you")) : "") + "</small></span>" +
        '<span class="board-row__score">' + self.fmt(entry.score) + "</span></li>";
    }).join("");
    this.showGlobalView("rows");
  };

  /* ------------------------------------------------------------------ modals */

  App.prototype.modalElement = function (name) {
    return this.el[name === "skin" ? "modal-skin" : name === "settings" ? "modal-settings" : "modal-howto"];
  };

  App.prototype.openModal = function (name) {
    var node = this.modalElement(name);
    if (!node) return;
    this.openModals = this.openModals.filter(function (n) { return n !== name; });
    this.openModals.push(name);
    node.classList.add("is-open");
    node.setAttribute("aria-hidden", "false");
    node._prevFocus = document.activeElement;
    setTimeout(function () {
      var panel = node.querySelector(".modal__panel");
      if (!panel) return;
      var first = panel.querySelector("button:not([disabled]), a[href], input, select, textarea");
      if (first) first.focus({ preventScroll: true });
    }, 80);
  };

  App.prototype.closeModal = function (name) {
    var node = this.modalElement(name);
    if (!node) return;
    node.classList.remove("is-open");
    node.setAttribute("aria-hidden", "true");
    this.openModals = this.openModals.filter(function (n) { return n !== name; });
    if (!this.openModals.length && node._prevFocus && node._prevFocus.focus) {
      try { node._prevFocus.focus({ preventScroll: true }); } catch (err) {}
    }
    if (name === "skin") this.skinDialogIndex = -1;
  };

  App.prototype.closeAllModals = function () {
    var self = this;
    ["skin", "settings", "howto"].forEach(function (name) { self.closeModal(name); });
  };

  App.prototype.openSettings = function () {
    this.applySettingsUI();
    this.openModal("settings");
    this.sound.ui();
  };

  App.prototype.onKeyDown = function (e) {
    if (this.ads.active) return;

    if (this.openModals.length) {
      var name = this.openModals[this.openModals.length - 1];
      var node = this.modalElement(name);
      if (e.key === "Escape") {
        e.preventDefault();
        this.closeModal(name);
        return;
      }
      if (e.key === "Tab" && node) {
        this.trapFocus(e, node);
      }
      return;
    }

    var pauseOpen = this.el["pause-overlay"] && this.el["pause-overlay"].classList.contains("is-open");
    var active = document.activeElement;
    var formFocused = active && /^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(active.tagName);

    if (e.key === "Escape") {
      e.preventDefault();
      if (pauseOpen) this.resumeGame();
      else this.goBack();
      return;
    }

    if (e.code === "KeyP") {
      if (this.screen === "play") { e.preventDefault(); this.pauseGame(); }
      else if (pauseOpen) { e.preventDefault(); this.resumeGame(); }
      return;
    }

    if (e.code === "KeyM") {
      this.toggleSound();
      return;
    }

    if (e.code === "Space" || e.code === "Enter") {
      if (this.screen === "play") {
        e.preventDefault();
        this.game.drop();
        return;
      }
      if (pauseOpen) {
        e.preventDefault();
        this.resumeGame();
        return;
      }
      if (!formFocused && (this.screen === "menu" || this.screen === "over")) {
        e.preventDefault();
        this.startRun();
      }
    }
  };

  App.prototype.trapFocus = function (e, root) {
    var nodes = Array.prototype.slice.call(root.querySelectorAll(
      'button:not([disabled]), a[href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'
    )).filter(function (node) { return node.offsetParent !== null; });
    if (!nodes.length) return;
    var first = nodes[0];
    var last = nodes[nodes.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  /* ------------------------------------------------------------------ feedback */

  App.prototype.toast = function (text, kind) {
    if (!text || !this.el.toastRegion) return;
    var node = document.createElement("div");
    node.className = "toast" + (kind === "warn" ? " toast--warn" : "");
    node.textContent = text;
    this.el.toastRegion.appendChild(node);
    var children = this.el.toastRegion.children;
    while (children.length > 3) this.el.toastRegion.removeChild(children[0]);
    setTimeout(function () {
      node.classList.add("is-out");
      setTimeout(function () {
        if (node.parentNode) node.parentNode.removeChild(node);
      }, 280);
    }, 2600);
  };

  App.prototype.celebrate = function (strength) {
    if (document.documentElement.classList.contains("reduce-motion")) return;
    var layer = this.el.confetti;
    if (!layer) return;
    var colors = [getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#ffd166",
      "#ffd166", "#ffffff", "#4cc9f0", "#ff8fab"];
    var count = Math.round(26 * (strength || 1));
    for (var i = 0; i < count; i++) {
      var p = document.createElement("span");
      p.className = "confetti-piece";
      var angle = Math.random() * Math.PI * 2;
      var dist = 80 + Math.random() * (window.innerHeight * 0.45);
      p.style.setProperty("--dx", (Math.cos(angle) * dist).toFixed(0) + "px");
      p.style.setProperty("--dy", (Math.sin(angle) * dist + 120).toFixed(0) + "px");
      p.style.setProperty("--rot", (Math.random() * 720 - 360).toFixed(0) + "deg");
      p.style.setProperty("--c", colors[i % colors.length]);
      p.style.setProperty("--delay", (Math.random() * 0.12).toFixed(2) + "s");
      layer.appendChild(p);
      setTimeout(function (node) {
        return function () { if (node.parentNode) node.parentNode.removeChild(node); };
      }(p), 1600);
    }
  };

  App.prototype.animateNumber = function (node, to, duration) {
    if (!node) return;
    if (node._numFrame) cancelAnimationFrame(node._numFrame);
    var self = this;
    var from = Number(String(node.textContent).replace(/[^\d]/g, "")) || 0;
    var start = performance.now();
    function step(now) {
      var k = Math.min(1, (now - start) / duration);
      var eased = 1 - Math.pow(1 - k, 3);
      node.textContent = self.fmt(from + (to - from) * eased);
      if (k < 1) node._numFrame = requestAnimationFrame(step);
      else node._numFrame = null;
    }
    node._numFrame = requestAnimationFrame(step);
  };

  App.prototype.scheduleResize = function () {
    var self = this;
    clearTimeout(this.resizeTimer);
    this.resizeTimer = setTimeout(function () {
      self.game.resize();
      if (self.screen === "skins") self.redrawSkinPreviews();
      if (self.skinDialogIndex >= 0 && self.el["skin-dialog-canvas"]) {
        R.drawSkinPreview(self.el["skin-dialog-canvas"], SKINS[self.skinDialogIndex]);
      }
      self.updateGameHint();
    }, 120);
  };

  window.SKYSTACK_APP = { App: App };
})();
