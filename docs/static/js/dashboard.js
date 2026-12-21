document.addEventListener("DOMContentLoaded", () => {
  const { api, toast, icons, iso, parseISO, todayISO, taskRow, bindTaskList, openTaskModal } = window.CP;
  let tasks = window.CAL_TASKS || [];
  // The static demo has no server to re-render the page, so it redraws in place
  const reload = (t, kind) => {
    if (!window.CP_STATIC) return setTimeout(() => location.reload(), 500);
    if (t) tasks = kind === "delete" ? tasks.filter((x) => x.id !== t.id)
      : tasks.some((x) => x.id === t.id) ? tasks.map((x) => (x.id === t.id ? t : x)) : [...tasks, t];
    refreshStatic();
  };

  function refreshStatic() {
    const today = todayISO();
    const days = (t) => (parseISO(t.due_date) - parseISO(today)) / 86400000;
    const open = tasks.filter((t) => !t.is_done);
    const week = open.filter((t) => days(t) >= 0 && days(t) <= 7).length;
    const set = (k, v) => { const el = document.querySelector(`[data-stat="${k}"]`); if (el) el.textContent = v; };
    set("open", open.length);
    set("week", week);
    set("overdue", open.filter((t) => days(t) < 0).length);
    const date = document.getElementById("dash-date");
    if (date) date.textContent = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }) + (week ? ` · ${week} due in the next 7 days` : "");
    if (upcoming) {
      const PRIO = { high: 0, medium: 1, low: 2 };
      const list = open.filter((t) => days(t) <= 14).sort((a, b) => a.due_date.localeCompare(b.due_date) || PRIO[a.priority] - PRIO[b.priority]).slice(0, 8);
      upcoming.innerHTML = list.length ? "" : `<li class="empty-sm">Nothing due in the next two weeks</li>`;
      list.forEach((t) => upcoming.append(taskRow(t, { actions: false })));
      icons();
    }
    if (grid) { renderMonth(); renderDay(); }
  }

  document.querySelectorAll("[data-new-task]").forEach((b) =>
    b.addEventListener("click", () => openTaskModal({}, (t, k) => reload(t, k))));

  // Up next: toggling a task removes it from the list
  const upcoming = document.getElementById("upcoming");
  if (upcoming) {
    bindTaskList(upcoming, {
      getTask: (id) => tasks.find((t) => t.id === id),
      onChange: (t, kind) => reload(t, kind),
    });
  }

  const quick = document.getElementById("quick-add");
  quick?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const t = await api("/api/tasks", { method: "POST", body: { title: quick.title.value, due_date: quick.due_date.value || null } });
      toast(`Added ${t.title}`);
      quick.reset();
      reload(t, "create");
    } catch (err) { toast(err.message, "error"); }
  });

  // Mini calendar with a dot for each day that has something due
  const grid = document.getElementById("mini-grid");
  if (!grid) { if (window.CP_STATIC) refreshStatic(); return; }
  const title = document.getElementById("mini-title");
  const dayTitle = document.getElementById("day-title");
  const dayCount = document.getElementById("day-count");
  const dayList = document.getElementById("day-list");
  const now = new Date();
  let view = new Date(now.getFullYear(), now.getMonth(), 1);
  let selected = todayISO();

  const byDate = () => tasks.reduce((m, t) => ((m[t.due_date] ||= []).push(t), m), {});

  function renderMonth() {
    const map = byDate();
    title.textContent = view.toLocaleDateString(undefined, { month: "long", year: "numeric" });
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

  function renderDay() {
    const list = (byDate()[selected] || []).slice().sort((a, b) => a.is_done - b.is_done);
    const d = parseISO(selected);
    dayTitle.textContent = selected === todayISO() ? "Today" : d.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
    dayCount.textContent = list.length ? `${list.length} item${list.length > 1 ? "s" : ""}` : "";
    dayList.innerHTML = "";
    if (!list.length) {
      dayList.innerHTML = `<li class="empty-sm">Nothing due. <a href="#" class="link" data-add-day>Add a task</a></li>`;
    } else {
      list.forEach((t) => dayList.append(taskRow({ ...t, due_date: null }, { actions: false })));
      dayList.querySelectorAll(".due").forEach((el) => el.remove());
    }
    icons();
  }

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
    if (e.target.closest("[data-add-day]")) { e.preventDefault(); openTaskModal({ due_date: selected }, (t, k) => reload(t, k)); }
  });
  bindTaskList(dayList, {
    getTask: (id) => tasks.find((t) => t.id === id),
    onChange: (t) => { tasks = tasks.map((x) => (x.id === t.id ? t : x)); if (window.CP_STATIC) refreshStatic(); else { renderMonth(); renderDay(); } },
  });

  if (window.CP_STATIC) refreshStatic();
  else { renderMonth(); renderDay(); }
});
