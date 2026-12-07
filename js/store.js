/* Local profile + top-10 leaderboard in localStorage. */
(function () {
  "use strict";

  function generateName() {
    var n = Math.floor(100000 + Math.random() * 900000);
    return "SKY-" + n;
  }

  function num(value, fallback) {
    var n = Number(value);
    return isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
  }

  function defaultData() {
    return {
      version: 1,
      best: 0,
      games: 0,
      streakBest: 0,
      coins: 0,
      skin: "classic",
      unlocked: { classic: true },
      board: [],
      sound: true,
      vib: true,
      lang: "auto",
      reduceMotion: false,
      name: generateName(),
      lastRun: null,
      createdAt: Date.now()
    };
  }

  function Store() {
    this.key = (window.SKYSTACK_CONFIG && window.SKYSTACK_CONFIG.storageKey) || "skystack.web.v1";
    this.available = true;
    this.data = this.load();
  }

  Store.prototype.load = function () {
    var data = defaultData();
    try {
      var raw = window.localStorage.getItem(this.key);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          data.best = num(parsed.best, 0);
          data.games = num(parsed.games, 0);
          data.streakBest = num(parsed.streakBest, 0);
          data.coins = num(parsed.coins, 0);
          data.skin = typeof parsed.skin === "string" ? parsed.skin : "classic";
          data.sound = parsed.sound !== false;
          data.vib = parsed.vib !== false;
          data.lang = parsed.lang === "ru" || parsed.lang === "en" ? parsed.lang : "auto";
          data.reduceMotion = parsed.reduceMotion === true;
          data.name = typeof parsed.name === "string" && /^[A-Z0-9-]{3,16}$/.test(parsed.name) ? parsed.name : generateName();
          data.createdAt = num(parsed.createdAt, Date.now());
          if (!data.name) data.name = generateName();
          if (parsed.unlocked && typeof parsed.unlocked === "object") {
            for (var k in parsed.unlocked) {
              if (parsed.unlocked.hasOwnProperty(k)) data.unlocked[k] = parsed.unlocked[k] === true;
            }
          }
          if (!data.unlocked.classic) data.unlocked.classic = true;
          if (Array.isArray(parsed.board)) {
            data.board = parsed.board
              .filter(function (e) { return e && typeof e === "object"; })
              .map(function (e) {
                return {
                  score: num(e.score, 0),
                  combo: num(e.combo, 0),
                  time: num(e.time, 0)
                };
              })
              .sort(function (a, b) { return b.score - a.score; })
              .slice(0, 10);
          }
          if (parsed.lastRun && typeof parsed.lastRun === "object") {
            data.lastRun = {
              score: num(parsed.lastRun.score, 0),
              combo: num(parsed.lastRun.combo, 0),
              time: num(parsed.lastRun.time, 0)
            };
          }
        }
      }
    } catch (err) {
      this.available = false;
      data = defaultData();
    }
    return data;
  };

  Store.prototype.save = function () {
    if (!this.available) return false;
    try {
      window.localStorage.setItem(this.key, JSON.stringify(this.data));
      return true;
    } catch (err) {
      this.available = false;
      return false;
    }
  };

  Store.prototype.reset = function () {
    var name = this.data && this.data.name ? this.data.name : generateName();
    this.data = defaultData();
    this.data.name = name;
    this.save();
  };

  Store.prototype.isUnlocked = function (id) {
    return this.data.unlocked[id] === true;
  };

  Store.prototype.unlock = function (id) {
    this.data.unlocked[id] = true;
    this.save();
  };

  Store.prototype.setSkin = function (id) {
    this.data.skin = id;
    this.save();
  };

  Store.prototype.addScore = function (score, combo) {
    if (!(score > 0)) return;
    this.data.board.push({ score: score, combo: combo, time: Date.now() });
    this.data.board.sort(function (a, b) { return b.score - a.score; });
    this.data.board = this.data.board.slice(0, 10);
  };

  Store.prototype.unlockedCount = function () {
    var n = 0;
    var skins = window.SKYSTACK_SKINS || [];
    for (var i = 0; i < skins.length; i++) {
      if (this.isUnlocked(skins[i].id)) n++;
    }
    return n;
  };

  window.SKYSTACK_STORE = { Store: Store, generateName: generateName };
})();
