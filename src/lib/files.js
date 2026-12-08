/*
 * Unduh file dan salin teks.
 * window.claude hanya ada saat halaman dibuka sebagai artifact di Claude (izin unduhan
 * diminta lewat runtime-nya). Di hosting sendiri bagian itu dilewati dan file diunduh
 * dengan tautan <a download> biasa.
 */
let dl = null;
let dlChecked = false;

const inClaude = () => typeof window !== 'undefined' && !!(window.claude && window.claude.use);

/** true bila file (PDF/PNG) bisa diunduh di tampilan ini */
export async function canDownloadFiles() {
  if (!inClaude()) return true;
  if (!dlChecked) {
    dl = await window.claude.use('downloads').catch(() => null);
    dlChecked = true;
  }
  return !!dl;
}

/** @returns true (tersimpan), false (dibatalkan pengguna), null (tidak tersedia) */
export async function saveFile(name, blob) {
  if (inClaude()) {
    if (!(await canDownloadFiles())) return null;
    try {
      await dl.save({ filename: name, data: blob });
      return true;
    } catch (e) {
      if (e && e.code === 'declined') return false;
      if (e && (e.code === 'unavailable' || e.code === 'host_unavailable')) return null;
      throw e;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return true;
}

export async function copyText(t) {
  try {
    await navigator.clipboard.writeText(t);
    return true;
  } catch { /* coba cara lama */ }
  const ta = document.createElement('textarea');
  ta.value = t;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove();
  return ok;
}
