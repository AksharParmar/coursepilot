// Month and year variables
const currentDate = new Date();
let currentMonth = currentDate.getMonth();
let currentYear = currentDate.getFullYear();
let currentView = "month";

// Month names
const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
];

// Function to render the calendar
function renderCalendar(month, year) {
    const daysContainer = document.getElementById("days");
    const monthHeader = document.getElementById("current-month");

    daysContainer.innerHTML = "";
    monthHeader.textContent = `${monthNames[month]} ${year}`;

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    if (currentView === "month") {
        for (let i = 0; i < firstDay; i++) {
            const emptySlot = document.createElement("div");
            daysContainer.appendChild(emptySlot);
        }

        for (let day = 1; day <= daysInMonth; day++) {
            const dayCell = document.createElement("div");
            const dayNumber = document.createElement("span");
            dayNumber.className = "day-number";
            dayNumber.textContent = day;
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            dayCell.setAttribute("data-date", dateStr);
            dayCell.appendChild(dayNumber);
            daysContainer.appendChild(dayCell);
        }
    } else if (currentView === "week") {
        const today = new Date();
        const startOfWeek = new Date(today);
        startOfWeek.setDate(today.getDate() - today.getDay());

        for (let i = 0; i < 7; i++) {
            const d = new Date(startOfWeek);
            d.setDate(startOfWeek.getDate() + i);

            const dayCell = document.createElement("div");
            const dayNumber = document.createElement("span");
            dayNumber.className = "day-number";
            dayNumber.textContent = `${d.getMonth() + 1}/${d.getDate()}`;
            const dateStr = d.toISOString().split("T")[0];
            dayCell.setAttribute("data-date", dateStr);
            dayCell.appendChild(dayNumber);
            daysContainer.appendChild(dayCell);
        }
    } else if (currentView === "day") {
        const today = new Date();
        const dayCell = document.createElement("div");
        const dayNumber = document.createElement("span");
        dayNumber.className = "day-number";
        dayNumber.textContent = `${today.getMonth() + 1}/${today.getDate()}`;
        const dateStr = today.toISOString().split("T")[0];
        dayCell.setAttribute("data-date", dateStr);
        dayCell.appendChild(dayNumber);
        daysContainer.appendChild(dayCell);
    }

    renderTasksOnCalendar();
}

// Function to go to the next month
function nextMonth() {
    currentMonth++;
    if (currentMonth > 11) {
        currentMonth = 0;
        currentYear++;
    }
    renderCalendar(currentMonth, currentYear);
}

// Function to go to the previous month
function previousMonth() {
    currentMonth--;
    if (currentMonth < 0) {
        currentMonth = 11;
        currentYear--;
    }
    renderCalendar(currentMonth, currentYear);
}

function switchView(view) {
    currentView = view;
    renderCalendar(currentMonth, currentYear);
}

// Initial render
renderCalendar(currentMonth, currentYear);

function renderTasksOnCalendar() {
    const tasks = JSON.parse(localStorage.getItem("cp_tasks") || "[]");

    tasks.forEach(task => {
        if (!task.deadline) return;

        const taskDate = new Date(task.deadline);
        const formattedDate = taskDate.toISOString().split("T")[0];

        const cell = document.querySelector(`[data-date="${formattedDate}"]`);
        if (cell) {
            const taskEl = document.createElement("div");
            taskEl.className = "task";
            taskEl.textContent = task.text;
            cell.appendChild(taskEl);
        }
    });
}