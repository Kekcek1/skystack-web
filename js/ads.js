/* Rewarded-ad adapter. The default provider is a local, honest demo. */
(function () {
  "use strict";

  function AdManager(opts) {
    this.overlay = opts.overlay;
    this.bar = opts.bar;
    this.countdown = opts.countdown;
    this.claim = opts.claim;
    this.close = opts.close;
    this.t = opts.t;
    this.cfg = (window.SKYSTACK_CONFIG && window.SKYSTACK_CONFIG.ads) || {};
    this.active = false;
    this.resolve = null;
    this.timer = null;
    this.seconds = 0;
    this.startedAt = 0;
    this._onKey = this._onKey.bind(this);
    this._claim = this._claim.bind(this);
    this._cancel = this._cancel.bind(this);
    if (this.claim) this.claim.addEventListener("click", this._claim);
    if (this.close) this.close.addEventListener("click", this._cancel);
  }

  AdManager.prototype.showRewarded = function () {
    var self = this;
    if (this.active) return Promise.resolve(false);
    this.active = true;

    return new Promise(function (resolve) {
      self.resolve = resolve;
      var provider = self.cfg.provider;
      if (typeof provider === "function") {
        var done = false;
        var finish = function (ok) {
          if (done) return;
          done = true;
          self.active = false;
          resolve(!!ok);
        };
        try {
          provider(function () { finish(true); }, function () { finish(false); });
        } catch (err) {
          finish(false);
        }
        return;
      }

      self.seconds = Math.max(1, Number(self.cfg.rewardedSeconds) || 3);
      self.startedAt = performance.now();
      self.prevFocus = document.activeElement;
      if (self.overlay) {
        self.overlay.classList.add("is-open");
        self.overlay.setAttribute("aria-hidden", "false");
      }
      if (self.bar) self.bar.style.width = "0%";
      if (self.claim) {
        self.claim.disabled = true;
        self.claim.classList.add("is-disabled");
      }
      if (self.countdown) {
        self.countdown.hidden = false;
        self.countdown.textContent = self.t("ad_reward_wait", { s: self.seconds });
      }
      if (self.close) setTimeout(function () { self.close.focus({ preventScroll: true }); }, 60);
      document.addEventListener("keydown", self._onKey);
      self.timer = setInterval(function () { self._tick(); }, 100);
      self._tick();
    });
  };

  AdManager.prototype._tick = function () {
    if (!this.active) return;
    var elapsed = (performance.now() - this.startedAt) / 1000;
    var k = Math.min(1, elapsed / this.seconds);
    if (this.bar) this.bar.style.width = (k * 100).toFixed(1) + "%";
    var remain = Math.max(0, Math.ceil(this.seconds - elapsed));
    if (this.countdown) {
      this.countdown.textContent = remain > 0
        ? this.t("ad_reward_wait", { s: remain })
        : this.t("ad_claim");
    }
    if (k >= 1) {
      clearInterval(this.timer);
      this.timer = null;
      if (this.claim) {
        this.claim.disabled = false;
        this.claim.classList.remove("is-disabled");
        this.claim.focus({ preventScroll: true });
      }
    }
  };

  AdManager.prototype._claim = function () {
    if (!this.active) return;
    if (this.claim && this.claim.disabled) return;
    this._finish(true);
  };

  AdManager.prototype._cancel = function () {
    if (!this.active) return;
    this._finish(false);
  };

  AdManager.prototype._onKey = function (event) {
    if (!this.active) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      this._cancel();
      return;
    }
    if (event.key === "Tab" && this.overlay) {
      var card = this.overlay.querySelector(".ad-card");
      if (!card) return;
      var nodes = Array.prototype.slice.call(card.querySelectorAll(
        'button:not([disabled]), a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      )).filter(function (node) { return node.offsetParent !== null; });
      if (!nodes.length) return;
      var first = nodes[0];
      var last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  };

  AdManager.prototype._finish = function (rewarded) {
    if (!this.active) return;
    this.active = false;
    clearInterval(this.timer);
    this.timer = null;
    document.removeEventListener("keydown", this._onKey);
    if (this.overlay) {
      this.overlay.classList.remove("is-open");
      this.overlay.setAttribute("aria-hidden", "true");
    }
    var prev = this.prevFocus;
    this.prevFocus = null;
    if (prev && prev.focus) {
      setTimeout(function () { try { prev.focus({ preventScroll: true }); } catch (err) {} }, 80);
    }
    var resolve = this.resolve;
    this.resolve = null;
    if (resolve) resolve(!!rewarded);
  };

  window.SKYSTACK_ADS = { AdManager: AdManager };
})();
