// Shared helpers: API calls, toasts, icons, sidebar, assistant drawer and the task editor.
(() => {
  const csrf = document.querySelector('meta[name="csrf-token"]')?.content;

  async function api(url, options = {}) {
    const res = await fetch(url, {
      ...options,
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf, ...(options.headers || {}) },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }

  function icons() {
    if (window.lucide) window.lucide.createIcons();
  }

  function toast(message, kind = "success") {
    const el = document.createElement("div");
    el.className = `toast ${kind}`;
    el.innerHTML = `<i data-lucide="${kind === "error" ? "circle-alert" : "circle-check"}"></i>`;
    el.append(message);
    document.getElementById("toasts").append(el);
    icons();
    dismissLater(el);
  }

  function dismissLater(el) {
    setTimeout(() => {
      el.classList.add("leaving");
      setTimeout(() => el.remove(), 220);
    }, 3200);
  }

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const parseISO = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const todayISO = () => iso(new Date());
  const daysFromToday = (s) => Math.round((parseISO(s) - parseISO(todayISO())) / 86400000);

  function relativeDue(s) {
    if (!s) return "No date";
    const n = daysFromToday(s);
    if (n === 0) return "Today";
    if (n === 1) return "Tomorrow";
    if (n === -1) return "Yesterday";
    if (n < 0) return `${-n} days ago`;
    const d = parseISO(s);
    if (n < 7) return d.toLocaleDateString(undefined, { weekday: "long" });
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }

  function dueClass(t) {
    if (!t.due_date || t.is_done) return "";
    const n = daysFromToday(t.due_date);
    return n < 0 ? "late" : n <= 2 ? "soon" : "";
  }

  // ---------- Task rows, shared by the dashboard, tasks page and calendar ----------

  function taskRow(t, { actions = true } = {}) {
    const li = document.createElement("li");
    li.className = `row ${t.is_done ? "is-done" : ""}`;
    li.dataset.id = t.id;
    li.innerHTML = `
      <button class="tick" data-act="toggle" aria-label="${t.is_done ? "Mark as not done" : "Mark as done"}"><i data-lucide="check"></i></button>
      <div class="row-main">
        <div class="row-title">${esc(t.title)}</div>
        <div class="row-sub">
          ${t.course_code ? `<span class="course-tag">${esc(t.course_code)}</span>` : ""}
          <span class="prio ${t.priority}">${t.priority[0].toUpperCase() + t.priority.slice(1)}</span>
          ${t.notes ? `<span>${esc(t.notes.slice(0, 60))}</span>` : ""}
        </div>
      </div>
      <div class="row-end">
        <span class="due ${dueClass(t)}">${relativeDue(t.due_date)}</span>
        ${actions ? `<span class="row-actions">
          <button class="btn btn-ghost icon-btn" data-act="edit" aria-label="Edit task"><i data-lucide="pencil"></i></button>
          <button class="btn btn-ghost icon-btn" data-act="delete" aria-label="Delete task"><i data-lucide="trash-2"></i></button>
        </span>` : ""}
      </div>`;
    return li;
  }

  // Handles toggle, edit and delete clicks inside a list of task rows.
  function bindTaskList(listEl, { getTask, onChange }) {
    listEl.addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-act]");
      const row = e.target.closest("[data-id]");
      if (!btn || !row) return;
      const task = getTask(Number(row.dataset.id));
      if (!task) return;
      try {
        if (btn.dataset.act === "toggle") {
          const updated = await api(`/api/tasks/${task.id}`, { method: "PATCH", body: { is_done: !task.is_done } });
          onChange(updated, "update");
          if (updated.is_done) toast(`Done: ${updated.title}`);
        } else if (btn.dataset.act === "edit") {
          openTaskModal(task, (saved) => onChange(saved, "update"));
        } else if (btn.dataset.act === "delete") {
          await api(`/api/tasks/${task.id}`, { method: "DELETE" });
          onChange(task, "delete");
          toast(`Deleted ${task.title}`);
        }
      } catch (err) {
        toast(err.message, "error");
      }
    });
  }

  // ---------- Task editor modal ----------

  let modalSave = null;

  function openTaskModal(task = {}, onSave) {
    const modal = document.getElementById("task-modal");
    if (!modal) return;
    const form = modal.querySelector("form");
    form.reset();
    form.dataset.id = task.id || "";
    modal.querySelector("h2").textContent = task.id ? "Edit task" : "New task";
    modal.querySelector("[type=submit]").textContent = task.id ? "Save changes" : "Add task";
    form.title.value = task.title || "";
    form.notes.value = task.notes || "";
    form.due_date.value = task.due_date || "";
    form.priority.value = task.priority || "medium";
    form.course_id.value = task.course_id || "";
    modalSave = onSave;
    modal.hidden = false;
    setTimeout(() => form.title.focus(), 30);
  }

  function closeTaskModal() {
    const modal = document.getElementById("task-modal");
    if (modal) modal.hidden = true;
  }

  function setupTaskModal() {
    const modal = document.getElementById("task-modal");
    if (!modal) return;
    const form = modal.querySelector("form");
    modal.addEventListener("click", (e) => {
      if (e.target === modal || e.target.closest("[data-close-modal]")) closeTaskModal();
    });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const body = {
        title: form.title.value,
        notes: form.notes.value,
        due_date: form.due_date.value || null,
        priority: form.priority.value,
        course_id: form.course_id.value || null,
      };
      try {
        const id = form.dataset.id;
        const saved = await api(id ? `/api/tasks/${id}` : "/api/tasks", { method: id ? "PATCH" : "POST", body });
        closeTaskModal();
        toast(id ? "Task saved" : `Added ${saved.title}`);
        modalSave && modalSave(saved, id ? "update" : "create");
      } catch (err) {
        toast(err.message, "error");
      }
    });
  }

  // ---------- Assistant drawer ----------

  function setupAssistant() {
    const drawer = document.getElementById("assistant");
    if (!drawer) return;
    const log = document.getElementById("chat-log");
    const form = document.getElementById("chat-form");
    const input = document.getElementById("chat-input");
    const suggestions = document.getElementById("suggestions");
    const history = [];

    const open = () => { drawer.classList.add("open"); setTimeout(() => input.focus(), 60); };
    const close = () => drawer.classList.remove("open");

    document.querySelectorAll("[data-open-assistant]").forEach((el) =>
      el.addEventListener("click", (e) => { e.preventDefault(); open(); }));
    drawer.querySelector("[data-close-assistant]").addEventListener("click", close);
    document.addEventListener("keydown", (e) => {
      const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
      if (e.key === "/" && !typing) { e.preventDefault(); open(); }
      if (e.key === "Escape") { close(); closeTaskModal(); }
    });

    const add = (text, kind) => {
      const el = document.createElement("div");
      el.className = `msg ${kind}`;
      el.textContent = text;
      log.append(el);
      log.scrollTop = log.scrollHeight;
      return el;
    };

    async function send(text) {
      if (!text.trim()) return;
      suggestions?.remove();
      add(text, "user");
      input.value = "";
      const pending = add("Thinking", "bot typing");
      try {
        const wait = new Promise((r) => setTimeout(r, 450)); // demo answers are instant, give them a beat
        const [{ reply }] = await Promise.all([api("/api/chat", { method: "POST", body: { message: text, history } }), wait]);
        pending.className = "msg bot";
        pending.textContent = reply;
        history.push({ role: "user", text }, { role: "assistant", text: reply });
      } catch (err) {
        pending.className = "msg err";
        pending.textContent = err.message;
      }
      log.scrollTop = log.scrollHeight;
    }

    form.addEventListener("submit", (e) => { e.preventDefault(); send(input.value); });
    suggestions?.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => send(b.textContent)));
  }

  document.addEventListener("DOMContentLoaded", () => {
    icons();
    document.querySelectorAll(".toast[data-auto]").forEach(dismissLater);
    document.querySelectorAll("[data-toggle-sidebar]").forEach((b) =>
      b.addEventListener("click", () => document.getElementById("sidebar").classList.toggle("open")));
    document.addEventListener("click", (e) => {
      const sb = document.getElementById("sidebar");
      if (sb?.classList.contains("open") && !sb.contains(e.target) && !e.target.closest("[data-toggle-sidebar]")) sb.classList.remove("open");
    });
    document.querySelectorAll("form[data-confirm]").forEach((f) =>
      f.addEventListener("submit", (e) => { if (!confirm(f.dataset.confirm)) e.preventDefault(); }));
    // Plain form modals, like New course and Edit course
    document.querySelectorAll("[data-open-modal]").forEach((b) =>
      b.addEventListener("click", () => {
        const m = document.getElementById(b.dataset.openModal);
        m.hidden = false;
        m.querySelector("input")?.focus();
      }));
    document.querySelectorAll(".modal:not(#task-modal)").forEach((m) =>
      m.addEventListener("click", (e) => { if (e.target === m || e.target.closest("[data-close-modal]")) m.hidden = true; }));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") document.querySelectorAll(".modal").forEach((m) => (m.hidden = true));
    });
    setupTaskModal();
    setupAssistant();
  });

  window.CP = { api, toast, icons, esc, iso, parseISO, todayISO, relativeDue, taskRow, bindTaskList, openTaskModal };
})();
