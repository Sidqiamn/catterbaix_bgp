/* Simpan draf formulir dan riwayat di perangkat pengunjung (localStorage) */
export const DRAFT_KEY = 'tbx-draft-v1';
export const HISTORY_KEY = 'tbx-riwayat-v1';

export const store = {
  get(k) {
    try { return JSON.parse(localStorage.getItem(k)); } catch { return null; }
  },
  set(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* penyimpanan tidak tersedia */ }
  }
};

export const readHistory = () => (store.get(HISTORY_KEY) || []).filter((h) => h && h.sum);
