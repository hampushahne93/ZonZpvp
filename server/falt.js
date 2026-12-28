// Markens höjder på egna banor: ett rutnät med en punkt per meter. Två trianglar per ruta, samma i bilden, kollisionen och skotten
export const FMIN = -3, FMAX = 5; const AB = ' #$%&()*+,-./0123456789:;=?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_`abcdefghijklmnopqrstuvwxyz{|}~'.slice(1), NIV = 81, STEGH = (FMAX - FMIN) / (NIV - 1); // hela marken blir en kort text
export const tomt = (w, d) => ({ w, d, nx: 2 * w + 1, nz: 2 * d + 1, H: new Float32Array((2 * w + 1) * (2 * d + 1)) });
export function koda(F) { let s = '', i = 0; const n = F.H.length, q = k => Math.max(0, Math.min(NIV - 1, Math.round((F.H[k] - FMIN) / STEGH))); while (i < n) { const v = q(i); let r = 1; while (i + r < n && r < 6000 && q(i + r) === v) r++; s += r > 3 ? '!' + AB[r / 80 | 0] + AB[r % 80] + AB[v] : AB[v].repeat(r); i += r; } return s; }
export function avkoda(s, w, d) { const F = tomt(w, d), n = F.H.length, hojd = v => Math.round((FMIN + v * STEGH) * 100) / 100; let i = 0; for (let k = 0; k < s.length && i < n;) { let r = 1, c = s[k++]; if (c === '!') { r = AB.indexOf(s[k]) * 80 + AB.indexOf(s[k + 1]); c = s[k + 2]; k += 3; } const v = AB.indexOf(c); if (v < 0 || v >= NIV || !(r > 0)) return null; while (r-- && i < n) F.H[i++] = hojd(v); } return i === n ? F : null; }
export const andraStorlek = (F, w, d) => { const G = tomt(w, d); for (let z = -d; z <= d; z++) for (let x = -w; x <= w; x++) if (Math.abs(x) <= F.w && Math.abs(z) <= F.d) G.H[(z + d) * G.nx + x + w] = F.H[(z + F.d) * F.nx + x + F.w]; return G; };
export function mark(F, x, z) { // höjden i en punkt
  if (!F) return 0; const X = Math.max(0, Math.min(F.nx - 1.0001, x + F.w)), Z = Math.max(0, Math.min(F.nz - 1.0001, z + F.d)), i = X | 0, j = Z | 0, u = X - i, v = Z - j, k = j * F.nx + i, H = F.H, a = H[k + 1], b = H[k + F.nx]; if (u + v <= 1) { const c = H[k]; return c + (a - c) * u + (b - c) * v; } const e = H[k + F.nx + 1]; return e + (b - e) * (1 - u) + (a - e) * (1 - v);
}
export function lutning(F, x, z) { const X = Math.max(0, Math.min(F.nx - 1.0001, x + F.w)), Z = Math.max(0, Math.min(F.nz - 1.0001, z + F.d)), i = X | 0, j = Z | 0, k = j * F.nx + i, H = F.H, a = H[k + 1], b = H[k + F.nx]; if (X - i + Z - j <= 1) return [a - H[k], b - H[k]]; const e = H[k + F.nx + 1]; return [e - b, e - a]; }
export function lagst(F, r) { if (!F) return 0; let m = 99; const a = Math.max(1, Math.ceil((r[3] - r[0]) / .8)), b = Math.max(1, Math.ceil((r[5] - r[2]) / .8)); for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) m = Math.min(m, mark(F, r[0] + (r[3] - r[0]) * i / a, r[2] + (r[5] - r[2]) * j / b)); return m; }
export const granser = F => { let a = 0, b = 0; for (const h of F.H) { if (h < a) a = h; if (h > b) b = h; } return [a, b]; };
// stråle mot marken: går ruta för ruta. n får ytans normal
export function strale(F, ox, oy, oz, dx, dy, dz, max, n) {
  const [lo, hi] = F.g ||= granser(F); let t0 = 0, t1 = max; for (const [o, d, a, b] of [[ox, dx, -F.w, F.w], [oz, dz, -F.d, F.d], [oy, dy, lo - .01, hi + .01]]) { if (Math.abs(d) < 1e-9) { if (o < a || o > b) return max; continue; } let p = (a - o) / d, q = (b - o) / d; if (p > q) [p, q] = [q, p]; if (p > t0) t0 = p; if (q < t1) t1 = q; } if (t0 > t1) return max;
  let x = ox + dx * (t0 + 1e-6) + F.w, z = oz + dz * (t0 + 1e-6) + F.d, i = Math.max(0, Math.min(F.nx - 2, Math.floor(x))), j = Math.max(0, Math.min(F.nz - 2, Math.floor(z))); const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, ux = Math.abs(dx) > 1e-9 ? 1 / Math.abs(dx) : 1e9, uz = Math.abs(dz) > 1e-9 ? 1 / Math.abs(dz) : 1e9; let tx = ux < 1e9 ? (i + (sx > 0 ? 1 : 0) - F.w - ox) / dx : 1e9, tz = uz < 1e9 ? (j + (sz > 0 ? 1 : 0) - F.d - oz) / dz : 1e9; const H = F.H; let ta = t0;
  while (i >= 0 && j >= 0 && i < F.nx - 1 && j < F.nz - 1 && ta <= t1) {
    const te = Math.min(tx, tz), k = j * F.nx + i, a = H[k], b = H[k + 1], c = H[k + F.nx], e = H[k + F.nx + 1], y0 = oy + dy * ta, y1 = oy + dy * Math.min(te, max);
    if (Math.min(y0, y1) <= Math.max(a, b, c, e) + 1e-4) for (const [gx, gz, h, ovre] of [[b - a, c - a, a, 0], [e - c, e - b, b + c - e, 1]]) { // planet h + gx*u + gz*v
      const u0 = ox + F.w - i, v0 = oz + F.d - j, p = oy - h - gx * u0 - gz * v0, q = dy - gx * dx - gz * dz; if (q >= -1e-9) continue; const t = -p / q; if (t < ta - 1e-4 || t > te + 1e-4 || t < 0 || t >= max) continue; const s = u0 + dx * t + v0 + dz * t; if (ovre ? s < .9999 : s > 1.0001) continue; if (n) { const l = Math.hypot(gx, 1, gz); n[0] = -gx / l; n[1] = 1 / l; n[2] = -gz / l; } return t;
    }
    ta = te; if (tx < tz) { i += sx; tx += ux; } else { j += sz; tz += uz; }
  } return max;
}
