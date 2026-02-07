document.addEventListener("DOMContentLoaded", () => {
  const taskInput = document.querySelector("#task-input");
  const addBtn = document.querySelector("#add-task-btn");
  const taskList = document.querySelector("#task-list");
  const prioritySelect = document.querySelector("#priority-select");
  const deadlineInput = document.querySelector("#deadline-input");
  const editModal = document.querySelector("#edit-modal");
  const editInput = document.querySelector("#edit-input");
  const saveBtn = document.querySelector("#edit-save");
  const cancelBtn = document.querySelector("#edit-cancel");

  let editingId = null;

  // ---------- Fetch tasks from backend ----------
  let tasks = [];
  fetchTasks();

  function fetchTasks() {
    fetch("/tasks")
      .then(res => res.json())
      .then(data => {
        tasks = data;
        render(tasks);
      })
      .catch(err => console.error("Error fetching tasks:", err));
  }

  // ---------- Add new task ----------
  addBtn.addEventListener("click", () => {
    const text = taskInput.value.trim();
    const priority = prioritySelect.value;
    const deadline = deadlineInput.value;

    if (!text) return;

    fetch("/task", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: text, description: deadline, priority })
    })
      .then(res => res.json())
      .then(() => {
        taskInput.value = "";
        deadlineInput.value = "";
        fetchTasks();
      });
  });

  // ---------- List actions ----------
  taskList.addEventListener("click", e => {
    const li = e.target.closest("li[data-id]");
    if (!li) return;
    const id = Number(li.dataset.id);

    if (e.target.classList.contains("toggle")) {
      fetch(`/task/${id}/done`, { method: "PATCH" })
        .then(() => fetchTasks());
    }

    if (e.target.classList.contains("delete")) {
      fetch(`/task/${id}`, { method: "DELETE" })
        .then(() => fetchTasks());
    }

    if (e.target.classList.contains("edit")) {
      const current = tasks.find(t => t.id === id);
      openEditModal(current);
    }
  });

  // ---------- Modal helpers ----------
  function openEditModal(task) {
    editingId = task.id;
    editInput.value = task.title;
    editModal.classList.remove("hidden");
    editInput.focus();
  }

  function closeEditModal() {
    editingId = null;
    editModal.classList.add("hidden");
  }

  saveBtn.addEventListener("click", () => {
    const newText = editInput.value.trim();
    if (!newText) {
      editInput.focus();
      return;
    }

    fetch(`/task/${editingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: newText })
    })
      .then(() => {
        fetchTasks();
        closeEditModal();
      });
  });

  cancelBtn.addEventListener("click", closeEditModal);
  editModal.addEventListener("click", e => {
    if (e.target === editModal) closeEditModal();
  });

  // ---------- Render tasks ----------
  function render(list) {
    taskList.innerHTML = "";
    if (!list.length) {
      taskList.innerHTML = `<li class="empty">No tasks yet ✨</li>`;
      return;
    }

    const priorityOrder = { high: 0, medium: 1, low: 2 };
    list.sort((a, b) => priorityOrder[a.priority || "medium"] - priorityOrder[b.priority || "medium"]);

    list.forEach(t => {
      const li = document.createElement("li");
      li.dataset.id = t.id;
      li.className = t.is_done ? "done" : "";
      li.setAttribute("data-priority", t.priority || "medium");

      // Check if deadline is near (stored in description for now)
      let highlight = "";
      if (t.description) {
        const now = new Date();
        const due = new Date(t.description);
        const diffDays = (due - now) / (1000 * 60 * 60 * 24);
        if (diffDays < 2 && diffDays >= 0) {
          highlight = "background-color: #fff3cd;";
        }
      }

      li.innerHTML = `
        <button class="toggle" title="Mark complete"></button>
        <span class="text">${t.title}</span>
        <span class="priority ${t.priority}">${t.priority || "medium"}</span>
        ${t.description ? `<span class="deadline"> (Due: ${t.description})</span>` : ""}
        <button class="edit"   title="Edit task">✏️</button>
        <button class="delete" title="Delete task">✕</button>
      `;

      if (highlight) li.style = highlight;
      taskList.appendChild(li);
    });
  }
});
