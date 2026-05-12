// ------------------------------
// Task Storage System (Day 2)
// ------------------------------

const TASKS_KEY = "smartReminderTasks";

// Load tasks from localStorage
export function loadTasks() {
  const saved = localStorage.getItem(TASKS_KEY);
  return saved ? JSON.parse(saved) : [];
}

// Save tasks to localStorage
export function saveTasks(tasks) {
  localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
}

// Create a new task object
export function createTask(title, category, assignedTo = "Me") {
  return {
    id: Date.now().toString(),
    title: title,
    category: category,
    description: "",
    assignedTo: "",
    status: "todo",
    createdAt: new Date().toISOString(),
    dueDate: "",
    comments: [],
    assignedTo
  };
}