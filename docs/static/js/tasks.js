document.addEventListener("DOMContentLoaded", () => {
  const { api, toast, icons, todayISO, parseISO, taskRow, bindTaskList, openTaskModal } = window.CP;
  let tasks = window.TASKS || [];
  let filter = "open";
  const list = document.getElementById("task-list");
  const courseFilter = document.getElementById("course-filter");
  const sort = document.getElementById("sort");
  const PRIO = { high: 0, medium: 1, low: 2 };

  const inWeek = (t) => {
    if (!t.due_date || t.is_done) return false;
    const n = (parseISO(t.due_date) - parseISO(todayISO())) / 86400000;
    return n >= 0 && n <= 7;
  };
  const FILTERS = {
    open: (t) => !t.is_done,
    week: inWeek,
    overdue: (t) => t.is_overdue,
    done: (t) => t.is_done,
    all: () => true,
  };
  const EMPTY = {
    open: "Nothing open. Add a task below",
    week: "Nothing due in the next 7 days",
    overdue: "Nothing overdue",
    done: "No completed tasks yet",
    all: "No tasks yet. Add one below",
  };

  const byDue = (a, b) => (a.due_date || "9999").localeCompare(b.due_date || "9999");
  const SORTS = {
    due: (a, b) => byDue(a, b) || PRIO[a.priority] - PRIO[b.priority],
    priority: (a, b) => PRIO[a.priority] - PRIO[b.priority] || byDue(a, b),
    course: (a, b) => (a.course_code || "~").localeCompare(b.course_code || "~") || byDue(a, b),
  };

  function render() {
    const course = courseFilter.value ? Number(courseFilter.value) : null;
    const scoped = tasks.filter((t) => !course || t.course_id === course);
    document.querySelectorAll("#filters button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.filter === filter);
      b.querySelector(".n").textContent = scoped.filter(FILTERS[b.dataset.filter]).length;
    });
    const shown = scoped.filter(FILTERS[filter]).sort(SORTS[sort.value]);
    list.innerHTML = "";
    if (!shown.length) list.innerHTML = `<li class="empty-sm">${EMPTY[filter]}</li>`;
    shown.forEach((t) => list.append(taskRow(t)));
    icons();
  }

  function upsert(t, kind) {
    if (kind === "delete") tasks = tasks.filter((x) => x.id !== t.id);
    else if (tasks.some((x) => x.id === t.id)) tasks = tasks.map((x) => (x.id === t.id ? t : x));
    else tasks.push(t);
    render();
  }

  document.getElementById("filters").addEventListener("click", (e) => {
    const b = e.target.closest("[data-filter]");
    if (b) { filter = b.dataset.filter; render(); }
  });
  courseFilter.addEventListener("change", render);
  sort.addEventListener("change", render);
  document.querySelectorAll("[data-new-task]").forEach((b) => b.addEventListener("click", () => openTaskModal({}, upsert)));
  bindTaskList(list, { getTask: (id) => tasks.find((t) => t.id === id), onChange: upsert });

  const quick = document.getElementById("quick-add");
  quick.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const t = await api("/api/tasks", {
        method: "POST",
        body: { title: quick.title.value, course_id: quick.course_id.value || null, priority: quick.priority.value, due_date: quick.due_date.value || null },
      });
      quick.title.value = "";
      quick.due_date.value = "";
      upsert(t, "create");
      toast(`Added ${t.title}`);
      quick.title.focus();
    } catch (err) { toast(err.message, "error"); }
  });

  render();
});
