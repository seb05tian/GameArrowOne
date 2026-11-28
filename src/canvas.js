import { W, H } from './config.js';

const cv = document.getElementById('c'),
  ctx = cv.getContext('2d');
let scale = 1,
  dpr = 1;
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  scale = Math.min(innerWidth / W, innerHeight / H);
  cv.width = Math.round(W * scale * dpr);
  cv.height = Math.round(H * scale * dpr);
  cv.style.width = W * scale + 'px';
  cv.style.height = H * scale + 'px';
}
addEventListener('resize', resize);
resize();

export { cv, ctx, scale, dpr };
