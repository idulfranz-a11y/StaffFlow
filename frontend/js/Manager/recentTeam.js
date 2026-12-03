// ============================================
// Recent Teams - Manager Home Dashboard
// ============================================

// ---------- Elements ----------
const recentTeamList = document.getElementById("recent-team-list");
const recentTeamTemplate = document.getElementById("recent-team-template");

const teamDetailsDialog = document.getElementById("team-details-dialog");
const closeTeamDetails = document.getElementById("close-team-details");

const teamEmployeesList = document.getElementById("team-employees-list");
const teamEmployeeTemplate = document.getElementById("team-employee-template");

const teamTasksList = document.getElementById("team-tasks-list");
const teamTaskTemplate = document.getElementById("team-task-template");

// ============================================
// Load Recent Teams from MySQL
// ============================================

async function loadRecentTeams() {
  if (!recentTeamList || !recentTeamTemplate) return;

  try {
    const response = await fetch("/api/teams");
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to load recent teams.");
    }

    const teams = Array.isArray(data.teams) ? data.teams : [];

    renderRecentTeams(teams);
  } catch (error) {
    console.error("Loading recent teams failed:", error);

    recentTeamList.innerHTML = "";

    const errorMessage = document.createElement("li");
    errorMessage.className = "recent-team-empty";
    errorMessage.textContent = "Unable to load recent teams.";

    recentTeamList.appendChild(errorMessage);
  }
}

// ============================================
// Render Recent Teams
// ============================================

function renderRecentTeams(teams) {
  recentTeamList.innerHTML = "";

  const recentTeams = teams.slice(0, 3);

  if (recentTeams.length === 0) {
    const empty = document.createElement("li");
    empty.className = "recent-team-empty";
    empty.textContent = "No recent teams available.";

    recentTeamList.appendChild(empty);
    return;
  }

  recentTeams.forEach((team) => {
    const card = recentTeamTemplate.content.cloneNode(true);

    card.querySelector(".recent-team-name").textContent =
      team.name || team.team_name || "Unnamed Team";

    card.querySelector(".recent-team-code").textContent =
      team.code || team.access_code || "";

    const members = Number(team.members ?? 0);

    card.querySelector(".recent-team-members").textContent =
      members + (members === 1 ? " member" : " members");

    const teamId = team.id ?? team.team_id;

    const detailsButton = card.querySelector(".recent-team-details");

    detailsButton.addEventListener("click", () => {
      openTeamDetails(teamId);
    });

    recentTeamList.appendChild(card);
  });

  if (window.lucide) {
    lucide.createIcons();
  }
}

// ============================================
// Show Empty or Error Message
// ============================================

function showListMessage(list, message) {
  const item = document.createElement("li");

  item.className = "recent-team-empty";
  item.textContent = message;

  list.appendChild(item);
}

// ============================================
// Format Deadline
// ============================================

function formatDeadline(deadline) {
  if (!deadline) return "No deadline";

  // Keep the original calendar date without timezone shifting.
  return String(deadline).slice(0, 10);
}

// ============================================
// Open Team Details and Fetch MySQL Data
// ============================================

async function openTeamDetails(teamId) {
  if (!teamDetailsDialog) return;

  if (!teamId) {
    console.error("Unable to identify the selected team.");
    return;
  }

  // Clear previous information
  teamEmployeesList.innerHTML = "";
  teamTasksList.innerHTML = "";

  // Show loading messages
  showListMessage(teamEmployeesList, "Loading employees...");
  showListMessage(teamTasksList, "Loading tasks...");

  // Open dialog
  if (!teamDetailsDialog.open) {
    teamDetailsDialog.showModal();
  }

  try {
    // Request selected team's details from the backend
    const response = await fetch(
      `/api/teams/${encodeURIComponent(teamId)}/details`,
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to load team details.");
    }

    // Display employees and tasks
    renderTeamEmployees(data.employees || []);
    renderTeamTasks(data.tasks || []);
  } catch (error) {
    console.error("Loading team details failed:", error);

    teamEmployeesList.innerHTML = "";
    teamTasksList.innerHTML = "";

    showListMessage(
      teamEmployeesList,
      error.message || "Unable to load employees.",
    );

    showListMessage(teamTasksList, "Unable to load tasks.");
  }
}

// ============================================
// Render Team Employees
// ============================================

function renderTeamEmployees(employees) {
  teamEmployeesList.innerHTML = "";

  if (!Array.isArray(employees) || employees.length === 0) {
    showListMessage(teamEmployeesList, "No employees in this team yet.");
    return;
  }

  employees.forEach((employee) => {
    const item = teamEmployeeTemplate.content.cloneNode(true);

    item.querySelector(".team-employee-name").textContent =
      employee.name || "Unnamed Employee";

    teamEmployeesList.appendChild(item);
  });
}

// ============================================
// Render Team Tasks
// ============================================

function renderTeamTasks(tasks) {
  teamTasksList.innerHTML = "";

  if (!Array.isArray(tasks) || tasks.length === 0) {
    showListMessage(teamTasksList, "No tasks available for this team.");
    return;
  }

  tasks.forEach((task) => {
    const item = teamTaskTemplate.content.cloneNode(true);

    item.querySelector(".team-task-title").textContent =
      task.title || "Untitled Task";

    item.querySelector(".team-task-description").textContent =
      task.description || "No description provided.";

    item.querySelector(".team-task-deadline span").textContent = formatDeadline(
      task.deadline,
    );

    const assigneeList = item.querySelector(".team-task-assignee-list");

    const assignedEmployees = Array.isArray(task.assigned_employees)
      ? task.assigned_employees
      : [];

    if (assignedEmployees.length === 0) {
      showListMessage(assigneeList, "No employees assigned.");
    } else {
      assignedEmployees.forEach((employee) => {
        const employeeItem = document.createElement("li");

        employeeItem.textContent = employee.name || "Unnamed Employee";

        assigneeList.appendChild(employeeItem);
      });
    }

    teamTasksList.appendChild(item);
  });
}

// ============================================
// Close Team Details Dialog
// ============================================

if (closeTeamDetails && teamDetailsDialog) {
  closeTeamDetails.addEventListener("click", () => {
    teamDetailsDialog.close();
  });

  teamDetailsDialog.addEventListener("click", (event) => {
    if (event.target === teamDetailsDialog) {
      teamDetailsDialog.close();
    }
  });
}

// ============================================
// Initial Display
// ============================================

loadRecentTeams();
