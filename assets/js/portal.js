// =====================================================================
// 不內耗心理學知識庫 — 首頁門戶、全站關鍵字搜尋與管理者後台邏輯
// =====================================================================
(function () {
  let books = [...window.AIFKB_DEFAULT_BOOKS];
  let members = [];
  let activeCategory = "全部";

  const esc = (s) => window.AIFKB_AUTH.escapeHtml(s);

  function renderMetrics() {
    const pub = books.filter((b) => b.status === "published");
    const totalSlides = pub.reduce((acc, b) => acc + (b.slides_count || 0), 0);
    const totalSvgs = pub.reduce((acc, b) => acc + (b.svg_count || 0), 0);
    const elB = document.getElementById("metric-books");
    const elS = document.getElementById("metric-slides");
    const elV = document.getElementById("metric-svgs");
    if (elB) elB.textContent = `${pub.length} / ${books.length}`;
    if (elS) elS.textContent = `${totalSlides} 頁`;
    if (elV) elV.textContent = `${totalSvgs} 張`;
  }

  function renderCategoryTabs() {
    const wrap = document.getElementById("category-tabs");
    if (!wrap) return;
    const cats = ["全部", ...new Set(books.map((b) => b.category).filter(Boolean))];
    wrap.innerHTML = cats
      .map(
        (c) =>
          `<button type="button" class="tag-chip ${c === activeCategory ? "active" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`
      )
      .join("");
  }

  function renderBooks() {
    const grid = document.getElementById("book-grid");
    if (!grid) return;
    const filtered = activeCategory === "全部" ? books : books.filter((b) => b.category === activeCategory);

    if (!filtered.length) {
      grid.innerHTML = `<div class="panel-card">目前此分類尚無書目。</div>`;
      return;
    }

    grid.innerHTML = filtered
      .map((b) => {
        const isPub = b.status === "published" && b.deck_url;
        const tags = Array.isArray(b.tags) ? b.tags : [];
        return `
          <article class="book-card status-${esc(b.status)}">
            <div>
              <div class="book-top">
                <span class="book-code">${esc(b.code)} · ${esc(b.category)}</span>
                <span class="status-pill ${isPub ? "published" : "planned"}">${isPub ? "已發布 15 分鐘視覺簡報" : "預留擴充書目"}</span>
              </div>
              <h3 class="book-title">${esc(b.title)}</h3>
              <div class="book-author">作者：${esc(b.author || "待補")}${b.meeting_date ? ` ｜ 會議日期：${esc(b.meeting_date)}` : ""}</div>
              <p class="book-summary">${esc(b.summary)}</p>
            </div>
            <div>
              <div class="book-stats">
                <span>簡報頁數：<strong>${b.slides_count || 0} 頁</strong></span>
                <span>導讀節奏：<strong>${b.duration_min || 10} 分鐘</strong></span>
                <span>客製 SVG：<strong>${b.svg_count || 0} 張</strong></span>
              </div>
              <div class="book-tags">
                ${tags.slice(0, 6).map((t) => `<span class="book-tag">#${esc(t)}</span>`).join("")}
              </div>
              <div>
                ${
                  isPub
                    ? `<a class="btn btn-primary" style="width:100%" href="${esc(b.deck_url)}">進入麥肯錫 15 分鐘 SVG 簡報 →</a>`
                    : `<button type="button" class="btn btn-outline" style="width:100%" disabled>架構已預留・待後續讀書會匯入</button>`
                }
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function highlight(text, kw) {
    const safe = esc(text);
    if (!kw) return safe;
    const pattern = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return safe.replace(new RegExp(`(${pattern})`, "gi"), "<mark>$1</mark>");
  }

  function runSearch(rawQuery) {
    const q = (rawQuery || "").trim();
    const box = document.getElementById("search-results");
    const countEl = document.getElementById("search-count");
    const listEl = document.getElementById("search-result-list");
    if (!box || !listEl) return;

    if (!q) {
      box.classList.add("hidden");
      listEl.innerHTML = "";
      return;
    }

    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = (window.AIFKB_SEARCH_INDEX || []).filter((item) => {
      const hay = `${item.book_title} ${item.chapter} ${item.title} ${item.text}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });

    box.classList.remove("hidden");
    countEl.textContent = `找到 ${matches.length} 筆符合「${q}」的簡報頁面（點擊直接跳轉至該頁）`;

    if (!matches.length) {
      listEl.innerHTML = `<div style="font-size:13px;color:var(--slate-600);">查無相符內容，建議嘗試：理障、風來疏竹、五分哲學、DOES、情緒ABC、親職化、情感吸血鬼、冥想。</div>`;
      return;
    }

    listEl.innerHTML = matches
      .map(
        (m) => `
        <a class="result-card" href="${esc(m.url)}#slide=${m.slide}">
          <div class="result-meta">${esc(m.code)} ${esc(m.book_title)} · 第 ${m.slide} 頁（${esc(m.chapter)}）</div>
          <div class="result-title">${highlight(m.title, terms[0])}</div>
          <div class="result-snippet">${highlight(m.text.slice(0, 96) + "…", terms[0])}</div>
        </a>
      `
      )
      .join("");
  }

  async function loadRecentNotes() {
    const listEl = document.getElementById("recent-notes-list");
    if (!listEl) return;
    const sb = window.AIFKB_AUTH.getSupabase();
    const { data, error } = await sb
      .from("aifkb_notes")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(8);

    if (error || !data || !data.length) {
      listEl.innerHTML = `<div style="font-size:13px;color:var(--slate-500);">目前尚無家庭共學筆記。進入任一書籍簡報即可在各頁下方留下共學心得並自動同步雲端！</div>`;
      return;
    }

    const bookMap = Object.fromEntries(books.map((b) => [b.id, b]));
    listEl.innerHTML = data
      .map((n) => {
        const b = bookMap[n.book_id];
        const link = b?.deck_url ? `${b.deck_url}#slide=${n.slide_no}` : "#";
        return `
          <div style="padding:12px 14px;border:1px solid var(--slate-200);border-radius:8px;margin-bottom:10px;background:var(--paper);">
            <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--slate-500);margin-bottom:4px;">
              <span><strong>${esc(n.author_name || n.author_email)}</strong> · <a href="${esc(link)}" style="color:var(--teal-600);font-weight:700;">${esc(b?.title || n.book_id)} 第 ${n.slide_no} 頁</a></span>
              <span>${new Date(n.created_at).toLocaleString("zh-TW")}</span>
            </div>
            <div style="font-size:14px;color:var(--slate-900);">${esc(n.content)}</div>
          </div>
        `;
      })
      .join("");
  }

  function renderAdminMembers() {
    const tbody = document.getElementById("admin-members-tbody");
    if (!tbody) return;
    tbody.innerHTML = members
      .map((m) => {
        const isPrimary = m.email.toLowerCase() === window.AIFKB_CONFIG.ADMIN_EMAIL.toLowerCase();
        return `
          <tr>
            <td><strong>${esc(m.name || "—")}</strong><br><span style="color:var(--slate-500);font-size:12px;">${esc(m.email)}</span></td>
            <td><span class="role-badge ${m.role === "admin" ? "admin" : "user"}">${m.role === "admin" ? "管理者" : "使用者"}</span></td>
            <td>${m.active ? "啟用中" : "已停用"}</td>
            <td>
              ${
                isPrimary
                  ? `<span style="font-size:12px;color:var(--slate-500);">主管理者</span>`
                  : `<button type="button" class="btn btn-outline btn-sm" data-toggle-role="${esc(m.email)}" data-cur-role="${esc(m.role)}">切換角色</button>
                     <button type="button" class="btn btn-outline btn-sm" data-toggle-active="${esc(m.email)}" data-cur-active="${m.active}">${m.active ? "停用" : "啟用"}</button>`
              }
            </td>
          </tr>
        `;
      })
      .join("");
  }

  async function bindEvents() {
    const searchInput = document.getElementById("global-search");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => runSearch(e.target.value));
    }

    document.getElementById("clear-search-btn")?.addEventListener("click", () => {
      if (searchInput) searchInput.value = "";
      runSearch("");
    });

    document.addEventListener("click", async (e) => {
      const hotTag = e.target.closest("[data-hot]");
      if (hotTag && searchInput) {
        searchInput.value = hotTag.dataset.hot;
        runSearch(searchInput.value);
        return;
      }

      const catBtn = e.target.closest("[data-cat]");
      if (catBtn) {
        activeCategory = catBtn.dataset.cat;
        renderCategoryTabs();
        renderBooks();
        return;
      }

      const roleBtn = e.target.closest("[data-toggle-role]");
      if (roleBtn && window.AIFKB_AUTH.isAdmin()) {
        const email = roleBtn.dataset.toggleRole;
        const nextRole = roleBtn.dataset.curRole === "admin" ? "user" : "admin";
        const { error } = await window.AIFKB_AUTH.getSupabase()
          .from("aifkb_members")
          .update({ role: nextRole, updated_at: new Date().toISOString() })
          .eq("email", email);
        if (!error) await window.AIFKB_AUTH.runBootstrap();
        return;
      }

      const actBtn = e.target.closest("[data-toggle-active]");
      if (actBtn && window.AIFKB_AUTH.isAdmin()) {
        const email = actBtn.dataset.toggleActive;
        const nextActive = actBtn.dataset.curActive !== "true";
        const { error } = await window.AIFKB_AUTH.getSupabase()
          .from("aifkb_members")
          .update({ active: nextActive, updated_at: new Date().toISOString() })
          .eq("email", email);
        if (!error) await window.AIFKB_AUTH.runBootstrap();
      }
    });

    document.getElementById("admin-add-book-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!window.AIFKB_AUTH.isAdmin()) return;
      const fd = new FormData(e.target);
      const code = String(fd.get("code") || "").trim().toUpperCase();
      const id = code.toLowerCase();
      const title = String(fd.get("title") || "").trim();
      const author = String(fd.get("author") || "").trim();
      const category = String(fd.get("category") || "心理學").trim();
      const summary = String(fd.get("summary") || "").trim();
      if (!code || !title) return;

      const { error } = await window.AIFKB_AUTH.getSupabase().from("aifkb_books").upsert({
        id,
        code,
        title,
        author,
        category,
        status: "planned",
        summary,
        tags: [category, "預留擴充"],
        sort_order: books.length + 1
      });
      if (error) {
        alert("新增書目失敗：" + error.message);
        return;
      }
      e.target.reset();
      await window.AIFKB_AUTH.runBootstrap();
    });
  }

  window.addEventListener("aifkb:bootstrapped", (ev) => {
    const data = ev.detail || {};
    if (Array.isArray(data.books) && data.books.length) {
      books = data.books;
    }
    if (Array.isArray(data.members)) {
      members = data.members;
    }
    renderMetrics();
    renderCategoryTabs();
    renderBooks();
    renderAdminMembers();
    loadRecentNotes();
  });

  document.addEventListener("DOMContentLoaded", async () => {
    bindEvents();
    renderMetrics();
    renderCategoryTabs();
    renderBooks();
    await window.AIFKB_AUTH.init();
  });
})();
