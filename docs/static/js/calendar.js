document.addEventListener("DOMContentLoaded", () => {
  const { esc, iso, todayISO, openTaskModal } = window.CP;
  let tasks = window.CAL_TASKS || [];
  let view = "month";
  let cursor = new Date();
  const body = document.getElementById("cal-body");
  const title = document.getElementById("cal-title");
  const MAX_ITEMS = 3;

  document.getElementById("cal-head").innerHTML = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    .map((d) => `<div>${d}</div>`).join("");

  const mondayOf = (d) => { const m = new Date(d); m.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return m; };

  function render() {
    const map = tasks.reduce((m, t) => ((m[t.due_date] ||= []).push(t), m), {});
    let start, days;
    if (view === "month") {
      const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
      start = mondayOf(first);
      const last = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
      days = Math.ceil(((last - start) / 86400000 + 1) / 7) * 7;
      title.textContent = first.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    } else {
      start = mondayOf(cursor);
      days = 7;
      const end = new Date(start); end.setDate(start.getDate() + 6);
      const fmt = (d) => d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
      title.textContent = `${fmt(start)} – ${fmt(end)}`;
    }
    body.className = `cal-body ${view}`;
    let html = "";
    for (let i = 0; i < days; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      const key = iso(d);
      const items = (map[key] || []).sort((a, b) => a.is_done - b.is_done);
      const limit = view === "week" ? 20 : MAX_ITEMS;
      const out = view === "month" && d.getMonth() !== cursor.getMonth();
      html += `<div class="cal-day ${out ? "out" : ""} ${key === todayISO() ? "today" : ""}" data-date="${key}">
        <span class="cal-num">${d.getDate()}</span>
        <div class="cal-items">
          ${items.slice(0, limit).map((t) => `<div class="cal-item ${t.priority} ${t.is_done ? "done" : ""}" data-id="${t.id}" title="${esc(t.title)}">
            ${t.course_code ? `<span class="c">${esc(t.course_code)}</span>` : ""}${esc(t.title)}</div>`).join("")}
          ${items.length > limit ? `<div class="cal-more">${items.length - limit} more</div>` : ""}
        </div>
      </div>`;
    }
    body.innerHTML = html;
  }

  function upsert(t, kind) {
    if (kind === "delete") tasks = tasks.filter((x) => x.id !== t.id);
    else if (tasks.some((x) => x.id === t.id)) tasks = tasks.map((x) => (x.id === t.id ? t : x));
    else tasks.push(t);
    tasks = tasks.filter((x) => x.due_date);
    render();
  }

  body.addEventListener("click", (e) => {
    const item = e.target.closest(".cal-item");
    if (item) return openTaskModal(tasks.find((t) => t.id === Number(item.dataset.id)), upsert);
    const day = e.target.closest(".cal-day");
    if (day) openTaskModal({ due_date: day.dataset.date }, upsert);
  });

  const step = (dir) => {
    if (view === "month") cursor = new Date(cursor.getFullYear(), cursor.getMonth() + dir, 1);
    else cursor.setDate(cursor.getDate() + 7 * dir);
    render();
  };
  document.getElementById("prev").addEventListener("click", () => step(-1));
  document.getElementById("next").addEventListener("click", () => step(1));
  document.getElementById("today-btn").addEventListener("click", () => { cursor = new Date(); render(); });
  document.getElementById("views").addEventListener("click", (e) => {
    const b = e.target.closest("[data-view]");
    if (!b) return;
    view = b.dataset.view;
    document.querySelectorAll("#views button").forEach((x) => x.setAttribute("aria-pressed", x === b));
    render();
  });
  document.querySelectorAll("[data-new-task]").forEach((b) => b.addEventListener("click", () => openTaskModal({}, upsert)));

  render();
});
