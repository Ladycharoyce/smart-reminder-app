// ==============================
// Global State
// ==============================
let tasks = [];
let activeTask = null;
let draggedTaskId = null;

tasks = loadTasks();

let userProfile = {
  name: "Me",
  avatar: "",
  theme: "light"
};

let translations = {};

// Groups + People
let groups = JSON.parse(localStorage.getItem("groups") || "{}");
let allPeople = new Set(["Me"]);
let selectedPeople = ["Me"];

let rewardPoints = parseInt(localStorage.getItem("rewardPoints") || "0");
let rewardLevel = parseInt(localStorage.getItem("rewardLevel") || "1");

// DELETE BUTTON INSIDE EACH TASK
 let taskToDelete = null;

// DELETE MODAL FUNCTIONS
function openDeleteConfirmModal() {
  document.getElementById("deleteConfirmModal").classList.remove("hidden");
  document.getElementById("modalOverlay").classList.remove("hidden");
}

 function closeDeleteConfirmModal() {
  document.getElementById("deleteConfirmModal").classList.add("hidden");  
  document.getElementById("modalOverlay").classList.add("hidden");
}

// ==============================
// Storage Helpers
// ==============================
function loadTasks() {
  return JSON.parse(localStorage.getItem("tasks") || "[]");
}

function saveTasks(tasks) {
  localStorage.setItem("tasks", JSON.stringify(tasks));
}

// REWARD SYSTEM FUNCTION
function updateRewards() {
  const completed = tasks.filter(t => t.status === "completed").length;

  rewardPoints = completed * 10;
  rewardLevel = Math.floor(rewardPoints / 50) + 1;

  localStorage.setItem("rewardPoints", rewardPoints);
  localStorage.setItem("rewardLevel", rewardLevel);

  const msg = document.getElementById("rewardMessage");
  const pts = document.getElementById("rewardPoints");   
  const lvl = document.getElementById("rewardLevel");    

  if (!msg || !pts || !lvl) return;

  pts.textContent = rewardPoints;
  lvl.textContent = rewardLevel;

  if (rewardPoints === 0) msg.textContent = "Complete tasks to earn points!";
  else if (rewardPoints < 50) msg.textContent = "Great start! Keep going!";
  else if (rewardPoints < 100) msg.textContent = "Nice! You're leveling up!";
  else if (rewardPoints < 200) msg.textContent = "Amazing progress!";
  else msg.textContent = "You're a productivity master!";
}

function createTask(title, category, assignedTo, priority) {
  return {
    id: Date.now(),
    title,
    category,
    assignedTo,
    priority,
    status: "todo",
    comments: [],
    date: null
  };
}

function deleteTask(id) {
  tasks = tasks.filter(t => t.id !== id);
  saveTasks(tasks);
  renderTasks();
  updateDashboard();
  renderCalendar();
}

function loadProfile() {
  const saved = localStorage.getItem("userProfile");
  if (saved) userProfile = JSON.parse(saved);
  document.body.setAttribute("data-theme", userProfile.theme);
}

function saveProfile() {
  localStorage.setItem("userProfile", JSON.stringify(userProfile));
}

function saveGroups() {
  localStorage.setItem("groups", JSON.stringify(groups));
}

function rebuildAllPeopleList() {
  allPeople = new Set(["Me"]);
  Object.values(groups).forEach(group => {
    group.members.forEach(member => {
      allPeople.add(member);
    });
  });
}

// ==============================
// Language / i18n
// ==============================
async function loadLanguage(lang) {
  try {
    const res = await fetch(`./lang/${lang}.json`);
    const data = await res.json();

    translations = data;

    // Update static UI
    document.querySelectorAll("[data-i18n]").forEach(el => {
      const key = el.getAttribute("data-i18n");
      if (data[key]) el.textContent = data[key];
    });

    document.querySelectorAll("[data-i18n-placeholder]").forEach(el => {
      const key = el.getAttribute("data-i18n-placeholder");
      if (data[key]) el.placeholder = data[key];
    });

    document.querySelectorAll("option[data-i18n]").forEach(opt => {
      const key = opt.getAttribute("data-i18n");
      if (data[key]) opt.textContent = data[key];
    });

    renderTasks();
    renderCalendar();

  } catch (e) {
    console.error("Language load failed:", e);
  }
}

function initLanguage() {
  const saved = localStorage.getItem("appLanguage") || "en";
  const select = document.getElementById("languageSwitcher");

  select.value = saved;
  loadLanguage(saved);

  select.addEventListener("change", e => {
    const lang = e.target.value;
    localStorage.setItem("appLanguage", lang);
    loadLanguage(lang);
  });
}

// ==============================
// Share / Export
// ==============================
function generateShareText() {
  if (!tasks.length) return "No tasks available.";

  let output = "Task Summary:\n\n";

  tasks.forEach(t => {
    const assignees = Array.isArray(t.assignedTo)
      ? t.assignedTo.join(", ")
      : t.assignedTo;

    output += `• ${t.title}\n`;
    output += `  Category: ${t.category}\n`;
    output += `  Assigned To: ${assignees}\n`;
    output += `  Status: ${t.status}\n`;

    if (t.comments?.length) {
      output += "  Comments:\n";
      t.comments.forEach(c => (output += `    - ${c}\n`));
    }

    output += "\n";
  });

  return output;
}

function copyShareText() {
  const text = generateShareText();
  navigator.clipboard
    .writeText(text)
    .then(() => alert("Task summary copied to clipboard!"))
    .catch(err => console.error("Copy failed:", err));
}

function exportShareText() {
  const text = generateShareText();
  const blob = new Blob([text], { type: "text/plain" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "task-summary.txt";
  a.click();

  URL.revokeObjectURL(url);
}

// ==============================
// Avatars
// ==============================
function getAvatarFor(assignee) {
  if (assignee === userProfile.name && userProfile.avatar) {
    return userProfile.avatar;
  }

  const defaults = {
    Me: userProfile.avatar || "https://i.imgur.com/4ZQZ4ZC.png",
    Family: "https://i.imgur.com/8QfQ8ZL.png",
    Work: "https://i.imgur.com/3GvwZQp.png"
  };

  return defaults[assignee] || "https://i.imgur.com/4ZQZ4ZC.png";
}

// ==============================
// Rendering
// ==============================
function renderTasks(list = tasks) {
  const todoColumn = document.getElementById("todoColumn");
  const inProgressColumn = document.getElementById("inProgressColumn");
  const completedColumn = document.getElementById("completedColumn");

  if (!todoColumn || !inProgressColumn || !completedColumn) return;

  todoColumn.innerHTML = "";
  inProgressColumn.innerHTML = "";
  completedColumn.innerHTML = "";

  list.forEach(task => {
    const div = document.createElement("div");
    div.className = "task-card";
    div.classList.add(`priority-${task.priority}`);

    const firstAssignee =
      Array.isArray(task.assignedTo) && task.assignedTo.length > 0
        ? task.assignedTo[0]
        : "Me";

    const assigneeDisplay = Array.isArray(task.assignedTo)
      ? task.assignedTo.join(", ")
      : task.assignedTo || "Me";

    const categoryKey = task.category
      ? task.category.toLowerCase().replace(/\s+/g, "-")
      : "general";

    const categoryLabel =
      translations["category_" + task.category] || task.category || "General";

    div.innerHTML = `
  <div class="task-avatar">
    <img src="${getAvatarFor(firstAssignee)}" alt="avatar">
  </div>

  <div class="task-info">
    <strong>${task.title}</strong>
    <span class="task-meta">
      <span class="category-badge ${categoryKey}"></span>
      ${categoryLabel} — ${assigneeDisplay}
    </span>
  </div>

  <button class="delete-task-btn" data-id="${task.id}">✖</button>
  `;

 div.querySelector(".delete-task-btn").addEventListener("click", e => {
  e.stopPropagation(); // prevent status cycling
  taskToDelete = task.id;     // store the ID only
  openDeleteConfirmModal();   // open modal WITHOUT deleting
 });

    div.draggable = true;
    div.dataset.id = task.id;

    div.addEventListener("dragstart", handleDragStart);
    div.addEventListener("dragend", handleDragEnd);

    div.addEventListener("click", () => {
      if (task.status === "todo") task.status = "inprogress";
      else if (task.status === "inprogress") task.status = "completed";
      else task.status = "todo";

      saveTasks(tasks);
      renderTasks();
      updateDashboard();
      updateRewards();
    });

    div.addEventListener("contextmenu", e => {
      e.preventDefault();
      openCommentModal(task);
    });

    if (task.status === "todo") todoColumn.appendChild(div);
    if (task.status === "inprogress") inProgressColumn.appendChild(div);
    if (task.status === "completed") completedColumn.appendChild(div);
  });

  updateDashboard();
  updateRewards();
  
}

function updateDashboard() {
  const total = tasks.length;
  const completed = tasks.filter(t => t.status === "completed").length;
  const inprogress = tasks.filter(t => t.status === "inprogress").length;
  const todo = tasks.filter(t => t.status === "todo").length;

  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);

  document.getElementById("dashTotal").textContent = total;
  document.getElementById("dashCompleted").textContent = completed;
  document.getElementById("dashInProgress").textContent = inprogress;
  document.getElementById("dashTodo").textContent = todo;
  document.getElementById("dashPercent").textContent = percent + "%";
}

let currentMonth = new Date();

function renderCalendar() {
  const grid = document.getElementById("calendarGrid");
  const monthLabel = document.getElementById("calendarMonth");

  if (!grid || !monthLabel) return;

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();

  monthLabel.textContent = currentMonth.toLocaleString("default", {
    month: "long",
    year: "numeric"
  });

  // Clear grid
  grid.innerHTML = "";

  // Add day labels
  const dayKeys = [
  "day_sun", "day_mon", "day_tue",
  "day_wed", "day_thu", "day_fri", "day_sat"
];

  dayKeys.forEach(key => {
    const label = document.createElement("div");
    label.className = "day-label";
    label.textContent = translations[key] || key;
    grid.appendChild(label);
  });

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Add blank cells before the 1st
  for (let i = 0; i < firstDay; i++) {
    const empty = document.createElement("div");
    empty.className = "calendar-day empty";
    grid.appendChild(empty);
  }

  // Add numbered days
  for (let day = 1; day <= daysInMonth; day++) {
    const cell = document.createElement("div");
    cell.className = "calendar-day";

    cell.innerHTML = `<h4>${day}</h4>`;

    const dateKey = `${year}-${String(month + 1).padStart(2, "0")}-${String(
      day
    ).padStart(2, "0")}`;

    // Show events on this date
    tasks
      .filter(t => t.date === dateKey)
      .forEach(t => {
        const p = document.createElement("p");
        p.textContent = t.title;
        cell.appendChild(p);
      });

    // Click → open event modal
    cell.addEventListener("click", () => {
      document.getElementById("eventDate").value = dateKey;
      document.getElementById("newEventModal").classList.remove("hidden");
      document.getElementById("modalOverlay").classList.remove("hidden");
    });

    grid.appendChild(cell);
  }
}

function renderAssigneeTags() {
  const container = document.getElementById("assigneeTags");
  if (!container) return;

  container.innerHTML = "";

  selectedPeople.forEach(person => {
    const tag = document.createElement("span");
    tag.className = "tag";
    tag.dataset.person = person;
    tag.textContent = person;

    tag.addEventListener("click", () => {
      if (person === "Me") return;
      selectedPeople = selectedPeople.filter(p => p !== person);
      renderAssigneeTags();
    });

    container.appendChild(tag);
  });
}

function renderFilteredTasks(filtered) {
  renderTasks(filtered);
}

// ==============================
// Sorting / Filtering
// ==============================
function applySorting() {
  const sortBy = document.getElementById("sortSelect").value;

  if (sortBy === "priority") {
    const priorityOrder = { high: 1, medium: 2, low: 3 };
    tasks.sort(
      (a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]
    );
  } else if (sortBy === "category") {
    tasks.sort((a, b) => a.category.localeCompare(b.category));
  } else if (sortBy === "date") {
    tasks.sort((a, b) => b.id - a.id);
  }
}

function applyFilters() {
  const category = document.getElementById("filterCategory").value;
  const status = document.getElementById("filterStatus").value;
  const searchQuery = document
    .getElementById("searchInput")
    .value.toLowerCase();
  const viewMode = document.getElementById("taskViewMode").value;

  const filtered = tasks.filter(task => {
    const matchCategory = category === "all" || task.category === category;
    const matchStatus = status === "all" || task.status === status;
    const matchSearch =
      task.title.toLowerCase().includes(searchQuery) ||
      (task.category || "").toLowerCase().includes(searchQuery)

    const assignedArray = Array.isArray(task.assignedTo)
      ? task.assignedTo
      : [task.assignedTo || "Me"];

    let matchView = true;

    if (viewMode === "mine") {
      matchView = assignedArray.includes(userProfile.name);
    }

    if (viewMode === "group") {
      const myGroups = Object.values(groups).filter(g =>
        g.members.includes(userProfile.name)
      );
      const groupMembers = new Set(myGroups.flatMap(g => g.members));
      matchView = assignedArray.some(a => groupMembers.has(a));
    }

    return matchCategory && matchStatus && matchSearch && matchView;
  });

  applySorting();
  renderFilteredTasks(filtered);
}

// ==============================
// Drag & Drop
// ==============================
function handleDragStart() {
  draggedTaskId = this.dataset.id;
  this.classList.add("dragging");
 }

 function handleDragEnd() {
  this.classList.remove("dragging");
 }

 function handleDragOver(e) {
  e.preventDefault();
 }

 function handleDrop() {
  const columnId = this.id;
  const task = tasks.find(t => t.id == draggedTaskId);
  if (!task) return;

  if (columnId === "todoColumn") task.status = "todo";
  if (columnId === "inProgressColumn") task.status = "inprogress";
  if (columnId === "completedColumn") task.status = "completed";

  saveTasks(tasks);
  renderTasks();
  updateRewards();
}

// ==============================
// Comments Modal
// ==============================
function openCommentModal(task) {
  activeTask = task;

  const modal = document.getElementById("commentModal");
  const list = document.getElementById("commentList");
  const textarea = document.getElementById("newComment");

  if (!modal || !list || !textarea) return;

  list.innerHTML = "";
  textarea.value = "";

  (task.comments || []).forEach(c => {
    const p = document.createElement("p");
    p.textContent = "- " + c;
    list.appendChild(p);
  });

  document.getElementById("modalOverlay").classList.remove("hidden");
  modal.classList.remove("hidden");
}

function closeCommentModal() {
  document.getElementById("modalOverlay").classList.add("hidden");
  document.getElementById("commentModal").classList.add("hidden");
  activeTask = null;
}

// ==============================
// Profile Modal
// ==============================
function openProfileModal() {
  const modal = document.getElementById("profileModal");
  if (!modal) return;

  document.getElementById("profileName").value = userProfile.name;
  document.getElementById("profileAvatar").value = userProfile.avatar;
  document.getElementById("profileTheme").value = userProfile.theme;

  modal.classList.remove("hidden");
  document.getElementById("modalOverlay").classList.remove("hidden");
}

function closeProfileModal() {
  document.getElementById("profileModal").classList.add("hidden");
  document.getElementById("modalOverlay").classList.add("hidden");
}

// ==============================
// People Selector Modal
// ==============================
function openPeopleModal() {
  rebuildAllPeopleList();

  const modal = document.getElementById("peopleModal");
  const list = document.getElementById("peopleList");

  if (!modal || !list) return;

  list.innerHTML = "";

  allPeople.forEach(person => {
    const row = document.createElement("div");
    row.innerHTML = `
      <label>
        <input type="checkbox" value="${person}" ${
      selectedPeople.includes(person) ? "checked" : ""
    }>
        ${person}
      </label>
    `;
    list.appendChild(row);
  });

  const groupButtons = document.getElementById("groupAssignButtons");
  groupButtons.innerHTML = "";

  Object.keys(groups).forEach(groupName => {
    const btn = document.createElement("button");
    btn.textContent = `Assign ${groupName}`;
    btn.onclick = () => {
      assignWholeGroup(groupName);
      openPeopleModal();
    };
    groupButtons.appendChild(btn);
  });

  modal.classList.remove("hidden");
  document.getElementById("modalOverlay").classList.remove("hidden");
}

function closePeopleModal() {
  document.getElementById("peopleModal").classList.add("hidden");
  document.getElementById("modalOverlay").classList.add("hidden");
}

function assignWholeGroup(groupName) {
  const group = groups[groupName];
  if (!group) return;

  selectedPeople = [...new Set([...selectedPeople, ...group.members])];
  renderAssigneeTags();
}

// ==============================
// Group Manager
// ==============================
function openGroupManager() {
  const modal = document.getElementById("groupModal");
  const list = document.getElementById("groupList");

  if (!modal || !list) return;

  list.innerHTML = "";

  Object.keys(groups).forEach(groupName => {
    const group = groups[groupName];

    const row = document.createElement("div");
    row.innerHTML = `
      <strong>${groupName}</strong> (Admin: ${group.admin})
      <button type="button" onclick="editGroup('${groupName}')">Edit</button>
      <button type="button" onclick="deleteGroup('${groupName}')">Delete</button>
    `;
    list.appendChild(row);
  });

  document.getElementById("groupMembersSection").classList.add("hidden");

  modal.classList.remove("hidden");
  document.getElementById("modalOverlay").classList.remove("hidden");
}

function closeGroupModal() {
  document.getElementById("groupModal").classList.add("hidden");
  document.getElementById("modalOverlay").classList.add("hidden");
}

window.editGroup = function (groupName) {
  const section = document.getElementById("groupMembersSection");
  const memberList = document.getElementById("groupMemberList");

  if (!section || !memberList) return;

  section.classList.remove("hidden");
  document.getElementById("currentGroupName").textContent = groupName;

  memberList.innerHTML = "";

  groups[groupName].members.forEach(member => {
    const row = document.createElement("div");
    row.innerHTML = `
      ${member}
      ${
        member !== groups[groupName].admin
          ? `<button type="button" onclick="removeMember('${groupName}', '${member}')">Remove</button>`
          : "<span>(Admin)</span>"
      }
    `;
    memberList.appendChild(row);
  });

  document.getElementById("addMemberBtn").onclick = () => {
    const name = document.getElementById("newMemberName").value.trim();
    if (!name) return;

    groups[groupName].members.push(name);
    saveGroups();
    document.getElementById("newMemberName").value = "";
    editGroup(groupName);
  };
};

window.removeMember = function (groupName, member) {
  groups[groupName].members = groups[groupName].members.filter(
    m => m !== member
  );
  saveGroups();
  editGroup(groupName);
};

window.deleteGroup = function (groupName) {
  delete groups[groupName];
  saveGroups();
  openGroupManager();
};

// ==============================
// Voice Input
// ==============================
function initVoiceInput() {
  const voiceBtn = document.getElementById("voiceBtn");
  const titleInput = document.getElementById("taskTitle");
  const categorySelect = document.getElementById("taskCategory");

  if (!voiceBtn || !titleInput || !categorySelect) return;

  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    voiceBtn.style.display = "none";
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = "en-US";
  recognition.interimResults = false;

  voiceBtn.addEventListener("click", () => {
    recognition.start();
    voiceBtn.classList.add("listening");
  });

  recognition.addEventListener("result", event => {
    const text = event.results[0][0].transcript.trim();
    titleInput.value = text;

    const newTask = createTask(text, categorySelect.value, ["Me"], "medium");
    tasks.push(newTask);
    saveTasks(tasks);
    renderTasks();
  });

  recognition.addEventListener("end", () => {
    voiceBtn.classList.remove("listening");
  });
}

// ==============================
// Notifications
// ==============================
function initNotifications() {
  const notifyBtn = document.getElementById("notifyBtn");
  const minutesInput = document.getElementById("notifyMinutes");

  if (!notifyBtn || !minutesInput) return;

  notifyBtn.addEventListener("click", async () => {
    const minutes = parseInt(minutesInput.value);
    if (!minutes || minutes <= 0) return;

    if (Notification.permission !== "granted") {
      await Notification.requestPermission();
    }

    const ms = minutes * 60 * 1000;

    setTimeout(() => {
      if (Notification.permission === "granted") {
        new Notification("Reminder", {
          body: "Your reminder is due!"
        });
      } else {
        alert("Reminder: Your time is up!");
      }
    }, ms);

    minutesInput.value = "";
  });
}

// ==============================
// View Helpers
// ==============================
function showTasks() {
  document.getElementById("calendarView").classList.add("hidden");
  document
    .getElementById("taskBoardSection")
    .scrollIntoView({ behavior: "smooth" });
}

function showDashboard() {
  document.getElementById("calendarView").classList.add("hidden");
  document
    .getElementById("dashboard")
    .scrollIntoView({ behavior: "smooth" });
}

function showCalendar() {
  const cal = document.getElementById("calendarView");
  cal.classList.remove("hidden");
  renderCalendar();
  cal.scrollIntoView({ behavior: "smooth" });
}

// ==============================
// Swipe Gestures
// ==============================
let touchStartX = 0;
let touchEndX = 0;

function handleGesture() {
  const swipeDistance = touchEndX - touchStartX;

  if (swipeDistance > 80) {
    showTasks();
  } else if (swipeDistance < -80) {
    showCalendar();
  }
}

document.addEventListener("touchstart", e => {
  touchStartX = e.changedTouches[0].screenX;
});

document.addEventListener("touchend", e => {
  if (e.target.closest("button")) return;
  touchEndX = e.changedTouches[0].screenX;
  handleGesture();
});

// ==============================
// Keyboard Shortcuts
// ==============================
document.addEventListener("keydown", e => {
  const key = e.key.toLowerCase();
  if (key === "d") showDashboard();
  if (key === "c") showCalendar();
  if (key === "t") showTasks();
});

// ==============================
// Event Listeners
// ==============================

function attachEventListeners() {
  // Add Task
  document.getElementById("addTaskBtn").addEventListener("click", () => {
    const titleInput = document.getElementById("taskTitle");
    const title = titleInput.value.trim();
    if (!title) return;

    const category = document.getElementById("taskCategory").value;
    const priority = document.getElementById("taskPriority").value;

    const newTask = createTask(title, category, [...selectedPeople], priority);

    tasks.push(newTask);
    saveTasks(tasks);
    renderTasks();
    titleInput.value = "";
  });

document.getElementById("closeEventModalBtn").addEventListener("click", () => {
  document.getElementById("newEventModal").classList.add("hidden");
  document.getElementById("modalOverlay").classList.add("hidden");
});

document.getElementById("saveEventBtn").addEventListener("click", () => {
  const title = document.getElementById("eventTitle").value.trim();
  const category = document.getElementById("eventCategory").value;
  const priority = document.getElementById("eventPriority").value;
  const date = document.getElementById("eventDate").value;

  if (!title || !date) return;

  const newTask = createTask(title, category, ["Me"], priority);
  newTask.date = date;

  tasks.push(newTask);
  saveTasks(tasks);

  renderTasks();
  renderCalendar();

  document.getElementById("newEventModal").classList.add("hidden");
  document.getElementById("modalOverlay").classList.add("hidden");

  document.getElementById("eventTitle").value = "";
});

  // Filters & Sorting
  ["sortSelect", "filterCategory", "filterStatus", "taskViewMode"].forEach(
    id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("change", applyFilters);
    }
  );

  document
    .getElementById("searchInput")
    .addEventListener("input", applyFilters);

  // Drag & Drop Columns
  ["todoColumn", "inProgressColumn", "completedColumn"].forEach(id => {
    const col = document.getElementById(id);
    col.addEventListener("dragover", handleDragOver);
    col.addEventListener("drop", handleDrop);
  });

  // Share / Export
  document.getElementById("shareBtn")?.addEventListener("click", copyShareText);
  document
    .getElementById("exportBtn")
    ?.addEventListener("click", exportShareText);

  // Profile Modal
  document
    .getElementById("profileBtn")
    .addEventListener("click", openProfileModal);
  document
    .getElementById("closeProfileBtn")
    .addEventListener("click", closeProfileModal);

  document.getElementById("saveProfileBtn").addEventListener("click", () => {
    userProfile.name =
      document.getElementById("profileName").value.trim() || "Me";
    userProfile.avatar =
      document.getElementById("profileAvatar").value.trim();
    userProfile.theme =
      document.getElementById("profileTheme").value || "light";
    saveProfile();
    loadProfile();
    closeProfileModal();
    renderTasks();
  });

  // People Modal
  document
    .getElementById("addPersonTagBtn")
    .addEventListener("click", openPeopleModal);

  document
    .getElementById("savePeopleSelectionBtn")
    .addEventListener("click", () => {
      const checks = document.querySelectorAll(
        "#peopleList input[type='checkbox']"
      );
      selectedPeople = [...checks]
        .filter(c => c.checked)
        .map(c => c.value);
      renderAssigneeTags();
      closePeopleModal();
    });

  document
    .getElementById("addPersonDirectBtn")
    .addEventListener("click", () => {
      const name = document
        .getElementById("newPersonName")
        .value.trim();
      if (!name) return;

      allPeople.add(name);
      selectedPeople.push(name);

      document.getElementById("newPersonName").value = "";
      renderAssigneeTags();
      openPeopleModal();
    });

  document
    .getElementById("closePeopleModalBtn")
    .addEventListener("click", closePeopleModal);

  // Group Manager
  document
    .getElementById("manageGroupsBtn")
    .addEventListener("click", openGroupManager);
  document.getElementById("addGroupBtn").addEventListener("click", () => {
    const name = document.getElementById("newGroupName").value.trim();
    if (!name) return;

    groups[name] = {
      admin: userProfile.name,
      members: [userProfile.name]
    };

    saveGroups();
    rebuildAllPeopleList();
    document.getElementById("newGroupName").value = "";
    openGroupManager();
  });
  document
    .getElementById("closeGroupModalBtn")
    .addEventListener("click", closeGroupModal);

  // Comments Modal
  document
    .getElementById("closeCommentBtn")
    .addEventListener("click", closeCommentModal);
  document
    .getElementById("saveCommentBtn")
    .addEventListener("click", () => {
      if (!activeTask) return;
      const textarea = document.getElementById("newComment");
      const text = textarea.value.trim();
      if (!text) return;

      activeTask.comments = activeTask.comments || [];
      activeTask.comments.push(text);
      saveTasks(tasks);
      openCommentModal(activeTask);
    });

  // Calendar Controls
  document.getElementById("prevMonth").addEventListener("click", () => {
    currentMonth.setMonth(currentMonth.getMonth() - 1);
    renderCalendar();
  });

  document.getElementById("nextMonth").addEventListener("click", () => {
    currentMonth.setMonth(currentMonth.getMonth() + 1);
    renderCalendar();
  });

  document.getElementById("toggleCalendar").addEventListener("click", () => {
    const cal = document.getElementById("calendarView");
    cal.classList.toggle("hidden");
    if (!cal.classList.contains("hidden")) renderCalendar();
  });

  document.getElementById("closeCalendar").addEventListener("click", () => {
    document.getElementById("calendarView").classList.add("hidden");
    document
      .getElementById("dashboard")
      .scrollIntoView({ behavior: "smooth" });
  });

  // Bottom Nav
  document.getElementById("navTasks").addEventListener("click", showTasks);
  document
    .getElementById("navDashboard")
    .addEventListener("click", showDashboard);
  document
    .getElementById("navCalendar")
    .addEventListener("click", showCalendar);
}

// ==============================
// Init App
// ==============================
function initApp() {
  loadProfile();
  initLanguage();

  tasks = loadTasks();
  renderTasks();
  renderAssigneeTags();
  renderCalendar();
  initVoiceInput();
  initNotifications();
  applyFilters();
}

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("confirmDeleteBtn").addEventListener("click", () => {
    if (taskToDelete !== null) {
      deleteTask(taskToDelete);
      taskToDelete = null;
    }
    closeDeleteConfirmModal();
  });

  document.getElementById("cancelDeleteBtn").addEventListener("click", () => {
    taskToDelete = null;
    closeDeleteConfirmModal();

  });
  initApp();
  attachEventListeners();
});