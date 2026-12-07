/* Optional shared leaderboard. Uses the bundled zero-dependency Node server. */
(function () {
  "use strict";

  function RemoteBoard(apiSetting) {
    this.setting = apiSetting;
    this.available = null;
    this._probe = null;
    this.url = this._resolveUrl(apiSetting);
  }

  RemoteBoard.prototype._resolveUrl = function (setting) {
    if (setting === null || setting === false || setting === "") return "";
    if (typeof setting === "string" && setting !== "auto") return setting.replace(/\/$/, "");
    if (location.protocol === "file:") return "";
    try {
      return new URL("api/leaderboard", document.baseURI).href;
    } catch (err) {
      return "";
    }
  };

  RemoteBoard.prototype._request = function (url, options, timeout) {
    var self = this;
    var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = setTimeout(function () {
      if (controller) controller.abort();
    }, timeout || 2500);
    var opts = options || {};
    if (controller) opts.signal = controller.signal;
    opts.cache = "no-store";
    return fetch(url, opts).then(function (res) {
      clearTimeout(timer);
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    }).then(function (json) {
      clearTimeout(timer);
      return json;
    }).catch(function (err) {
      clearTimeout(timer);
      throw err;
    });
  };

  RemoteBoard.prototype.probe = function () {
    var self = this;
    if (!this.url) {
      this.available = false;
      return Promise.resolve(false);
    }
    if (this.available !== null) return Promise.resolve(this.available);
    if (this._probe) return this._probe;
    this._probe = this._request(this.url + "?limit=1", { method: "GET" }, 2000)
      .then(function (json) {
        self.available = !!(json && Array.isArray(json.entries));
        self._probe = null;
        return self.available;
      })
      .catch(function () {
        self.available = false;
        self._probe = null;
        return false;
      });
    return this._probe;
  };

  RemoteBoard.prototype.top = function (limit) {
    if (!this.url) return Promise.reject(new Error("not-configured"));
    var n = Math.max(1, Math.min(50, limit || 10));
    return this._request(this.url + "?limit=" + n, { method: "GET" }, 4000).then(function (json) {
      if (!json || !Array.isArray(json.entries)) throw new Error("bad-response");
      return json;
    });
  };

  RemoteBoard.prototype.submit = function (name, score) {
    if (!this.url) return Promise.reject(new Error("not-configured"));
    return this._request(this.url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name, score: score })
    }, 4500).then(function (json) {
      if (!json || json.ok !== true) throw new Error("rejected");
      return json;
    });
  };

  window.SKYSTACK_REMOTE = { RemoteBoard: RemoteBoard };
})();
