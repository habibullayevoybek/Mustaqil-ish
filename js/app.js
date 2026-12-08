(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const store = {
    get(k, f) {
      try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch { return f; }
    },
    set(k, v) { localStorage.setItem(k, JSON.stringify(v)); },
  };

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (n) => Number(n).toLocaleString("ru-RU").replace(/ |,/g, " ");
  const initials = (n) => n.trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9Ѐ-ӿ]+/gi, "-").replace(/^-|-$/g, "").slice(0, 60) || "material";

  const subjectById = Object.fromEntries(SUBJECTS.map((s) => [s.id, s]));
  const typeById = Object.fromEntries(TYPES.map((t) => [t.id, t]));
  const methodById = Object.fromEntries(METHODS.map((m) => [m.id, m]));

  const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
  const fmtDate = (iso) => {
    const d = new Date(iso);
    return `${d.getDate()}-${MONTHS[d.getMonth()]}, ${d.getFullYear()}`;
  };

  const PAGE = 9;
  const DEFAULTS = { query: "", type: "all", subject: "all", grade: "all", format: "all" };

  const state = {
    f: { ...DEFAULTS },
    sort: "new",
    shown: PAGE,
    saved: new Set(store.get("mt_saved", [])),
    own: store.get("mt_own", []),
    plan: null,
  };

  const all = () => [...state.own, ...MATERIALS];

  function options(sel, items, allLabel) {
    sel.innerHTML = (allLabel ? `<option value="all">${allLabel}</option>` : "") +
      items.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join("");
  }

  function initSelects() {
    const subj = SUBJECTS.map((s) => [s.id, s.name]);
    const grades = GRADES.map((g) => [g, `${g}-sinf`]);
    const types = TYPES.map((t) => [t.id, t.name]);
    const formats = FORMATS.map((f) => [f, f]);
    options($("#fSubject"), subj, "Barcha fanlar");
    options($("#fGrade"), grades, "Barcha sinflar");
    options($("#fFormat"), formats, "Barcha formatlar");
    options($("#bSubject"), subj);
    options($("#bGrade"), grades);
    options($("#aSubject"), subj);
    options($("#aGrade"), grades);
    options($("#aType"), types);
    options($("#aFormat"), formats);
    $("#bGrade").value = "7";
  }

  function renderTabs() {
    const list = all();
    const count = (id) => id === "all" ? list.length : list.filter((m) => m.type === id).length;
    const tabs = [{ id: "all", name: "Barchasi", icon: "✨" }, ...TYPES];
    $("#typeTabs").innerHTML = tabs.map((t) => `
      <button class="tab ${state.f.type === t.id ? "active" : ""}" data-type="${t.id}" role="tab">
        <span>${t.icon}</span>${t.name}<small>${count(t.id)}</small>
      </button>`).join("");
  }

  function renderQuick() {
    $("#quickTags").innerHTML = `<span>Ommabop:</span>` +
      QUICK_TAGS.map((t) => `<button type="button" data-quick="${esc(t)}">${esc(t)}</button>`).join("");
  }

  function filtered() {
    const { query, type, subject, grade, format } = state.f;
    const q = query.trim().toLowerCase();
    const list = all().filter((m) => {
      if (type !== "all" && m.type !== type) return false;
      if (subject !== "all" && m.subject !== subject) return false;
      if (grade !== "all" && String(m.grade) !== String(grade)) return false;
      if (format !== "all" && m.format !== format) return false;
      if (q) {
        const hay = `${m.title} ${m.description} ${m.author} ${subjectById[m.subject].name} ${typeById[m.type].name} ${m.grade}-sinf`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const sorters = {
      new: (a, b) => new Date(b.date) - new Date(a.date) || b.id - a.id,
      popular: (a, b) => b.downloads - a.downloads,
      rating: (a, b) => b.rating - a.rating || b.downloads - a.downloads,
      az: (a, b) => a.title.localeCompare(b.title, "uz"),
    };
    return list.sort(sorters[state.sort]);
  }

  const bookmarkSVG = `<svg viewBox="0 0 24 24"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1z"/></svg>`;

  function card(m, i) {
    const s = subjectById[m.subject];
    const t = typeById[m.type];
    const saved = state.saved.has(m.id);
    return `
      <article class="mcard" data-id="${m.id}" style="--c:${s.color};animation-delay:${(i % PAGE) * 45}ms">
        <div class="mcard__top">
          <span class="mcard__type">${t.icon} ${t.name}</span>
          <button class="save-btn ${saved ? "active" : ""}" data-save="${m.id}" aria-label="Saqlash" title="Saqlash">${bookmarkSVG}</button>
          <span class="mcard__icon">${s.icon}</span>
          <div class="mcard__subject">${esc(s.name)} · ${m.grade}-sinf</div>
          <h3 class="mcard__title">${esc(m.title)}</h3>
        </div>
        <div class="mcard__body">
          <p class="mcard__desc">${esc(m.description)}</p>
          <div class="mcard__tags">
            <span class="tag tag--format">${m.format}</span>
            ${m.pages ? `<span class="tag">${m.pages} bet</span>` : ""}
            <span class="tag">${m.size}</span>
          </div>
          <div class="mcard__foot">
            <span>${esc(m.author)}</span>
            <span class="meta"><span class="rating">★ ${m.rating.toFixed(1)}</span><span>⬇ ${num(m.downloads)}</span></span>
          </div>
        </div>
      </article>`;
  }

  function renderGrid() {
    const list = filtered();
    $("#grid").innerHTML = list.slice(0, state.shown).map(card).join("");
    $("#count").textContent = list.length;
    $("#empty").classList.toggle("hidden", list.length > 0);
    $("#loadMore").classList.toggle("hidden", list.length <= state.shown);
    renderChips();
  }

  function renderChips() {
    const f = state.f;
    const chips = [];
    if (f.query) chips.push(["query", `«${f.query}»`]);
    if (f.type !== "all") chips.push(["type", typeById[f.type].name]);
    if (f.subject !== "all") chips.push(["subject", subjectById[f.subject].name]);
    if (f.grade !== "all") chips.push(["grade", `${f.grade}-sinf`]);
    if (f.format !== "all") chips.push(["format", f.format]);
    $("#chips").innerHTML = chips.map(([k, l]) => `<button class="chip" data-clear="${k}">${esc(l)} ✕</button>`).join("");
  }

  function syncInputs() {
    const f = state.f;
    $("#fQuery").value = f.query;
    $("#fSubject").value = f.subject;
    $("#fGrade").value = f.grade;
    $("#fFormat").value = f.format;
    $$("#typeTabs .tab").forEach((b) => b.classList.toggle("active", b.dataset.type === f.type));
    $$("#subjectGrid .subject").forEach((b) => b.classList.toggle("active", b.dataset.subject === f.subject));
  }

  function apply(patch = {}, scroll = false) {
    Object.assign(state.f, patch);
    state.shown = PAGE;
    syncInputs();
    renderGrid();
    if (scroll) $("#materials").scrollIntoView({ behavior: "smooth" });
  }

  function renderSubjects() {
    const list = all();
    const max = Math.max(...SUBJECTS.map((s) => list.filter((m) => m.subject === s.id).length), 1);
    $("#subjectGrid").innerHTML = SUBJECTS.map((s, i) => {
      const c = list.filter((m) => m.subject === s.id).length;
      return `
        <button class="subject reveal ${state.f.subject === s.id ? "active" : ""}" data-subject="${s.id}" style="--c:${s.color};--p:${Math.round((c / max) * 100)}%;transition-delay:${i * 40}ms">
          <span class="subject__icon">${s.icon}</span>
          <span class="subject__info">
            <b>${s.name}</b>
            <small>${c} ta material</small>
            <span class="subject__bar"><i></i></span>
          </span>
        </button>`;
    }).join("");
    observe($$("#subjectGrid .reveal"));
  }

  function renderMethods() {
    $("#methodGrid").innerHTML = METHODS.map((m, i) => `
      <button class="method reveal" data-method="${m.id}" style="--c:${m.color};transition-delay:${(i % 4) * 60}ms">
        <div class="method__head">
          <span class="method__icon">${m.icon}</span>
          <h3>${m.name}</h3>
        </div>
        <p>${m.goal}</p>
        <div class="method__meta">
          <span class="tag">⏱ ${m.time}</span>
          <span class="tag">👥 ${m.group}</span>
        </div>
        <span class="method__more">Yo'riqnomani ochish <span>→</span></span>
      </button>`).join("");
    $("#bMethods").innerHTML = METHODS.map((m) => `
      <label class="check-chip"><input type="checkbox" name="methods" value="${m.id}" /><span>${m.icon} ${m.name}</span></label>`).join("");
  }

  function openMethod(id) {
    const m = methodById[id];
    if (!m) return;
    $("#methodBody").innerHTML = `
      <div class="method-detail" style="--c:${m.color}">
        <span class="method__icon">${m.icon}</span>
        <h2>${m.name}</h2>
        <p>${m.goal}</p>
        <div class="method__meta">
          <span class="tag">⏱ ${m.time}</span>
          <span class="tag">👥 ${m.group}</span>
          <span class="tag">📍 ${m.stage}</span>
        </div>
        <ol class="steps">${m.steps.map((s) => `<li>${s}</li>`).join("")}</ol>
        <div class="tip"><b>Maslahat:</b> ${m.tip}</div>
      </div>`;
    openLayer($("#methodModal"));
  }

  function openMaterial(id) {
    const m = all().find((x) => x.id === id);
    if (!m) return;
    const s = subjectById[m.subject];
    const t = typeById[m.type];
    const saved = state.saved.has(m.id);
    $("#materialBody").innerHTML = `
      <div style="--c:${s.color}">
        <div class="detail__hero">
          <span class="mcard__type">${t.icon} ${t.name}</span>
          <h2>${esc(m.title)}</h2>
          <p>${esc(m.description)}</p>
        </div>
        <div class="detail__body">
          <div class="detail__main">
            <h4>Material tarkibi</h4>
            <ul class="detail__list">${m.contents.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
            <h4>Kimlar uchun</h4>
            <p style="color:var(--muted)">${esc(s.name)} fani o'qituvchilari, ${m.grade}-sinf o'quvchilari bilan ishlash uchun. Materialni sinf darajasiga moslashtirib qo'llash tavsiya etiladi.</p>
          </div>
          <aside class="detail__side">
            <div class="props">
              <div><span>Fan</span><b>${esc(s.name)}</b></div>
              <div><span>Sinf</span><b>${m.grade}-sinf</b></div>
              <div><span>Format</span><b>${m.format}</b></div>
              ${m.pages ? `<div><span>Hajmi</span><b>${m.pages} bet</b></div>` : ""}
              <div><span>Fayl</span><b>${m.size}</b></div>
              <div><span>Sana</span><b>${fmtDate(m.date)}</b></div>
              <div><span>Reyting</span><b class="rating">★ ${m.rating.toFixed(1)}</b></div>
            </div>
            <div class="author">
              <span class="avatar">${initials(m.author)}</span>
              <div><b>${esc(m.author)}</b><small>⬇ ${num(m.downloads)} marta yuklab olingan</small></div>
            </div>
            <button class="btn btn--primary btn--block" data-download="${m.id}">⬇ Yuklab olish</button>
            <button class="btn btn--ghost btn--block" data-save="${m.id}">${saved ? "★ Saqlangan" : "☆ Saqlash"}</button>
            <button class="btn btn--ghost btn--block" data-share="${m.id}">🔗 Havolani nusxalash</button>
          </aside>
        </div>
      </div>`;
    openLayer($("#materialModal"));
  }

  function docShell(title, body) {
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title>
      <style>body{font-family:Calibri,Arial,sans-serif;font-size:12pt;line-height:1.5;color:#1d2131}h1{font-size:20pt;color:#3454d1;margin:0 0 6pt}h2{font-size:13pt;color:#ff7a45;margin:16pt 0 6pt}table{border-collapse:collapse;width:100%}td,th{border:1px solid #c9c4b8;padding:6pt;text-align:left;vertical-align:top}th{background:#efe9dd}.muted{color:#676c80}</style>
      </head><body>${body}</body></html>`;
  }

  function download(filename, html) {
    const blob = new Blob(["﻿", html], { type: "application/msword" });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href: url, download: filename });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function downloadMaterial(id) {
    const m = all().find((x) => x.id === id);
    if (!m) return;
    const s = subjectById[m.subject];
    const t = typeById[m.type];
    const body = `
      <h1>${esc(m.title)}</h1>
      <p class="muted">${esc(t.name)} · ${esc(s.name)} · ${m.grade}-sinf · Muallif: ${esc(m.author)}</p>
      <h2>Tavsif</h2><p>${esc(m.description)}</p>
      <h2>Tarkibi</h2><ol>${m.contents.map((c) => `<li>${esc(c)}</li>`).join("")}</ol>
      <p class="muted">Manba: Metodika — pedagoglar uchun metodik materiallar platformasi</p>`;
    download(`${slug(m.title)}.doc`, docShell(m.title, body));
    m.downloads++;
    renderGrid();
    toast("Fayl yuklab olinmoqda");
  }

  function toggleSave(id) {
    if (state.saved.has(id)) {
      state.saved.delete(id);
      toast("Saqlanganlardan olib tashlandi");
    } else {
      state.saved.add(id);
      toast("★ Saqlanganlarga qo'shildi");
    }
    store.set("mt_saved", [...state.saved]);
    refreshSaved(id);
  }

  function refreshSaved(id) {
    const on = state.saved.has(id);
    $$(`[data-save="${id}"]`).forEach((b) => {
      if (b.classList.contains("save-btn")) b.classList.toggle("active", on);
      else b.textContent = on ? "★ Saqlangan" : "☆ Saqlash";
    });
    const badge = $("#savedCount");
    badge.textContent = state.saved.size;
    badge.classList.toggle("show", state.saved.size > 0);
    renderSavedList();
  }

  function renderSavedList() {
    const items = all().filter((m) => state.saved.has(m.id));
    $("#savedList").innerHTML = items.length
      ? items.map((m) => {
          const s = subjectById[m.subject];
          return `
            <div class="saved-item" data-open="${m.id}" style="--c:${s.color}">
              <span class="saved-item__icon">${s.icon}</span>
              <div class="saved-item__info"><b>${esc(m.title)}</b><small>${typeById[m.type].name} · ${m.grade}-sinf</small></div>
              <button class="saved-item__remove" data-save="${m.id}" aria-label="O'chirish">✕</button>
            </div>`;
        }).join("")
      : `<div class="drawer__empty"><div>🔖</div>Hozircha saqlangan material yo'q.<br />Kartadagi belgini bosib saqlang.</div>`;
  }

  const STAGES = [
    { name: "Tashkiliy qism", share: 2, color: "#9aa0b6", text: "Salomlashish, davomatni aniqlash, o'quvchilarni darsga tayyorlash." },
    { name: "Takrorlash va motivatsiya", share: 5, color: "#1f8ad1", text: "Uy vazifasini tekshirish, o'tgan mavzuni takrorlash va yangi mavzuga qiziqish uyg'otish." },
    { name: "Yangi mavzu bayoni", share: 15, color: "#3454d1", text: "Mavzuni tushuntirish, ko'rgazmali vositalar va misollardan foydalanish." },
    { name: "Mustahkamlash", share: 13, color: "#17a375", text: "Mavzuni amaliy topshiriqlar va savollar orqali mustahkamlash." },
    { name: "Baholash va refleksiya", share: 5, color: "#f5a524", text: "O'quvchilar faolligini baholash, dars yuzasidan fikr almashish." },
    { name: "Uyga vazifa", share: 5, color: "#e0573b", text: "Uyga vazifani tushuntirish va yo'l-yo'riq berish." },
  ];

  const KIND_TUNE = {
    "Yangi bilim beruvchi": [0, 0, 3, -2, -1, 0],
    "Mustahkamlash": [0, 2, -7, 6, -1, 0],
    "Aralash dars": [0, 0, 0, 0, 0, 0],
    "Nazorat darsi": [0, -3, -10, 16, -1, -2],
  };

  function buildPlan(data) {
    const total = Number(data.duration);
    const tune = KIND_TUNE[data.kind] || KIND_TUNE["Aralash dars"];
    const base = STAGES.map((s, i) => Math.max(1, s.share + tune[i]));
    const sum = base.reduce((a, b) => a + b, 0);
    const mins = base.map((b) => Math.max(1, Math.round((b / sum) * total)));
    mins[2] += total - mins.reduce((a, b) => a + b, 0);
    const stages = STAGES.map((s, i) => ({ ...s, min: mins[i], method: null }));
    if (data.kind === "Nazorat darsi") {
      Object.assign(stages[2], { name: "Yo'riqnoma va qisqa takrorlash", text: "Nazorat ishi tartibi, baholash mezonlari va vaqt bilan tanishtirish." });
      Object.assign(stages[3], { name: "Nazorat ishi", text: "Test, yozma ish yoki amaliy topshiriq orqali bilimlarni tekshirish." });
    }
    const SLOT = { "Motivatsiya": 1, "Yangi mavzu": 2, "Mustahkamlash": 3, "Refleksiya": 4 };
    data.methods.map((id) => methodById[id]).forEach((m) => {
      const order = [SLOT[m.stage] ?? 2, 2, 3, 1, 4];
      const slot = order.find((i) => !stages[i].method);
      if (slot !== undefined) stages[slot].method = m;
    });
    const subject = subjectById[data.subject];
    const topic = data.topic.trim();
    return {
      subject, grade: data.grade, topic, kind: data.kind, total, stages,
      equipment: data.equipment.trim() || "Doska, darslik, tarqatma materiallar, proyektor",
      goals: [
        ["Ta'limiy", `o'quvchilarga «${topic}» mavzusi bo'yicha bilim berish va asosiy tushunchalarni o'zlashtirishlarini ta'minlash.`],
        ["Tarbiyaviy", "o'quvchilarda mas'uliyat, jamoada ishlash va bir-birini hurmat qilish ko'nikmalarini tarbiyalash."],
        ["Rivojlantiruvchi", "mustaqil fikrlash, tahlil qilish va o'z fikrini erkin bayon etish qobiliyatini rivojlantirish."],
      ],
    };
  }

  function renderPlan(p) {
    $("#planOutput").innerHTML = `
      <div class="plan">
        <div class="plan__head">
          <div>
            <h3>${esc(p.topic)}</h3>
            <p>${esc(p.subject.name)} · ${p.grade}-sinf · ${esc(p.kind)} · ${p.total} daqiqa</p>
          </div>
          <div class="plan__actions">
            <button class="btn btn--primary btn--sm" id="planDownload" type="button">⬇ Word</button>
            <button class="btn btn--ghost btn--sm" id="planPrint" type="button">🖨 Chop etish</button>
            <button class="btn btn--ghost btn--sm" id="planCopy" type="button">📋 Nusxa</button>
          </div>
        </div>
        <div class="plan__section">
          <h4>Dars maqsadlari</h4>
          <ul class="plan__goals">${p.goals.map(([k, v]) => `<li><b>${k}:</b> ${esc(v)}</li>`).join("")}</ul>
        </div>
        <div class="plan__section">
          <h4>Jihozlar</h4>
          <p>${esc(p.equipment)}</p>
        </div>
        <div class="plan__section">
          <h4>Dars bosqichlari</h4>
          <div class="timeline-bar">${p.stages.map((s, i) => `<i style="--c:${s.color};flex:${s.min};animation-delay:${i * 80}ms" title="${s.name}: ${s.min} daq"></i>`).join("")}</div>
          <ol class="stages">
            ${p.stages.map((s, i) => `
              <li class="stage" style="--c:${s.color}">
                <span class="stage__num">${i + 1}</span>
                <div>
                  <b>${s.name}</b>
                  <p>${s.method ? `${s.text} ${s.method.name} metodi orqali: ${s.method.goal.charAt(0).toLowerCase()}${s.method.goal.slice(1)}` : s.text}</p>
                  ${s.method ? `<span class="stage__method">${s.method.icon} ${s.method.name}</span>` : ""}
                </div>
                <span class="stage__time">${s.min} daq</span>
              </li>`).join("")}
          </ol>
        </div>
      </div>`;
  }

  function planDocBody(p) {
    return `
      <h1>${esc(p.topic)}</h1>
      <p class="muted">Fan: ${esc(p.subject.name)} · Sinf: ${p.grade} · Dars turi: ${esc(p.kind)} · Davomiyligi: ${p.total} daqiqa</p>
      <h2>Dars maqsadlari</h2>
      <ul>${p.goals.map(([k, v]) => `<li><b>${k}:</b> ${esc(v)}</li>`).join("")}</ul>
      <h2>Jihozlar</h2><p>${esc(p.equipment)}</p>
      <h2>Dars bosqichlari</h2>
      <table><tr><th>№</th><th>Bosqich</th><th>Mazmuni</th><th>Metod</th><th>Vaqt</th></tr>
      ${p.stages.map((s, i) => `<tr><td>${i + 1}</td><td>${s.name}</td><td>${s.method ? s.method.steps.join(" ") : s.text}</td><td>${s.method ? s.method.name : "—"}</td><td>${s.min} daq</td></tr>`).join("")}
      </table>`;
  }

  function planText(p) {
    return [
      p.topic,
      `${p.subject.name}, ${p.grade}-sinf, ${p.kind}, ${p.total} daqiqa`,
      "",
      "Maqsadlar:",
      ...p.goals.map(([k, v]) => `- ${k}: ${v}`),
      "",
      `Jihozlar: ${p.equipment}`,
      "",
      "Bosqichlar:",
      ...p.stages.map((s, i) => `${i + 1}. ${s.name} (${s.min} daq)${s.method ? ` — ${s.method.name}` : ""}`),
    ].join("\n");
  }

  function printPlan(p) {
    const w = window.open("", "_blank");
    if (!w) return toast("Brauzer yangi oynani blokladi");
    w.document.write(docShell(p.topic, planDocBody(p)));
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 300);
  }

  async function copyText(text, okMsg) {
    try {
      await navigator.clipboard.writeText(text);
      toast(okMsg);
    } catch {
      const ta = Object.assign(document.createElement("textarea"), { value: text });
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      toast(okMsg);
    }
  }

  const rules = {
    title: (v) => v.trim().length >= 5 || "Kamida 5 ta belgi kiriting",
    description: (v) => v.trim().length >= 20 || "Kamida 20 ta belgi yozing",
    author: (v) => v.trim().split(/\s+/).length >= 2 || "Familiya va ismni kiriting",
    topic: (v) => v.trim().length >= 3 || "Dars mavzusini kiriting",
  };

  function check(el) {
    const rule = rules[el.name];
    if (!rule) return true;
    const r = rule(el.value);
    const field = el.closest(".field");
    field.classList.toggle("invalid", r !== true);
    const err = $(".field__error", field);
    if (err) err.textContent = r === true ? "" : r;
    return r === true;
  }

  function onAdd(e) {
    e.preventDefault();
    const form = e.target;
    const ok = $$("[name]", form).map(check).every(Boolean);
    if (!ok) {
      $(".field.invalid [name]", form)?.focus();
      return toast("Iltimos, maydonlarni to'g'ri to'ldiring");
    }
    const d = Object.fromEntries(new FormData(form));
    const m = {
      id: Date.now(),
      title: d.title.trim(),
      subject: d.subject,
      grade: Number(d.grade),
      type: d.type,
      format: d.format,
      pages: d.format === "MP4" ? 0 : 1,
      size: "—",
      downloads: 0,
      rating: 5,
      author: d.author.trim(),
      date: new Date().toISOString().slice(0, 10),
      description: d.description.trim(),
      contents: ["Muallif tomonidan yuklangan material", "Tavsifga qarang"],
      own: true,
    };
    state.own.unshift(m);
    store.set("mt_own", state.own);
    form.reset();
    closeLayer($("#addModal"));
    state.sort = "new";
    $("#sort").value = "new";
    renderTabs();
    renderSubjects();
    apply({ ...DEFAULTS }, true);
    toast("✓ Material muvaffaqiyatli joylandi");
  }

  function onBuild(e) {
    e.preventDefault();
    const form = e.target;
    if (!check(form.topic)) {
      form.topic.focus();
      return;
    }
    const d = Object.fromEntries(new FormData(form));
    d.methods = $$('input[name="methods"]:checked', form).map((c) => c.value);
    state.plan = buildPlan(d);
    renderPlan(state.plan);
    if (innerWidth < 1080) $("#planOutput").scrollIntoView({ behavior: "smooth", block: "start" });
    toast("Dars rejasi tayyor");
  }

  let lastFocus = null;
  function openLayer(el) {
    lastFocus = document.activeElement;
    el.classList.add("open");
    el.setAttribute("aria-hidden", "false");
    document.body.classList.add("lock");
    setTimeout(() => $(".modal__close", el)?.focus(), 60);
  }
  function closeLayer(el) {
    el.classList.remove("open");
    el.setAttribute("aria-hidden", "true");
    if (!$(".modal.open, .drawer.open")) document.body.classList.remove("lock");
    lastFocus?.focus?.();
  }

  let toastTimer;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2300);
  }

  function initTheme() {
    const saved = store.get("mt_theme", null);
    document.documentElement.dataset.theme = saved || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    $("#themeToggle").addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      store.set("mt_theme", next);
    });
  }

  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add("visible");
        io.unobserve(e.target);
      }
    });
  }, { threshold: 0.12 });
  const observe = (els) => els.forEach((el) => io.observe(el));

  function counters() {
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const el = e.target;
        const target = Number(el.dataset.count);
        const t0 = performance.now();
        const step = (now) => {
          const p = Math.min((now - t0) / 1500, 1);
          el.textContent = num(Math.round(target * (1 - Math.pow(1 - p, 3)))) + (p === 1 ? "+" : "");
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
        obs.unobserve(el);
      });
    }, { threshold: 0.6 });
    $$("[data-count]").forEach((el) => obs.observe(el));
  }

  function initScroll() {
    const header = $("#header");
    const bar = $("#progress");
    const top = $("#toTop");
    const links = $$(".nav__link");
    const targets = links.map((a) => $(a.getAttribute("href")));
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.width = `${max > 0 ? (scrollY / max) * 100 : 0}%`;
      header.classList.toggle("scrolled", scrollY > 10);
      top.classList.toggle("show", scrollY > 700);
      let cur = -1;
      targets.forEach((t, i) => { if (t && t.getBoundingClientRect().top < 160) cur = i; });
      links.forEach((a, i) => a.classList.toggle("active", i === cur));
    };
    addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    top.addEventListener("click", () => scrollTo({ top: 0, behavior: "smooth" }));
  }

  function initSuggest() {
    const input = $("#heroQuery");
    const box = $("#suggest");
    let idx = -1;
    let items = [];
    const hl = (text, q) => {
      const i = text.toLowerCase().indexOf(q);
      return i < 0 ? esc(text) : `${esc(text.slice(0, i))}<mark>${esc(text.slice(i, i + q.length))}</mark>${esc(text.slice(i + q.length))}`;
    };
    const close = () => { box.classList.remove("open"); idx = -1; };
    const render = () => {
      const q = input.value.trim().toLowerCase();
      if (q.length < 2) return close();
      items = all().filter((m) => `${m.title} ${subjectById[m.subject].name}`.toLowerCase().includes(q)).slice(0, 6);
      if (!items.length) return close();
      box.innerHTML = items.map((m, i) => `
        <li data-open="${m.id}" class="${i === idx ? "active" : ""}" role="option">
          <span>${typeById[m.type].icon}</span><span>${hl(m.title, q)}</span><small>${m.grade}-sinf</small>
        </li>`).join("");
      box.classList.add("open");
    };
    input.addEventListener("input", () => { idx = -1; render(); });
    input.addEventListener("keydown", (e) => {
      if (!box.classList.contains("open")) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        idx = (idx + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
        render();
      } else if (e.key === "Enter" && idx >= 0) {
        e.preventDefault();
        const id = items[idx].id;
        close();
        openMaterial(id);
      } else if (e.key === "Escape") close();
    });
    document.addEventListener("click", (e) => { if (!e.target.closest(".search")) close(); });
    return close;
  }

  function debounce(fn, ms = 220) {
    let t;
    return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  }

  function bind() {
    const closeSuggest = initSuggest();

    $("#heroSearch").addEventListener("submit", (e) => {
      e.preventDefault();
      closeSuggest();
      apply({ ...DEFAULTS, query: $("#heroQuery").value.trim() }, true);
    });
    $("#quickTags").addEventListener("click", (e) => {
      const b = e.target.closest("[data-quick]");
      if (!b) return;
      $("#heroQuery").value = b.dataset.quick;
      apply({ ...DEFAULTS, query: b.dataset.quick }, true);
    });

    $("#typeTabs").addEventListener("click", (e) => {
      const b = e.target.closest("[data-type]");
      if (b) apply({ type: b.dataset.type });
    });
    $("#fQuery").addEventListener("input", debounce((e) => apply({ query: e.target.value })));
    $("#fSubject").addEventListener("change", (e) => apply({ subject: e.target.value }));
    $("#fGrade").addEventListener("change", (e) => apply({ grade: e.target.value }));
    $("#fFormat").addEventListener("change", (e) => apply({ format: e.target.value }));
    $("#sort").addEventListener("change", (e) => { state.sort = e.target.value; renderGrid(); });
    $("#chips").addEventListener("click", (e) => {
      const c = e.target.closest("[data-clear]");
      if (c) apply({ [c.dataset.clear]: DEFAULTS[c.dataset.clear] });
    });
    $("#emptyReset").addEventListener("click", () => { $("#heroQuery").value = ""; apply({ ...DEFAULTS }); });
    $("#loadMore").addEventListener("click", () => { state.shown += PAGE; renderGrid(); });

    $("#subjectGrid").addEventListener("click", (e) => {
      const b = e.target.closest("[data-subject]");
      if (b) apply({ subject: state.f.subject === b.dataset.subject ? "all" : b.dataset.subject }, true);
    });
    $$("[data-type-link]").forEach((a) => a.addEventListener("click", (e) => {
      e.preventDefault();
      apply({ ...DEFAULTS, type: a.dataset.typeLink }, true);
    }));

    $("#builderForm").addEventListener("submit", onBuild);
    $("#bMethods").addEventListener("change", (e) => {
      const checked = $$('#bMethods input:checked');
      if (checked.length > 2) {
        e.target.checked = false;
        toast("Ko'pi bilan 2 ta metod tanlang");
      }
    });
    $("#planOutput").addEventListener("click", (e) => {
      if (!state.plan) return;
      const p = state.plan;
      if (e.target.closest("#planDownload")) download(`dars-rejasi-${slug(p.topic)}.doc`, docShell(p.topic, planDocBody(p)));
      if (e.target.closest("#planPrint")) printPlan(p);
      if (e.target.closest("#planCopy")) copyText(planText(p), "Dars rejasi nusxalandi");
    });

    const addForm = $("#addForm");
    addForm.addEventListener("submit", onAdd);
    $$("form").forEach((f) => {
      f.addEventListener("input", (e) => { if (e.target.closest(".field.invalid")) check(e.target); });
    });

    document.addEventListener("click", (e) => {
      const save = e.target.closest("[data-save]");
      if (save) {
        e.stopPropagation();
        return toggleSave(Number(save.dataset.save));
      }
      const dl = e.target.closest("[data-download]");
      if (dl) return downloadMaterial(Number(dl.dataset.download));
      const share = e.target.closest("[data-share]");
      if (share) return copyText(`${location.origin}${location.pathname}#material-${share.dataset.share}`, "Havola nusxalandi");

      const add = e.target.closest('[data-action="add"]');
      if (add) {
        e.preventDefault();
        return openLayer($("#addModal"));
      }

      const open = e.target.closest("[data-open]");
      if (open) {
        closeSuggest();
        if ($("#savedDrawer").classList.contains("open")) closeLayer($("#savedDrawer"));
        return openMaterial(Number(open.dataset.open));
      }
      const cardEl = e.target.closest(".mcard[data-id]");
      if (cardEl) return openMaterial(Number(cardEl.dataset.id));
      const method = e.target.closest("[data-method]");
      if (method) return openMethod(method.dataset.method);

      if (e.target.closest("[data-close]")) {
        const layer = e.target.closest(".modal, .drawer");
        if (layer) closeLayer(layer);
      }
    });

    $("#savedOpen").addEventListener("click", () => { renderSavedList(); openLayer($("#savedDrawer")); });

    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      const layer = $(".modal.open, .drawer.open");
      if (layer) closeLayer(layer);
    });

    const burger = $("#burger");
    const nav = $("#nav");
    burger.addEventListener("click", () => {
      burger.classList.toggle("open");
      nav.classList.toggle("open");
    });
    nav.addEventListener("click", (e) => {
      if (e.target.closest("a")) {
        burger.classList.remove("open");
        nav.classList.remove("open");
      }
    });
  }

  function openFromHash() {
    const m = location.hash.match(/^#material-(\d+)$/);
    if (m) openMaterial(Number(m[1]));
  }

  function init() {
    initTheme();
    initSelects();
    renderQuick();
    renderTabs();
    renderSubjects();
    renderMethods();
    renderGrid();
    refreshSaved(-1);
    bind();
    initScroll();
    counters();
    observe($$(".reveal"));
    $("#year").textContent = new Date().getFullYear();
    openFromHash();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
