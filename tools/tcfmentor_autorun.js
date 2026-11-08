/* tcfmentor_autorun.js — làm tự động các đề CE/CO chưa có trong repo và lưu trang kết quả.
 *
 * Cách dùng:
 *   1. Mở https://tcfmentor.com (đã đăng nhập Premium) trong Chrome.
 *   2. F12 → Console → dán toàn bộ file này → Enter.
 *   3. Bấm nút "▶ Chọn thư mục & chạy" ở góc phải dưới, chọn D:\Francais\data.
 *   4. Có thể chuyển sang tab khác (hẹn giờ chạy trong Web Worker nên không bị Chrome làm chậm),
 *      chỉ đừng đóng tab này.
 *
 * Mỗi đề được mở trong iframe (cùng domain), bấm Start Quiz, chọn đáp án đầu tiên
 * cho cả 39 câu, Quiz Summary → Finish Quiz, chờ trang kết quả hiện đáp án đúng, rồi ghi:
 *   data/Compréhension écrite - Série NN - TCF Mentor.html
 *   data/Compréhension écrite - Série NN - TCF Mentor_files/<ảnh câu hỏi>
 * (cùng bố cục như Ctrl+S, nên dùng thẳng được với tools/extract_saved_quiz.py).
 * Đề nào đã có file .html trong thư mục data thì bỏ qua → chạy lại để tiếp tục khi bị dừng.
 */
(() => {
  // Đề đã có trong repo (CE/serie-NN, CO/serie-NN/answers.md) — bỏ qua.
  const DONE = {
    ce: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
    co: [4, 5, 6, 8, 10, 11, 12, 13],
  };
  const SERIES = { ce: 34, co: 30 };
  const KIND = {
    ce: { slug: 'comprehension-ecrite', name: 'Compréhension écrite' },
    co: { slug: 'comprehension-orale', name: 'Compréhension orale' },
  };
  const PAUSE_BETWEEN_QUIZZES = 5000; // ms, để không dồn request lên server
  const STEP = 250;                   // ms giữa các thao tác trong một đề

  // Hẹn giờ chạy trong Web Worker: Chrome chỉ bóp setTimeout của trang (tab ẩn → ~1 lần/phút),
  // còn timer trong worker vẫn chạy đúng giờ, nên chuyển sang tab khác script vẫn chạy nhanh.
  const timerWorker = new Worker(URL.createObjectURL(new Blob(
    ['onmessage = (e) => setTimeout(() => postMessage(e.data.id), e.data.ms);'], { type: 'text/javascript' })));
  const timerWaits = new Map();
  let timerSeq = 0;
  timerWorker.onmessage = (e) => { timerWaits.get(e.data)?.(); timerWaits.delete(e.data); };
  const sleep = (ms) => new Promise((r) => { const id = ++timerSeq; timerWaits.set(id, r); timerWorker.postMessage({ id, ms }); });
  const pad = (n) => String(n).padStart(2, '0');
  const visible = (el) => !!el && el.offsetParent !== null && getComputedStyle(el).display !== 'none';

  // ---------- UI ----------
  document.getElementById('tcf-auto')?.remove();
  const box = document.createElement('div');
  box.id = 'tcf-auto';
  box.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;width:380px;max-height:60vh;' +
    'display:flex;flex-direction:column;gap:8px;padding:12px;background:#0b2545;color:#fff;font:13px/1.4 system-ui;' +
    'border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,.35)';
  box.innerHTML = '<b>TCF auto-run</b><button id="tcf-go" style="padding:8px;border:0;border-radius:6px;' +
    'background:#1e88e5;color:#fff;font-weight:600;cursor:pointer">▶ Chọn thư mục &amp; chạy</button>' +
    '<button id="tcf-stop" style="padding:6px;border:0;border-radius:6px;background:#c62828;color:#fff;cursor:pointer">■ Dừng sau đề hiện tại</button>' +
    '<pre id="tcf-log" style="margin:0;overflow:auto;white-space:pre-wrap;background:#06172d;padding:6px;border-radius:6px;flex:1"></pre>';
  document.body.appendChild(box);
  const logEl = box.querySelector('#tcf-log');
  const log = (...a) => {
    const line = `[${new Date().toLocaleTimeString()}] ${a.join(' ')}`;
    console.log('[tcf-auto]', line);
    logEl.textContent += line + '\n';
    logEl.scrollTop = logEl.scrollHeight;
  };
  let stopRequested = false;
  box.querySelector('#tcf-stop').onclick = () => { stopRequested = true; log('Sẽ dừng sau đề hiện tại.'); };

  // ---------- helpers ----------
  // Đếm số lần thử thay vì giờ đồng hồ: khi tab bị ẩn, Chrome chỉ cho setTimeout chạy ~1 lần/phút,
  // nếu tính theo giờ thì đề sẽ bị báo lỗi "hết thời gian" dù trang không có vấn đề gì.
  async function waitFor(fn, timeout = 60000, what = 'điều kiện') {
    for (let tries = Math.ceil(timeout / 200); ; tries--) {
      let v;
      try { v = fn(); } catch (e) { v = null; }
      if (v) return v;
      if (tries <= 0) throw new Error('Hết thời gian chờ: ' + what);
      await sleep(200);
    }
  }

  async function fileExists(dir, name) {
    try { await dir.getFileHandle(name); return true; } catch { return false; }
  }

  async function writeFile(dir, name, data) {
    const fh = await dir.getFileHandle(name, { create: true });
    const w = await fh.createWritable();
    await w.write(data);
    await w.close();
  }

  function loadIframe(url) {
    document.getElementById('tcf-frame')?.remove();
    const f = document.createElement('iframe');
    f.id = 'tcf-frame';
    // phải có kích thước thật để offsetParent/visibility hoạt động
    f.style.cssText = 'position:fixed;left:0;top:0;width:1200px;height:900px;opacity:0.01;pointer-events:none;z-index:-1;border:0';
    return new Promise((resolve, reject) => {
      f.onload = () => resolve(f);
      f.onerror = reject;
      f.src = url;
      document.body.appendChild(f);
    });
  }

  // ---------- làm một đề ----------
  // Site đôi khi đá phiên đăng nhập (chuyển về /connexion/ hoặc Google) → chờ người dùng đăng nhập lại.
  function waitForUserRelogin() {
    log('⚠ Phiên đăng nhập hết hạn. Mở một tab mới, đăng nhập lại tcfmentor.com, rồi bấm "Tiếp tục".');
    const btn = document.createElement('button');
    btn.textContent = '↻ Tiếp tục';
    btn.style.cssText = 'padding:8px;border:0;border-radius:6px;background:#f9a825;color:#000;font-weight:600;cursor:pointer';
    box.insertBefore(btn, logEl);
    return new Promise((r) => { btn.onclick = () => { btn.remove(); r(); }; });
  }

  async function openQuiz(kind, n) {
    const path = `/quizzes/${KIND[kind].slug}-serie-${pad(n)}/`;
    for (;;) {
      const f = await loadIframe(location.origin + path);
      let doc = null;
      try { doc = f.contentDocument; } catch { /* sang domain khác (Google) */ }
      if (doc && doc.location.pathname === path) return f;
      await waitForUserRelogin();
    }
  }

  async function runQuiz(kind, n) {
    const f = await openQuiz(kind, n);
    const win = f.contentWindow;
    const doc = f.contentDocument;
    win.HTMLMediaElement.prototype.play = function () { return Promise.resolve(); }; // không phát audio CO
    if (win.jQuery) win.jQuery.fx.off = true; // tắt hiệu ứng chuyển câu (cũng bị làm chậm khi tab ẩn)

    const start = await waitFor(() => [...doc.querySelectorAll('input[name=startQuiz]')].find(visible), 30000, 'nút Start Quiz');
    const total = doc.querySelectorAll('li.wpProQuiz_listItem').length;
    if (!total) throw new Error('Không thấy câu hỏi (chưa đăng nhập / đề Premium bị khóa?)');
    start.click();
    await sleep(800);

    const items = [...doc.querySelectorAll('li.wpProQuiz_listItem')];
    for (let i = 0; i < items.length; i++) {
      const li = await waitFor(() => items.find(visible), 20000, `câu ${i + 1} hiện ra`);
      const idx = items.indexOf(li);
      const inputs = [...li.querySelectorAll('input.wpProQuiz_questionInput')];
      if (inputs.length && !inputs.some((x) => x.checked)) inputs[0].click(); // chọn đáp án đầu tiên
      await sleep(STEP);
      const next = await waitFor(
        () => [...li.querySelectorAll('input[name=next]')].find((b) => visible(b) && !b.disabled),
        10000, `nút Suivant câu ${idx + 1}`);
      next.click();
      await sleep(STEP);
      if (visible(doc.querySelector('.wpProQuiz_checkPage'))) break;
    }

    const finish = await waitFor(
      () => [...doc.querySelectorAll('input[name=endQuizSummary]')].find(visible), 20000, 'nút Finish Quiz');
    finish.click();
    log(`  ${kind.toUpperCase()} ${pad(n)}: đã nộp, chờ kết quả…`);

    // Kết quả xong khi mọi câu có đáp án đúng được đánh dấu
    await waitFor(() => {
      const res = doc.querySelector('.wpProQuiz_results');
      if (!visible(res) || !/answered correctly|répondu/i.test(res.textContent)) return false;
      return items.every((li) => li.querySelector('.wpProQuiz_answerCorrect, .wpProQuiz_answerCorrectIncomplete'));
    }, 120000, 'trang kết quả');
    const reshow = [...doc.querySelectorAll('input[name=reShowQuestion]')].find(visible);
    if (reshow) { reshow.click(); await sleep(1000); }

    const stat = (doc.querySelector('.wpProQuiz_results')?.textContent.match(/(\d+) of (\d+) Questions answered correctly/) || []).slice(1).join('/');
    return { doc, stat };
  }

  // ---------- lưu giống Ctrl+S ----------
  async function saveResult(dir, kind, n, doc) {
    const base = `${KIND[kind].name} - Série ${pad(n)} - TCF Mentor`;
    const filesDir = await dir.getDirectoryHandle(base + '_files', { create: true });
    const root = doc.documentElement.cloneNode(true);
    root.querySelectorAll('script, noscript, iframe').forEach((e) => e.remove());

    let nImg = 0;
    for (const img of root.querySelectorAll('.wpProQuiz_question_text img, .wpProQuiz_questionListItem img')) {
      const src = img.getAttribute('src');
      if (!src || src.startsWith('data:')) continue;
      const abs = new URL(src, location.origin);
      const fname = decodeURIComponent(abs.pathname.split('/').pop());
      try {
        if (!(await fileExists(filesDir, fname))) {
          const r = await fetch(abs.href, { credentials: 'include' });
          if (!r.ok) throw new Error('HTTP ' + r.status);
          await writeFile(filesDir, fname, await r.blob());
        }
        img.setAttribute('src', `./${encodeURIComponent(base + '_files')}/${encodeURIComponent(fname)}`);
        img.removeAttribute('srcset');
        nImg++;
      } catch (e) {
        log(`  ! không tải được ảnh ${fname}: ${e.message}`);
      }
    }
    const html = '<!DOCTYPE html>\n<!-- saved from url=' + doc.location.href + ' -->\n' + root.outerHTML;
    await writeFile(dir, base + '.html', new Blob([html], { type: 'text/html' }));
    return nImg;
  }

  // ---------- main ----------
  box.querySelector('#tcf-go').onclick = async () => {
    let dir;
    try {
      dir = await window.showDirectoryPicker({ id: 'tcf-data', mode: 'readwrite' });
    } catch (e) { log('Chưa chọn thư mục.'); return; }
    box.querySelector('#tcf-go').disabled = true;
    stopRequested = false;

    const todo = [];
    for (const kind of ['ce', 'co']) {
      for (let n = 1; n <= SERIES[kind]; n++) {
        if (DONE[kind].includes(n)) continue;
        const name = `${KIND[kind].name} - Série ${pad(n)} - TCF Mentor.html`;
        if (await fileExists(dir, name)) continue;
        todo.push([kind, n]);
      }
    }
    log(`Thư mục: ${dir.name} — còn ${todo.length} đề: ` + todo.map(([k, n]) => k.toUpperCase() + pad(n)).join(' '));

    let ok = 0;
    for (const [kind, n] of todo) {
      if (stopRequested) break;
      log(`${kind.toUpperCase()} ${pad(n)}: bắt đầu`);
      try {
        const { doc, stat } = await runQuiz(kind, n);
        const nImg = await saveResult(dir, kind, n, doc);
        ok++;
        log(`  ✔ đã lưu (${stat} đúng, ${nImg} ảnh)`);
      } catch (e) {
        log(`  ✘ lỗi: ${e.message}`);
      }
      document.getElementById('tcf-frame')?.remove();
      await sleep(PAUSE_BETWEEN_QUIZZES);
    }
    log(`Xong: ${ok}/${todo.length} đề.` + (stopRequested ? ' (đã dừng theo yêu cầu)' : ''));
    box.querySelector('#tcf-go').disabled = false;
  };

  window.__tcfAuto = { runQuiz, saveResult }; // để thử từng đề từ console
  log('Sẵn sàng. Bấm "Chọn thư mục & chạy" và chọn D:\\Francais\\data.');
})();
