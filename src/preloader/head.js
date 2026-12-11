/* Intro: aktifkan sebelum halaman tergambar, plus pengaman bila skrip intro gagal berjalan */
(function () {
  var d = document.documentElement;
  d.classList.add('tb-loading');
  if (/[?&]introfilm\b/.test(location.search)) return;   // mode rekam pratinjau: tanpa pengaman waktu
  function lepas() {
    d.classList.remove('tb-loading');
    d.classList.add('tb-ready', 'tb-handoff');
    var r = document.getElementById('root');
    if (r) { r.inert = false; r.removeAttribute('aria-busy'); }
  }
  setTimeout(function () { if (!window.TerbaikPreloader && d.classList.contains('tb-loading')) lepas(); }, 4000);
  setTimeout(function () { if (d.classList.contains('tb-loading')) lepas(); }, 18000);
})();
