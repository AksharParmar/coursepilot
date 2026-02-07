document.addEventListener('DOMContentLoaded', () => {
  // ------------------ CARD HOVER ------------------ //
  const cards = document.querySelectorAll('.card');
  cards.forEach(card => {
    card.addEventListener('mouseover', () => card.classList.add('hovered'));
    card.addEventListener('mouseout', () => card.classList.remove('hovered'));
  });

  // ------------------ NAV ITEM HOVER ------------------ //
  const navItems = document.querySelectorAll('.sidebar ul li');
  navItems.forEach(item => {
    item.addEventListener('mouseover', () => item.classList.add('hovered'));
    item.addEventListener('mouseout', () => item.classList.remove('hovered'));
  });

  // ------------------ TASK HANDLING ------------------ //
  const taskInput = document.getElementById('task-input');
  const addTaskBtn = document.getElementById('add-task-btn');
  const taskList = document.getElementById('task-list');

  if (taskInput && addTaskBtn && taskList) {
    taskInput.addEventListener('input', function autoExpand() {
      this.style.height = 'auto';
      this.style.height = this.scrollHeight + 'px';
    });

    addTaskBtn.addEventListener('click', () => {
      const newTaskText = taskInput.value.trim();
      if (!newTaskText) return;

      const li = document.createElement('li');
      li.innerHTML = `
        <span class="task-text">${newTaskText}</span>
        <button class="edit-task-btn">&#9998;</button>
        <button class="remove-task-btn">&#128465;</button>
      `;

      taskList.appendChild(li);
      taskInput.value = '';
      taskInput.style.height = '40px';
    });

    taskList.addEventListener('click', (e) => {
      const li = e.target.closest('li');
      if (!li) return;

      if (e.target.classList.contains('remove-task-btn')) {
        taskList.removeChild(li);
      } else if (e.target.classList.contains('edit-task-btn')) {
        const span = li.querySelector('.task-text');
        const updatedText = prompt('Edit your task:', span.textContent);
        if (updatedText !== null) {
          span.textContent = updatedText.trim();
        }
      }
    });
  }

  // ------------------ LOGIN ANIMATION ------------------ //
  const loginForm = document.getElementById('login-form');
  const loginButton = document.getElementById('login-button');

  if (loginForm && loginButton) {
    const btnText = loginButton.querySelector('.btn-text');
    const spinner = loginButton.querySelector('.btn-spinner');
    const checkmark = loginButton.querySelector('.btn-checkmark');

    loginForm.addEventListener('submit', function (e) {
      e.preventDefault();

      // Safety check
      if (!btnText || !spinner || !checkmark) {
        console.error("Login button structure missing spans.");
        return;
      }

      // Show spinner, hide text
      btnText.classList.add('hidden');
      spinner.classList.remove('hidden');

      // Submit using fetch
      fetch(loginForm.action, {
        method: 'POST',
        body: new FormData(loginForm)
      })
        .then(res => {
          console.log("Login response status:", res.status);
          if (res.ok) {
            spinner.classList.add('hidden');
            checkmark.classList.remove('hidden');

            // Animate success then redirect
            setTimeout(() => {
              window.location.href = '/home';
            }, 500);
          } else {
            throw new Error('Invalid credentials');
          }
        })
        .catch(err => {
          console.error("Login error:", err.message);
          spinner.classList.add('hidden');
          btnText.classList.remove('hidden');
          alert("Login failed — please check your credentials.");
        });
    });
  }
});

