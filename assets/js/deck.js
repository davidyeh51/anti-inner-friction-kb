// =====================================================================
// 不內耗心理學知識庫 — 16:9 麥肯錫簡報互動引擎
// 支援：鍵盤換頁、URL #slide=N 跳轉、10 分鐘計時器、三段式講稿、Supabase 雲端筆記與書籤
// =====================================================================
(function () {
  let slides = [];
  let currentIndex = 0;
  let bookId = "";
  let timerId = null;
  let remainSec = 600;
  let bookmarks = new Set();

  const esc = (s) => window.AIFKB_AUTH.escapeHtml(s);

  function getSlideFromHash() {
    const m = window.location.hash.match(/slide=(\d+)/);
    if (!m) return 0;
    const n = parseInt(m[1], 10) - 1;
    return Math.max(0, Math.min(slides.length - 1, n));
  }

  function updateSlide(idx) {
    if (!slides.length) return;
    currentIndex = Math.max(0, Math.min(slides.length - 1, idx));
    slides.forEach((el, i) => el.classList.toggle("active", i === currentIndex));

    const num = currentIndex + 1;
    const pct = (num / slides.length) * 100;
    const counter = document.getElementById("slide-counter");
    const bar = document.getElementById("deck-progress-bar");
    if (counter) counter.textContent = `${num} / ${slides.length}`;
    if (bar) bar.style.width = `${pct}%`;

    const active = slides[currentIndex];
    const n1 = document.getElementById("note-conclusion");
    const n2 = document.getElementById("note-detail");
    const n3 = document.getElementById("note-transition");
    if (n1) n1.textContent = active.dataset.conclusion || "";
    if (n2) n2.textContent = active.dataset.detail || "";
    if (n3) n3.textContent = active.dataset.transition || "";

    const bmBtn = document.getElementById("btn-bookmark");
    if (bmBtn) {
      const isBm = bookmarks.has(num);
      bmBtn.textContent = isBm ? "★ 已收藏本頁" : "☆ 收藏本頁";
    }

    if (window.location.hash !== `#slide=${num}`) {
      history.replaceState(null, "", `#slide=${num}`);
    }
    loadSlideNotes(num);
  }

  function formatTime(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  function toggleTimer() {
    const pill = document.getElementById("deck-timer");
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
      if (pill) pill.title = "點擊開始 10 分鐘導讀計時";
      return;
    }
    if (remainSec <= 0) remainSec = 600;
    timerId = setInterval(() => {
      remainSec = Math.max(0, remainSec - 1);
      if (pill) pill.textContent = `⏱ ${formatTime(remainSec)}`;
      if (remainSec === 0) {
        clearInterval(timerId);
        timerId = null;
      }
    }, 1000);
  }

  async function loadBookmarks() {
    const user = window.AIFKB_AUTH.getUser();
    if (!user || !bookId) return;
    const { data } = await window.AIFKB_AUTH.getSupabase()
      .from("aifkb_bookmarks")
      .select("slide_no")
      .eq("book_id", bookId)
      .eq("user_email", user.email);
    bookmarks = new Set((data || []).map((r) => r.slide_no));
    updateSlide(currentIndex);
  }

  async function toggleBookmark() {
    const user = window.AIFKB_AUTH.getUser();
    if (!user || !bookId) return;
    const num = currentIndex + 1;
    const sb = window.AIFKB_AUTH.getSupabase();
    if (bookmarks.has(num)) {
      await sb.from("aifkb_bookmarks").delete().eq("book_id", bookId).eq("user_email", user.email).eq("slide_no", num);
      bookmarks.delete(num);
    } else {
      const title = slides[currentIndex]?.querySelector(".slide-action-title")?.textContent || `第 ${num} 頁`;
      await sb.from("aifkb_bookmarks").upsert({
        user_email: user.email,
        book_id: bookId,
        slide_no: num,
        label: title.slice(0, 80)
      });
      bookmarks.add(num);
    }
    updateSlide(currentIndex);
  }

  async function loadSlideNotes(slideNo) {
    const listEl = document.getElementById("slide-notes-list");
    if (!listEl || !bookId) return;
    const user = window.AIFKB_AUTH.getUser();
    if (!user) return;

    const { data, error } = await window.AIFKB_AUTH.getSupabase()
      .from("aifkb_notes")
      .select("*")
      .eq("book_id", bookId)
      .eq("slide_no", slideNo)
      .order("created_at", { ascending: false });

    if (error || !data || !data.length) {
      listEl.innerHTML = `<div style="font-size:12px;color:#94A3B8;margin-top:8px;">本頁尚無家庭共學筆記，歡迎記錄討論重點！</div>`;
      return;
    }

    const isAdmin = window.AIFKB_AUTH.isAdmin();
    listEl.innerHTML = data
      .map((n) => {
        const canDel = isAdmin || n.author_email.toLowerCase() === user.email.toLowerCase();
        return `
          <div class="note-item">
            <div>
              <div style="font-size:11px;color:#94A3B8;margin-bottom:2px;">${esc(n.author_name || n.author_email)} · ${new Date(n.created_at).toLocaleString("zh-TW")}</div>
              <div>${esc(n.content)}</div>
            </div>
            ${canDel ? `<button type="button" class="btn btn-ghost-light btn-sm" data-del-note="${esc(n.id)}">刪除</button>` : ""}
          </div>
        `;
      })
      .join("");
  }

  async function submitNote() {
    const input = document.getElementById("slide-note-input");
    const user = window.AIFKB_AUTH.getUser();
    if (!input || !user || !bookId) return;
    const content = input.value.trim();
    if (!content) return;
    const num = currentIndex + 1;

    const { error } = await window.AIFKB_AUTH.getSupabase().from("aifkb_notes").insert({
      book_id: bookId,
      slide_no: num,
      author_email: user.email,
      author_name: user.name || user.email,
      content
    });
    if (error) {
      alert("儲存筆記失敗：" + error.message);
      return;
    }
    input.value = "";
    loadSlideNotes(num);
  }

  function bindDeckEvents() {
    document.getElementById("btn-prev")?.addEventListener("click", () => updateSlide(currentIndex - 1));
    document.getElementById("btn-next")?.addEventListener("click", () => updateSlide(currentIndex + 1));
    document.getElementById("deck-timer")?.addEventListener("click", toggleTimer);
    document.getElementById("btn-bookmark")?.addEventListener("click", toggleBookmark);
    document.getElementById("btn-print")?.addEventListener("click", () => window.print());
    document.getElementById("btn-save-note")?.addEventListener("click", submitNote);

    document.querySelectorAll(".drawer-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".drawer-tab").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const target = btn.dataset.tab;
        document.getElementById("tab-speaker")?.classList.toggle("hidden", target !== "speaker");
        document.getElementById("tab-notes")?.classList.toggle("hidden", target !== "notes");
      });
    });

    document.addEventListener("click", async (e) => {
      const del = e.target.closest("[data-del-note]");
      if (del) {
        await window.AIFKB_AUTH.getSupabase().from("aifkb_notes").delete().eq("id", del.dataset.delNote);
        loadSlideNotes(currentIndex + 1);
      }
    });

    document.addEventListener("keydown", (e) => {
      if (["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") {
        e.preventDefault();
        updateSlide(currentIndex + 1);
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        updateSlide(currentIndex - 1);
      } else if (e.key === "Home") {
        updateSlide(0);
      } else if (e.key === "End") {
        updateSlide(slides.length - 1);
      }
    });

    window.addEventListener("hashchange", () => updateSlide(getSlideFromHash()));
  }

  window.addEventListener("aifkb:bootstrapped", () => {
    loadBookmarks();
    loadSlideNotes(currentIndex + 1);
  });

  document.addEventListener("DOMContentLoaded", async () => {
    bookId = document.body.dataset.bookId || "";
    slides = Array.from(document.querySelectorAll(".slide"));
    bindDeckEvents();
    updateSlide(getSlideFromHash());
    await window.AIFKB_AUTH.init();
  });
})();
