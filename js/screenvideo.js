// A short silent loop on the big screens over the stage (venues3d.js stageScreens): the show's
// `video` in media.js. It must never slow the page or the view down, so:
// - nothing is fetched until the venue is drawn and the page is idle, and never on Save-Data, a
//   slow connection or with reduced motion;
// - every screen shares one small video and one texture, uploaded only when it has a new frame;
// - it stops with the view (scrolled away, page hidden, behind the payment popup);
// - a device whose frames get clearly slower with it goes back to the poster for this visit.
// Until it plays, and whenever it cannot, the screens show the poster as before.
import * as THREE from 'three';

let tooSlow = false;
const calm = () => {
  const c = navigator.connection;
  return tooSlow || !!c?.saveData || /2g|3g/.test(c?.effectiveType || '') || matchMedia('(prefers-reduced-motion: reduce)').matches;
};
const WARM = 40, COUNT = 90;   // frames let go, then frames timed

export class ScreenVideo {
  constructor(src, materials, level) {
    this.materials = materials;
    this.level = level;
    this.running = true;
    this.stats = { base: 0, n: 0, sum: 0 };
    if (!src || !materials.length || calm()) { this.off = true; return; }
    this.src = src;
  }

  // Called with each frame's time (ms) and the time it aimed for; times the view without the
  // video first, so the video is judged against this device's own pace.
  // `pace`: the time a frame aims for; only frames of one pace are compared.
  tick(ms, moving, pace = 1000 / 60) {
    if (this.off) return;
    if (this.fade != null && this.fade < 1) {
      this.fade = Math.min(1, this.fade + ms / 600);
      this._set('uVidOn', this.fade);
    }
    if (moving || this.settled) return;
    const s = this.stats;
    if (s.pace !== pace) { s.pace = pace; s.n = s.sum = 0; }
    if (this.asked && s.basePace !== pace) return;
    if (++s.n <= WARM) return;
    s.sum += Math.min(ms, 100);
    if (s.n < WARM + COUNT) return;
    const avg = s.sum / COUNT;
    s.n = s.sum = 0;
    if (!this.asked) { s.base = avg; s.basePace = pace; this.asked = true; this._fetch(); }
    else if (this.fade === 1) {
      this.settled = true;
      if (avg > pace * 1.45 && avg > s.base * 1.2) { tooSlow = true; this.stop(); }
    }
  }

  _fetch() {
    const go = async () => {
      if (this.off) return;
      try {
        // As a blob: Safari plays a file from an address only when it can ask for parts of it.
        const r = await fetch(this.src, { priority: 'low' });
        if (!r.ok) throw new Error(r.status);
        const blob = await r.blob();
        if (this.off) return;
        const v = this.video = document.createElement('video');
        v.muted = v.loop = v.playsInline = true;
        v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
        v.disablePictureInPicture = true;
        this.url = v.src = URL.createObjectURL(new Blob([blob], { type: 'video/mp4' }));
        v.addEventListener('playing', () => this._show(), { once: true });
        v.addEventListener('error', () => this.stop(), { once: true });
        if (this.running) this._play();
      } catch { this.stop(); }
    };
    if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 4000 }); else setTimeout(go, 300);
  }

  _play() { this.video?.play().catch(() => { /* a phone in low-power mode keeps the poster */ }); }

  _show() {
    if (this.off) return;
    const t = this.tex = new THREE.VideoTexture(this.video);
    // Smaller copies for the far seats and the view from above, or the picture shimmers there.
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = 4;
    this._set('uVid', t);
    // Without the final colour pass (level 0) the shader's own output goes straight to the screen.
    this._set('uVidG', this.level() ? 2.2 : 1.25);
    this.fade = 0;
  }

  _set(k, v) { for (const m of this.materials) m.uniforms[k].value = v; }

  run(on) {
    if (on === this.running) return;
    this.running = on;
    if (!this.video) return;
    if (on) this._play(); else this.video.pause();
  }

  stop() {
    this.off = true;
    this._set('uVidOn', 0);
    this._set('uVid', null);
    this.tex?.dispose();
    if (this.video) { this.video.pause(); this.video.removeAttribute('src'); this.video.load(); this.video = null; }
    if (this.url) { URL.revokeObjectURL(this.url); this.url = ''; }
  }
}
