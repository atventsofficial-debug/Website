// The security headers of the static build (scripts/build-site.mjs writes them into _headers).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// MediaPipe Tasks Vision, as pinned in package.json (js/tryon3d.js loads the same version).
export const MEDIAPIPE = '1.3.0';

export function securityHeaders(root, isHttps, { midtrans = false, analytics = false } = {}) {
  // Hash the inline import map so the CSP can stay free of 'unsafe-inline' for scripts, and
  // allow only the folders it maps to (three.js at its exact version), not the whole CDN.
  let mapHash = '', cdn = '';
  try {
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const m = html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
    if (m) {
      mapHash = `'sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}'`;
      cdn = [...new Set(Object.values(JSON.parse(m[1]).imports).map(u => u.slice(0, u.lastIndexOf('/') + 1)))].join(' ');
    }
  } catch { /* no index.html */ }
  // Concert tickets are bought from the official seller, in its own tab. The 3D pass is paid
  // through Midtrans, only on the static build, which pays through the Worker: then, and
  // only then, Midtrans' two app hosts may load the card form's script and the frame it
  // opens (js/snap.js), and its two API hosts may serve the QRIS and GoPay codes as images.
  // Nothing on the page fetches from Midtrans itself.
  const pay = midtrans ? 'https://app.midtrans.com https://app.sandbox.midtrans.com' : '';
  const qr = midtrans ? ' https://api.midtrans.com https://api.sandbox.midtrans.com' : '';
  // Google Tag Manager and the Analytics tag it loads (js/gtm.js), on the static build only:
  // the hosts Google lists for GA4 through GTM. Its tags are Google's own templates, so no
  // 'unsafe-inline' or 'unsafe-eval' is needed (a Custom HTML tag in GTM would not run).
  const gt = analytics ? ' https://*.googletagmanager.com' : '';
  const ga = analytics ? ' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com' : '';
  const gaImg = analytics ? ' https://*.google-analytics.com https://*.googletagmanager.com' : '';
  // Cloudflare Web Analytics, switched on for the site in the dashboard: Cloudflare adds its
  // beacon to the page it serves, and the beacon reports to cloudflareinsights.com. Cookieless.
  const cf = analytics ? ' https://static.cloudflareinsights.com' : '';
  const cfReport = analytics ? ' https://cloudflareinsights.com' : '';
  // The live 3D try-on (js/tryon3d.js) runs MediaPipe on the fan's device: its WebAssembly
  // and loader from jsDelivr at the exact version in package.json, its models from Google's
  // own bucket. 'wasm-unsafe-eval' lets the page compile WebAssembly (it allows no eval). The
  // piece's 3D model carries its textures inside it: the loader reads them through blob: URLs
  // of the page's own making. MediaPipe also posts usage logs to Google (odml.pa.googleapis.com):
  // not allowed, on purpose; the try-on works without them.
  const mp = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE}/wasm/`;
  const mpModels = 'https://storage.googleapis.com/mediapipe-models/';
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'wasm-unsafe-eval' ${mapHash} ${cdn} ${mp}${pay ? ` ${pay}` : ''}${gt}${cf} https://*.decart.ai`,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    `img-src 'self' data: blob: https://*.decart.ai https://www.static-src.com https://static-id.zacdn.com${qr}${gaImg}`,
    // The story video plays in its sheet straight from the recording in memory (js/story.js);
    // the setlist's song previews play straight from Apple or Deezer (worker/preview.mjs).
    "media-src 'self' blob: https://*.decart.ai https://*.apple.com https://*.dzcdn.net",
    // The free outfit try-on calls the model's Hugging Face demo from the page (js/tryon-free.js).
    `connect-src 'self' blob: https://*.hf.space https://*.decart.ai wss://*.decart.ai ${mp} ${mpModels}${ga}${cfReport}`,
    `frame-src ${pay ? pay + ' ' : ''}https://*.decart.ai`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
  return {
    'content-security-policy': csp,
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'x-frame-options': 'DENY',
    // The camera for the outfit try-on (#tryon, js/tryon.js), on this site only.
    'permissions-policy': 'camera=(self "https://anywear.decart.ai"), microphone=(), geolocation=(), payment=()',
    'cross-origin-opener-policy': 'same-origin',
    'cross-origin-resource-policy': 'same-origin',
    ...(isHttps ? { 'strict-transport-security': 'max-age=31536000; includeSubDomains' } : {}),
  };
}
