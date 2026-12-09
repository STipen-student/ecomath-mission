/**
 * Grafik himpunan penyelesaian (SVG) di Ruang simulasi: bidang gambar,
 * pemotongan daerah oleh tiap pertidaksamaan, dan garis/arsiran yang digambar
 * siswa. Fungsi murni: tidak membaca atau mengubah keadaan layar.
 */

import type { ConstraintDto } from '../api/types.js';

/* ------------------------------------------------------------------ */
/* Grafik himpunan penyelesaian (SVG)                                  */
/* ------------------------------------------------------------------ */

// Area gambar persegi (w - kiri - kanan = h - atas - bawah) agar skala x dan y sama.
export const GRAF = { w: 340, h: 336, kiri: 34, kanan: 12, atas: 12, bawah: 30 };

/** Potong poligon dengan setengah bidang a*x + b*y (op) c (Sutherland-Hodgman). */
export function potong(poli: Array<[number, number]>, k: ConstraintDto): Array<[number, number]> {
  const f = (p: [number, number]): number => {
    const v = k.a * p[0] + k.b * p[1] - k.c;
    return k.op === '>=' || k.op === '>' ? -v : v; // <= 0 berarti di dalam
  };
  const hasil: Array<[number, number]> = [];
  for (let i = 0; i < poli.length; i++) {
    const p = poli[i]!;
    const q = poli[(i + 1) % poli.length]!;
    const fp = f(p);
    const fq = f(q);
    if (fp <= 1e-9) hasil.push(p);
    if ((fp < -1e-9 && fq > 1e-9) || (fp > 1e-9 && fq < -1e-9)) {
      const t = fp / (fp - fq);
      hasil.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
    }
  }
  return hasil;
}

export interface GambarKendala {
  titik: Array<[number, number]>;
  /** Garis berada di luar bidang gambar dan siswa memilih melewatinya. */
  dilewati: boolean;
  garisBenar: boolean;
  sisi: [number, number] | null;
  sisiBenar: boolean;
}

export function grafikHimpunan(
  gambarSiswa: Array<{ k: ConstraintDto; g: GambarKendala }>,
  semuaKendala: ConstraintDto[],
  selesai: boolean,
  xMax: number,
  yMax: number,
  titik: Array<{ x: number; y: number; ok: boolean }>,
  labelX: string,
  labelY: string,
): string {
  const { w, h, kiri, kanan, atas, bawah } = GRAF;
  const sx = (x: number): number => kiri + (x / xMax) * (w - kiri - kanan);
  const sy = (y: number): number => h - bawah - (y / yMax) * (h - bawah - atas);
  const kotak = (): Array<[number, number]> => [[0, 0], [xMax, 0], [xMax, yMax], [0, yMax]];
  const poli = (pts: Array<[number, number]>, isi: string, op: number, garis = 'none'): string =>
    pts.length >= 3
      ? `<polygon points="${pts.map((p) => `${sx(p[0])},${sy(p[1])}`).join(' ')}" fill="${isi}" fill-opacity="${op}" stroke="${garis}" stroke-width="1.5"/>`
      : '';

  const bagian: string[] = [];
  // Kertas berpetak dengan langkah 5 di kedua sumbu. Bila garisnya banyak,
  // angka ditulis tiap 10 agar tidak bertumpuk.
  const langkah = 5;
  const jumlah = Math.round(xMax / langkah);
  const labelTiap = jumlah > 12 ? 2 : 1;
  for (let i = 0; i <= jumlah; i++) {
    const v = i * langkah;
    const gx = sx(v);
    const gy = sy(v);
    bagian.push(`<line x1="${gx}" y1="${atas}" x2="${gx}" y2="${h - bawah}" stroke="#e3eaed"/>`);
    bagian.push(`<line x1="${kiri}" y1="${gy}" x2="${w - kanan}" y2="${gy}" stroke="#e3eaed"/>`);
    if (i % labelTiap === 0) {
      bagian.push(`<text x="${gx}" y="${h - bawah + 13}" font-size="10" text-anchor="middle" fill="#1d3640">${v}</text>`);
      bagian.push(`<text x="${kiri - 4}" y="${gy + 3}" font-size="10" text-anchor="end" fill="#1d3640">${v}</text>`);
    }
  }

  const warna = ['#1565c0', '#c62828', '#6a1b9a', '#ef6c00'];
  gambarSiswa.forEach(({ k, g }, i) => {
    const c = warna[i % warna.length]!;
    // Arsiran tipis pada sisi yang dipilih siswa (setelah sisinya benar).
    if (g.sisiBenar) bagian.push(poli(potong(kotak(), k), c, 0.1));
    // Garis batas hanya tampil setelah siswa menaruh dua titik yang benar.
    if (g.garisBenar) {
      const ruas = potong(potong(kotak(), k), { ...k, a: -k.a, b: -k.b, c: -k.c });
      if (ruas.length >= 2) {
        const [p, q] = [ruas[0]!, ruas[ruas.length - 1]!];
        bagian.push(`<line x1="${sx(p[0])}" y1="${sy(p[1])}" x2="${sx(q[0])}" y2="${sy(q[1])}" stroke="${c}" stroke-width="2"/>`);
      }
    }
    for (const p of g.titik) bagian.push(`<circle cx="${sx(p[0])}" cy="${sy(p[1])}" r="4" fill="${c}"/>`);
  });

  // Daerah penyelesaian baru diarsir setelah semua garis dan sisi benar.
  if (selesai) {
    let hp = kotak();
    for (const k of semuaKendala) if (k.kind !== 'bounding_box') hp = potong(hp, k);
    bagian.push(poli(hp, '#4caf50', 0.4, '#2e7d32'));
  }

  bagian.push(`<line x1="${kiri}" y1="${h - bawah}" x2="${w - kanan}" y2="${h - bawah}" stroke="#1d3640" stroke-width="1.5"/>`);
  bagian.push(`<line x1="${kiri}" y1="${atas}" x2="${kiri}" y2="${h - bawah}" stroke="#1d3640" stroke-width="1.5"/>`);
  bagian.push(`<text x="${(w + kiri) / 2}" y="${h - 3}" font-size="10" text-anchor="middle" fill="#1d3640">x · ${labelX}</text>`);
  bagian.push(`<text x="10" y="${(h - bawah + atas) / 2}" font-size="10" text-anchor="middle" fill="#1d3640" transform="rotate(-90 10 ${(h - bawah + atas) / 2})">y · ${labelY}</text>`);
  for (const p of titik) {
    bagian.push(`<circle cx="${sx(Math.min(xMax, p.x))}" cy="${sy(Math.min(yMax, p.y))}" r="4" fill="${p.ok ? '#2e7d32' : '#d9534f'}" stroke="#fff" stroke-width="1"/>`);
  }
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="max-width:420px;background:#fff;border:2px solid #1d3640;border-radius:8px" role="img" aria-label="Bidang gambar grafik pertidaksamaan">${bagian.join('')}</svg>`;
}
