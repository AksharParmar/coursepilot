document.addEventListener("DOMContentLoaded", () => {
  const { api, toast, icons, esc, iso, parseISO, todayISO, taskRow, bindTaskList, openTaskModal } = window.CP;
  let tasks = window.CAL_TASKS || [];
  // The server counts undated tasks too; keep that part fixed and add the dated ones live
  const openEl = document.querySelector('[data-stat="open"]');
  const undatedOpen = openEl ? Number(openEl.textContent) - tasks.filter((t) => !t.is_done).length : 0;
  const PRIO = { high: 0, medium: 1, low: 2 };
  const days = (t) => Math.round((parseISO(t.due_date) - parseISO(todayISO())) / 86400000);

  function upsert(t, kind) {
    if (!t) return;
    if (kind === "delete") tasks = tasks.filter((x) => x.id !== t.id);
    else if (tasks.some((x) => x.id === t.id)) tasks = tasks.map((x) => (x.id === t.id ? t : x));
    else tasks.push(t);
    tasks = tasks.filter((x) => x.due_date);
    refresh();
  }

  // ---------- Header figures ----------
  function renderFigures() {
    const open = tasks.filter((t) => !t.is_done);
    const set = (k, v) => { const el = document.querySelector(`[data-stat="${k}"]`); if (el) el.textContent = v; };
    const overdue = open.filter((t) => days(t) < 0).length;
    set("week", open.filter((t) => days(t) >= 0 && days(t) <= 7).length);
    set("overdue", overdue);
    document.querySelector('[data-stat-wrap="overdue"]')?.classList.toggle("bad", overdue > 0);
    set("open", undatedOpen + open.length);
    if (window.CP_STATIC) {
      const date = document.getElementById("dash-date");
      if (date) date.textContent = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
    }
  }

  // ---------- Agenda: open tasks for the next two weeks, grouped by day ----------
  const agenda = document.getElementById("agenda");

  function renderAgenda() {
    if (!agenda) return;
    const open = tasks.filter((t) => !t.is_done && days(t) <= 14)
      .sort((a, b) => a.due_date.localeCompare(b.due_date) || PRIO[a.priority] - PRIO[b.priority]);
    const groups = [];
    const late = open.filter((t) => days(t) < 0);
    if (late.length) groups.push({ key: "late", items: late });
    open.filter((t) => days(t) >= 0).forEach((t) => {
      const last = groups[groups.length - 1];
      if (last && last.key === t.due_date) last.items.push(t);
      else groups.push({ key: t.due_date, items: [t] });
    });

    agenda.innerHTML = "";
    if (!groups.length) {
      agenda.innerHTML = `<p class="empty-sm">Nothing due in the next two weeks</p>`;
      return;
    }
    groups.forEach((g) => {
      const wrap = document.createElement("div");
      wrap.className = `agenda-day ${g.key === "late" ? "late" : ""} ${g.key === todayISO() ? "today" : ""}`;
      let label;
      if (g.key === "late") {
        label = `<div class="agenda-date"><i data-lucide="circle-alert"></i></div>
          <div class="agenda-label">Overdue</div>`;
      } else {
        const d = parseISO(g.key);
        const n = days({ due_date: g.key });
        const rel = n === 0 ? "Today" : n === 1 ? "Tomorrow" : n < 7 ? d.toLocaleDateString(undefined, { weekday: "long" }) : `In ${n} days`;
        label = `<div class="agenda-date"><span class="dnum">${d.getDate()}</span><span class="dname">${d.toLocaleDateString(undefined, { weekday: "short" })}</span></div>
          <div class="agenda-label">${rel}<span>${d.toLocaleDateString(undefined, { month: "short" })}</span></div>`;
      }
      wrap.innerHTML = `<div class="agenda-side">${label}</div><ul class="rows"></ul>`;
      const ul = wrap.querySelector("ul");
      g.items.forEach((t) => {
        const row = taskRow(t);
        if (g.key !== "late") row.querySelector(".due")?.remove();
        ul.append(row);
      });
      agenda.append(wrap);
    });
    icons();
  }

  if (agenda) bindTaskList(agenda, { getTask: (id) => tasks.find((t) => t.id === id), onChange: upsert });

  document.querySelectorAll("[data-new-task]").forEach((b) => b.addEventListener("click", () => openTaskModal({}, upsert)));

  const quick = document.getElementById("quick-add");
  quick?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const t = await api("/api/tasks", { method: "POST", body: { title: quick.title.value, due_date: quick.due_date.value || null } });
      toast(`Added ${t.title}`);
      quick.reset();
      if (t.due_date) upsert(t, "create");
    } catch (err) { toast(err.message, "error"); }
  });

  // ---------- Mini calendar with a dot for each day that has something due ----------
  const grid = document.getElementById("mini-grid");
  const now = new Date();
  let view = new Date(now.getFullYear(), now.getMonth(), 1);
  let selected = todayISO();
  const byDate = () => tasks.reduce((m, t) => ((m[t.due_date] ||= []).push(t), m), {});

  function renderMonth() {
    const map = byDate();
    document.getElementById("mini-title").textContent = view.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    const start = new Date(view);
    start.setDate(1 - ((view.getDay() + 6) % 7)); // weeks start on Monday
    let html = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => `<div class="dow">${d}</div>`).join("");
    for (let i = 0; i < 42; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const key = iso(d);
      const open = (map[key] || []).filter((t) => !t.is_done).length;
      const cls = [d.getMonth() !== view.getMonth() && "out", key === todayISO() && "today"].filter(Boolean).join(" ");
      html += `<button class="${cls}" data-date="${key}" aria-pressed="${key === selected}" aria-label="${d.toDateString()}${open ? `, ${open} due` : ""}">${d.getDate()}
        ${open ? `<span class="dots">${"<i></i>".repeat(Math.min(open, 3))}</span>` : ""}</button>`;
      if (i === 34 && d.getMonth() !== view.getMonth()) break; // five rows when the month fits
    }
    grid.innerHTML = html;
  }

  const dayList = document.getElementById("day-list");
  function renderDay() {
    const list = (byDate()[selected] || []).slice().sort((a, b) => a.is_done - b.is_done);
    const d = parseISO(selected);
    document.getElementById("day-title").textContent = selected === todayISO() ? "Today" : d.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
    document.getElementById("day-count").textContent = list.length ? `${list.length} item${list.length > 1 ? "s" : ""}` : "";
    dayList.innerHTML = "";
    if (!list.length) {
      dayList.innerHTML = `<li class="empty-sm">Nothing due. <a href="#" class="link" data-add-day>Add a task</a></li>`;
    } else {
      list.forEach((t) => { const row = taskRow(t, { actions: false }); row.querySelector(".due")?.remove(); dayList.append(row); });
    }
    icons();
  }

  if (grid) {
    grid.addEventListener("click", (e) => {
      const b = e.target.closest("[data-date]");
      if (!b) return;
      selected = b.dataset.date;
      const d = parseISO(selected);
      if (d.getMonth() !== view.getMonth()) view = new Date(d.getFullYear(), d.getMonth(), 1);
      renderMonth();
      renderDay();
    });
    document.getElementById("mini-prev").addEventListener("click", () => { view.setMonth(view.getMonth() - 1); renderMonth(); });
    document.getElementById("mini-next").addEventListener("click", () => { view.setMonth(view.getMonth() + 1); renderMonth(); });
    dayList.addEventListener("click", (e) => {
      if (e.target.closest("[data-add-day]")) { e.preventDefault(); openTaskModal({ due_date: selected }, upsert); }
    });
    bindTaskList(dayList, { getTask: (id) => tasks.find((t) => t.id === id), onChange: upsert });
  }

  function refresh() {
    renderFigures();
    renderAgenda();
    if (grid) { renderMonth(); renderDay(); }
  }
  refresh();
});
