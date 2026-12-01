/**
 * Tampilan elemen permainan: spanduk hadiah, daftar misi, dan toko perlengkapan.
 * Hanya tampilan; aturan dan batasnya ada di game/progres.ts.
 */

import { BARANG, HARGA_GACHA_KOIN, KARTU_WARGA, MISI, PELUANG_GACHA, type HadiahBaru, type Progres } from '../game/progres.js';
import { bunyikan } from '../game/suara.js';
import { el } from './dom.js';

/** Spanduk hadiah yang baru didapat. Null bila tidak ada hadiah baru. */
export function spandukHadiah(h: HadiahBaru): HTMLElement | null {
  if (h.misi.length === 0) return null;
  return el(
    'div',
    { class: 'hadiah-spanduk' },
    el('span', { class: 'hadiah-koin' }, `+${h.koin} 🪙`),
    el(
      'div',
      {},
      ...h.misi.map((m) =>
        el('p', { class: 'hadiah-misi' }, m.rahasia ? '🗝 Misi tersembunyi: ' : '✅ Misi selesai: ', el('strong', {}, m.judul)),
      ),
    ),
  );
}

/** Pemberitahuan melayang singkat, dipakai saat misi selesai di tengah permainan. */
export function umumkanHadiah(h: HadiahBaru): void {
  const spanduk = spandukHadiah(h);
  if (!spanduk) return;
  spanduk.classList.add('hadiah-melayang');
  document.body.append(spanduk);
  window.setTimeout(() => spanduk.classList.add('is-leaving'), 3200);
  window.setTimeout(() => spanduk.remove(), 3600);
}

/**
 * Panel misi dan toko. `tempatToko` false menyembunyikan toko (mis. di layar
 * hasil level, supaya siswa tidak berbelanja di tengah alur AaL).
 */
export function panelMisi(progres: Progres, opsi: { toko: boolean } = { toko: true }): HTMLElement {
  const wadah = el('section', { class: 'profile-block hadiah-panel' });

  const gambar = (pesan = ''): void => {
    const daftar = MISI.map((m) => {
      const selesai = progres.sudah(m.id);
      const terlihat = !m.rahasia || selesai;
      return el(
        'li',
        { class: `hadiah-item${selesai ? ' is-done' : ''}` },
        el('span', { class: 'hadiah-cek' }, selesai ? '✅' : m.rahasia ? '🗝' : '⬜'),
        el(
          'span',
          { class: 'hadiah-teks' },
          el('strong', {}, terlihat ? m.judul : '???'),
          el('small', {}, terlihat ? m.keterangan : 'Misi tersembunyi. Temukan sendiri caranya.'),
        ),
        el('span', { class: 'hadiah-nilai' }, `${m.koin} 🪙`),
      );
    });

    const toko = opsi.toko
      ? [
          el('h4', {}, 'TOKO PERLENGKAPAN'),
          el('p', { class: 'hint' }, 'Hiasan hanya mempercantik kota. Alat hanya berlaku di Kota Bebas, tidak di level yang dinilai.'),
          el(
            'ul',
            { class: 'hadiah-daftar' },
            ...BARANG.map((b) => {
              const tombol = el('button', { class: 'btn btn-small' }, progres.punya(b.id) ? 'Dimiliki' : `${b.harga} 🪙`);
              tombol.disabled = progres.punya(b.id) || progres.koin < b.harga;
              tombol.addEventListener('click', () => gambar(progres.beli(b.id).pesan));
              return el(
                'li',
                { class: 'hadiah-item' },
                el('span', { class: 'hadiah-cek' }, b.ikon),
                el('span', { class: 'hadiah-teks' }, el('strong', {}, b.nama), el('small', {}, b.efek)),
                tombol,
              );
            }),
          ),
        ]
      : [];

    // Pesan hasil (kartu baru, pembelian) tepat di bawah judul, bukan di dasar
    // panel yang panjang, agar langsung terlihat.
    const kotakPesan = pesan ? el('p', { class: 'note hadiah-pesan' }, pesan) : null;
    wadah.replaceChildren(
      el('h3', {}, `MISI & HADIAH · ${progres.koin} 🪙`),
      ...(kotakPesan ? [kotakPesan] : []),
      el(
        'p',
        { class: 'hint' },
        'Penilaian dirimu tidak pernah memengaruhi hadiah, jadi nilai dirimu dengan jujur. Hampir semua hadiah juga tidak bergantung pada skor; hanya satu misi tersembunyi yang terbuka saat skormu tinggi.',
      ),
      el('ul', { class: 'hadiah-daftar' }, ...daftar),
      kotakKejutan(progres, gambar),
      ...toko,
    );
    kotakPesan?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };

  gambar();
  return wadah;
}

/** Daftar misi yang bisa dibuka-tutup. Membukanya dihitung untuk misi tersembunyi. */
export function bukaTutupMisi(progres: Progres, opsi: { toko: boolean }): HTMLElement {
  const isi = panelMisi(progres, opsi);
  const wadah = el('details', { class: 'hadiah-lipat' }, el('summary', {}, `📜 MISI, HADIAH & TOKO · ${progres.koin} 🪙`), isi);
  wadah.addEventListener('toggle', () => {
    if ((wadah as HTMLDetailsElement).open) umumkanHadiah(progres.bukaDaftarMisi());
  });
  return wadah;
}

/**
 * Kegiatan perpustakaan (misi tersembunyi): urutkan buku menurut nomor raknya.
 * Tidak dinilai dan tidak dicatat; hadiahnya koin dan perpustakaan yang ramai.
 */
export function bukaPerpustakaan(progres: Progres): void {
  if (!progres.perpustakaanTerbuka) return;
  const BUKU = ['004.6', '333.7', '510.2', '720.1', '910.4'];
  const acak = [...BUKU].sort(() => Math.random() - 0.5);
  let urutan: string[] = [];

  const rak = el('div', { class: 'perpus-rak' });
  const pesan = el('p', { class: 'note' }, 'Ketuk buku dari nomor rak terkecil sampai terbesar.');
  const tutup = el('button', { class: 'btn btn-small' }, '✕ TUTUP');
  const latar = el(
    'div',
    { class: 'peta-wilayah' },
    el(
      'div',
      { class: 'plate peta-wilayah-panel perpus' },
      el('header', { class: 'peta-wilayah-kepala' }, el('h2', {}, '📚 PERPUSTAKAAN KOTA'), tutup),
      el(
        'p',
        { class: 'prose' },
        'Bu Rani, pustakawan kota, kewalahan: buku-buku tentang kota berkelanjutan berantakan setelah pameran. "Tolong rapikan raknya," katanya, "urutkan dari nomor rak terkecil."',
      ),
      rak,
      pesan,
    ),
  );
  tutup.addEventListener('click', () => latar.remove());

  const gambar = (): void => {
    rak.replaceChildren(
      ...acak.map((no) => {
        const sudah = urutan.includes(no);
        const b = el('button', { class: `perpus-buku${sudah ? ' is-done' : ''}` }, `📘 ${no}`);
        b.disabled = sudah || progres.sudah('bantu-perpustakaan');
        b.addEventListener('click', () => {
          const benar = BUKU[urutan.length];
          if (no !== benar) {
            pesan.textContent = `Belum tepat. Cari nomor yang lebih kecil dari ${no}.`;
            urutan = [];
            gambar();
            return;
          }
          urutan.push(no);
          if (urutan.length === BUKU.length) {
            const h = progres.selesaikan('bantu-perpustakaan');
            pesan.textContent = 'Rak rapi! Bu Rani tersenyum: "Terima kasih, perpustakaan kita jadi ramai lagi."';
            umumkanHadiah(h);
          } else {
            pesan.textContent = `Bagus! ${urutan.length} dari ${BUKU.length} buku tersusun.`;
          }
          gambar();
        });
        return b;
      }),
    );
  };
  if (progres.sudah('bantu-perpustakaan')) pesan.textContent = 'Rak sudah rapi. Terima kasih sudah membantu!';
  gambar();
  document.body.append(latar);
}

/** Tombol perpustakaan; hanya muncul bila misinya sudah terbuka. */
export function tombolPerpustakaan(progres: Progres | undefined): HTMLElement | null {
  if (!progres?.perpustakaanTerbuka) return null;
  const b = el('button', { class: 'btn btn-block' }, progres.sudah('bantu-perpustakaan') ? '📚  PERPUSTAKAAN KOTA' : '📚  BU RANI BUTUH BANTUAN!');
  b.addEventListener('click', () => bukaPerpustakaan(progres));
  return b;
}

/** Kotak Kejutan (gacha): koin dan kartu warga koleksi. Tidak memengaruhi skor. */
function kotakKejutan(progres: Progres, gambarUlang: (pesan?: string) => void): HTMLElement {
  const hasil = el('p', { class: 'gacha-hasil' }, '');
  const buka = (pakai: 'tiket' | 'koin'): void => {
    const h = progres.tarikGacha(pakai);
    if (!h.ok) {
      hasil.textContent = h.pesan;
      return;
    }
    bunyikan('terima');
    gambarUlang(`${h.ikon ?? '🎁'} ${h.pesan}`);
  };
  const tTiket = el('button', { class: 'btn btn-small' }, `🎟 Buka dengan tiket (${progres.tiketGacha})`);
  tTiket.disabled = progres.tiketGacha < 1;
  tTiket.addEventListener('click', () => buka('tiket'));
  const tKoin = el('button', { class: 'btn btn-small btn-ghost' }, `Buka dengan ${HARGA_GACHA_KOIN} 🪙`);
  tKoin.disabled = progres.koin < HARGA_GACHA_KOIN;
  tKoin.addEventListener('click', () => buka('koin'));

  const punya = new Set(progres.koleksi());
  const infoKartu = el('div', { class: 'gacha-info' });
  const tombolKartu = KARTU_WARGA.map((k) => {
    const dimiliki = punya.has(k.id);
    const b = el(
      'button',
      {
        class: `gacha-kartu${dimiliki ? ' is-punya' : ''}${k.langka ? ' is-langka' : ''}`,
        ariaLabel: dimiliki ? k.nama : 'Kartu belum didapat',
      },
      dimiliki ? k.ikon : '❔',
    );
    b.addEventListener('click', () => {
      infoKartu.replaceChildren(
        ...(dimiliki
          ? [
              el('strong', {}, `${k.ikon} ${k.nama}${k.langka ? ' ★' : ''}`),
              el('p', {}, k.kisah),
              el('p', { class: 'gacha-manfaat' }, `✨ Manfaat aktif: ${k.manfaat}`),
            ]
          : [
              el('strong', {}, `❔ Kartu ${k.langka ? 'langka ' : ''}belum didapat`),
              el('p', {}, `Manfaat bila didapat: ${k.manfaat}. Buka Kotak Kejutan untuk mendapatkannya.`),
            ]),
      );
    });
    return b;
  });
  return el(
    'div',
    { class: 'gacha' },
    el('h4', {}, '🎁 KOTAK KEJUTAN'),
    el(
      'p',
      { class: 'hint' },
      'Dapatkan 1 tiket setiap kali kamu MENGIKUTI kegiatan refleksi: penilaian diri, tanggapan protes warga, dan refleksi akhir. Isi jawabanmu tidak memengaruhi tiket, jadi jawablah dengan jujur.',
    ),
    el('div', { class: 'gacha-tombol' }, tTiket, tKoin),
    hasil,
    el('small', { class: 'hint' }, `Peluang: ${PELUANG_GACHA.map((p) => `${p.hasil} ${p.persen}%`).join(' · ')}. Kartu ganda ditukar 15 koin.`),
    el('h4', {}, `KARTU WARGA · ${punya.size}/${KARTU_WARGA.length}`),
    el('p', { class: 'hint' }, 'Setiap kartu punya kisah dan manfaat untuk kotamu. Ketuk kartu untuk membacanya.'),
    el('div', { class: 'gacha-koleksi' }, ...tombolKartu),
    infoKartu,
  );
}
