document.addEventListener("DOMContentLoaded", loadEmployeeDashboard);

// ============================================
// EMPLOYEE DASHBOARD
// ============================================

async function loadEmployeeDashboard() {
  const taskList = document.getElementById("upcoming-task-list");

  try {
    const response = await fetch("/api/tasks/my-tasks", {
      credentials: "same-origin",
    });

    if (!response.ok) {
      throw new Error(`Failed to retrieve tasks: ${response.status}`);
    }

    const data = await response.json();
    const tasks = data.tasks || [];

    // Get today's date in YYYY-MM-DD format
    const now = new Date();

    const today = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");

    // Normalize database dates
    function getDateString(value) {
      if (!value) return "";

      if (value instanceof Date) {
        return [
          value.getFullYear(),
          String(value.getMonth() + 1).padStart(2, "0"),
          String(value.getDate()).padStart(2, "0"),
        ].join("-");
      }

      return String(value).slice(0, 10);
    }

    // ========================================
    // 1. DASHBOARD STATISTICS
    // ========================================

    const totalTasks = tasks.length;

    const completedTasks = tasks.filter(
      (task) => task.status === "Completed",
    ).length;

    const pendingTasks = tasks.filter(
      (task) => task.status === "Pending",
    ).length;

    const overdueTasks = tasks.filter((task) => {
      const deadline = getDateString(task.deadline);

      return deadline && deadline < today && task.status !== "Completed";
    }).length;

    // Update the four dashboard cards
    document.querySelector("#boxes1 .task-value").textContent = totalTasks;
    document.querySelector("#boxes2 .task-value").textContent = completedTasks;
    document.querySelector("#boxes3 .task-value").textContent = pendingTasks;
    document.querySelector("#boxes4 .task-value").textContent = overdueTasks;

    // ========================================
    // 2. UPCOMING DEADLINES
    // ========================================

    if (!taskList) return;

    const upcomingTasks = tasks
      .filter((task) => {
        const deadline = getDateString(task.deadline);

        return deadline && deadline >= today && task.status !== "Completed";
      })
      .sort((a, b) => {
        return getDateString(a.deadline).localeCompare(
          getDateString(b.deadline),
        );
      })
      .slice(0, 3);

    taskList.replaceChildren();

    if (upcomingTasks.length === 0) {
      const emptyMessage = document.createElement("p");
      emptyMessage.textContent = "No upcoming deadlines.";
      taskList.appendChild(emptyMessage);
      return;
    }

    upcomingTasks.forEach((task) => {
      const row = document.createElement("div");
      row.className = "upcoming-task";

      const info = document.createElement("div");
      info.className = "upcoming-task-info";

      const title = document.createElement("h3");
      title.textContent = task.title;

      const deadline = document.createElement("p");

      const [year, month, day] = getDateString(task.deadline)
        .split("-")
        .map(Number);

      const formattedDate = new Date(year, month - 1, day);

      deadline.textContent =
        "Due: " +
        formattedDate.toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        });

      const priority = document.createElement("span");
      const priorityValue = String(task.priority || "Low").toLowerCase();

      priority.className = `upcoming-priority ${priorityValue}`;
      priority.textContent = task.priority || "Low";

      info.append(title, deadline);
      row.append(info, priority);

      taskList.appendChild(row);
    });
  } catch (error) {
    console.error("Employee dashboard error:", error);

    if (taskList) {
      taskList.textContent = "Unable to load upcoming deadlines.";
    }
  }
}
