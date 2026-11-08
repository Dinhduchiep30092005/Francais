/* tcfmentor_ee_eo.js — lưu các trang "Sujets d'actualité" Expression écrite (EE) và Production orale (EO).
 * Session tháng mới nhất là miễn phí, các tháng trước chỉ dành cho thành viên → phải tải bằng phiên đăng nhập.
 *
 * Dán vào Console trên tcfmentor.com (đã đăng nhập) → bấm nút → chọn D:\Francais\data.
 * Ghi data/EE/<slug>.html và data/EO/<slug>.html (ghi đè), rồi chạy:
 *   uv run --no-project --with beautifulsoup4 python -I tools/fetch_ee_eo.py
 * để tạo EE/session-*.md và EO/session-*.md.
 */
(() => {
  const LISTINGS = { EE: '/expression-ecrite-tcf-canada-preparation/', EO: '/production-orale-tcf-canada-preparation/' };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  document.getElementById('tcf-eeeo')?.remove();
  const box = document.createElement('div');
  box.id = 'tcf-eeeo';
  box.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:2147483647;width:360px;max-height:50vh;display:flex;' +
    'flex-direction:column;gap:8px;padding:12px;background:#1b4332;color:#fff;font:13px/1.4 system-ui;border-radius:10px';
  box.innerHTML = '<b>Lưu đề EE / EO</b><button style="padding:8px;border:0;border-radius:6px;background:#40916c;color:#fff;' +
    'font-weight:600;cursor:pointer">▶ Chọn thư mục data &amp; lưu</button>' +
    '<pre style="margin:0;overflow:auto;white-space:pre-wrap;background:#081c15;padding:6px;border-radius:6px"></pre>';
  document.body.appendChild(box);
  const logEl = box.querySelector('pre');
  const log = (s) => { logEl.textContent += s + '\n'; logEl.scrollTop = logEl.scrollHeight; console.log('[ee-eo]', s); };

  async function getHtml(path) {
    const r = await fetch(path, { credentials: 'include' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.text();
  }

  box.querySelector('button').onclick = async () => {
    let root;
    try { root = await showDirectoryPicker({ id: 'tcf-data', mode: 'readwrite' }); } catch { log('Chưa chọn thư mục.'); return; }
    let ok = 0, total = 0;
    for (const [kind, listing] of Object.entries(LISTINGS)) {
      const dir = await root.getDirectoryHandle(kind, { create: true });
      const doc = new DOMParser().parseFromString(await getHtml(listing), 'text/html');
      const paths = [...new Set([...doc.querySelectorAll('a[href]')]
        .filter((a) => /^Commencer l/i.test(a.textContent.trim()))
        .map((a) => new URL(a.getAttribute('href'), location.origin).pathname))];
      log(`${kind}: ${paths.length} session`);
      for (const p of paths) {
        total++;
        const slug = p.split('/').filter(Boolean).pop();
        try {
          const html = await getHtml(p);
          const n = (html.match(/role="tabpanel"/g) || []).length;
          if (html.includes('pmpro_content_message') || !n) throw new Error('trang bị khoá (chưa đăng nhập?)');
          const fh = await dir.getFileHandle(slug + '.html', { create: true });
          const w = await fh.createWritable(); await w.write(html); await w.close();
          ok++;
          log(`  ✔ ${slug.replace(/^sujets-dactualite-/, '')} (${n} combinaisons)`);
        } catch (e) { log(`  ✘ ${slug}: ${e.message}`); }
        await sleep(2000);
      }
    }
    log(`Xong: ${ok}/${total} trang.`);
  };
  log('Bấm nút và chọn D:\\Francais\\data.');
})();
