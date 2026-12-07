/* Tiny WebAudio synth — no sound files, works offline. */
(function () {
  "use strict";

  function Sound(enabled) {
    this.enabled = enabled !== false;
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.unlocked = false;
  }

  Sound.prototype.ensure = function () {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume().catch(function () {});
      return this.ctx;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch (err) {
      this.ctx = null;
    }
    return this.ctx;
  };

  Sound.prototype.unlock = function () {
    var ctx = this.ensure();
    if (!ctx) return;
    this.unlocked = true;
    if (ctx.state === "suspended") ctx.resume().catch(function () {});
  };

  Sound.prototype.setEnabled = function (on) {
    this.enabled = !!on;
    if (on) {
      this.unlock();
      this.ui();
    }
  };

  Sound.prototype.tone = function (o) {
    if (!this.enabled) return;
    var ctx = this.ensure();
    if (!ctx || !this.master) return;
    var now = ctx.currentTime + (o.delay || 0);
    var dur = o.dur || 0.12;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = o.type || "sine";
    osc.frequency.setValueAtTime(Math.max(20, o.freq), now);
    if (o.freqEnd) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.freqEnd), now + dur);
    }
    var peak = o.gain == null ? 0.14 : o.gain;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + (o.attack || 0.008));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  };

  Sound.prototype.noise = function (o) {
    if (!this.enabled) return;
    var ctx = this.ensure();
    if (!ctx || !this.master) return;
    var dur = o.dur || 0.08;
    if (!this.noiseBuffer) {
      var len = Math.floor(ctx.sampleRate * 0.25);
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    }
    var now = ctx.currentTime + (o.delay || 0);
    var src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    var filter = ctx.createBiquadFilter();
    filter.type = o.filter || "bandpass";
    filter.frequency.value = o.freq || 900;
    filter.Q.value = o.q || 0.7;
    var gain = ctx.createGain();
    gain.gain.setValueAtTime(o.gain == null ? 0.08 : o.gain, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
    src.stop(now + dur + 0.02);
  };

  Sound.prototype.ui = function () {
    this.tone({ freq: 440, freqEnd: 620, dur: 0.055, type: "sine", gain: 0.08 });
  };

  Sound.prototype.tap = function (level) {
    var rate = 1 + (((level || 0) % 10) * 0.035);
    this.tone({ freq: 190 * rate, freqEnd: 86 * rate, dur: 0.085, type: "triangle", gain: 0.18 });
    this.noise({ freq: 1200, dur: 0.035, gain: 0.035, filter: "highpass" });
  };

  Sound.prototype.perfect = function (combo) {
    var c = Math.min(combo || 1, 9);
    this.tone({ freq: 740 + c * 35, dur: 0.16, type: "sine", gain: 0.17 });
    this.tone({ freq: 1110 + c * 42, dur: 0.2, type: "sine", gain: 0.12, delay: 0.04 });
    this.tone({ freq: 1480 + c * 50, dur: 0.22, type: "sine", gain: 0.06, delay: 0.08 });
  };

  Sound.prototype.milestone = function () {
    var notes = [523.25, 659.25, 783.99];
    for (var i = 0; i < notes.length; i++) {
      this.tone({ freq: notes[i], dur: 0.18, type: "triangle", gain: 0.1, delay: i * 0.06 });
    }
  };

  Sound.prototype.over = function () {
    this.tone({ freq: 220, freqEnd: 55, dur: 0.55, type: "sawtooth", gain: 0.10 });
    this.tone({ freq: 110, freqEnd: 42, dur: 0.6, type: "sine", gain: 0.16, delay: 0.03 });
    this.noise({ freq: 320, dur: 0.25, gain: 0.05, filter: "lowpass" });
  };

  Sound.prototype.coin = function () {
    this.tone({ freq: 1320, dur: 0.08, type: "sine", gain: 0.1 });
    this.tone({ freq: 1760, dur: 0.12, type: "sine", gain: 0.08, delay: 0.055 });
  };

  Sound.prototype.unlock = function () {
    var notes = [523.25, 659.25, 783.99, 1046.5];
    for (var i = 0; i < notes.length; i++) {
      this.tone({ freq: notes[i], dur: 0.26, type: "triangle", gain: 0.1, delay: i * 0.075 });
    }
  };

  window.SKYSTACK_SOUND = { Sound: Sound };
})();
