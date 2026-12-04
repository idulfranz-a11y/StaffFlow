// ============================================
// My Team - Manager Functionality
// ============================================

const teamList = document.getElementById("team-list");

if (teamList) {
  // ---------- Elements ----------
  const template = document.getElementById("team-template");
  const nameInput = document.getElementById("team-name");
  const generateBtn = document.getElementById("generate-btn");
  const totalTeamValue = document.querySelector(".total-team-value");

  // ---------- Pagination Elements ----------
  const prevBtn = document.getElementById("prev-page");
  const nextBtn = document.getElementById("next-page");
  const pageIndicator = document.getElementById("page-indicator");

  // ---------- Delete Modal Elements ----------
  const deleteModal = document.getElementById("delete-modal");
  const cancelDeleteBtn = document.getElementById("cancel-delete");
  const confirmDeleteBtn = document.getElementById("confirm-delete");

  // ---------- Copy Modal Elements ----------
  const copyModal = document.getElementById("copy-modal");
  const okayCopyBtn = document.getElementById("okay-copy");

  // ---------- Team Details Modal Elements ----------
  const teamDetailsModal = document.getElementById("team-details-modal");
  const closeTeamDetailsBtn = document.getElementById("close-team-details");

  const detailsTeamName = document.getElementById("details-team-name");
  const detailsAccessCode = document.getElementById("details-access-code");
  const detailsManagerName = document.getElementById("details-manager-name");

  const detailsEmployeeList = document.getElementById("details-employee-list");

  const detailsEmployeeCount = document.getElementById(
    "details-employee-count",
  );

  const noTeamEmployees = document.getElementById("no-team-employees");

  // ---------- Remove Employee Modal Elements ----------
  const removeEmployeeModal = document.getElementById("remove-employee-modal");

  const removeEmployeeName = document.getElementById("remove-employee-name");

  const cancelRemoveEmployeeBtn = document.getElementById(
    "cancel-remove-employee",
  );

  const confirmRemoveEmployeeBtn = document.getElementById(
    "confirm-remove-employee",
  );

  // ---------- Recent Teams Elements ----------
  const recentTeamList = document.getElementById("recent-team-list");
  const recentTeamTemplate = document.getElementById("recent-team-template");

  // ---------- TEMPORARY DEBUGGING ----------
  console.log("Team List:", teamList);
  console.log("Recent Team List:", recentTeamList);
  console.log("Recent Team Template:", recentTeamTemplate);

  // ---------- Settings ----------
  const teamsPerPage = 3;

  let currentPage = 1;
  let selectedTeamId = null;
  let selectedEmployeeId = null;
  let selectedEmployeeName = "";

  // ---------- Data ----------
  let teams = [];

  // ============================================
  // Format Team Data
  // ============================================

  function formatTeam(team) {
    return {
      id: team.id,
      name: team.name || team.team_name || "Unnamed Team",
      code: team.code || team.access_code || "",
      members: Number(team.members ?? 0),
    };
  }

  // ============================================
  // Load Teams from MySQL
  // ============================================

  async function loadTeams() {
    try {
      const response = await fetch("/api/teams");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load teams.");
      }

      teams = Array.isArray(data.teams) ? data.teams.map(formatTeam) : [];

      renderTeams();
    } catch (error) {
      console.error("Loading teams failed:", error);
      alert(error.message || "Unable to load teams.");
    }
  }

  // ============================================
  // Count Total Teams
  // ============================================

  function countTeams() {
    if (totalTeamValue) {
      totalTeamValue.textContent = teams.length;
    }
  }

  // ============================================
  // Calculate Total Pages
  // ============================================

  function getTotalPages() {
    return Math.max(1, Math.ceil(teams.length / teamsPerPage));
  }

  // ============================================
  // Update Pagination
  // ============================================

  function updatePagination() {
    const totalPages = getTotalPages();

    currentPage = Math.max(1, Math.min(currentPage, totalPages));

    if (pageIndicator) {
      pageIndicator.textContent = `${currentPage} / ${totalPages}`;
    }

    if (prevBtn) {
      prevBtn.disabled = currentPage === 1;
    }

    if (nextBtn) {
      nextBtn.disabled = currentPage === totalPages;
    }
  }

  // ============================================
  // Render Teams
  // ============================================

  function renderTeams() {
    teamList.innerHTML = "";

    countTeams();

    const start = (currentPage - 1) * teamsPerPage;
    const end = start + teamsPerPage;

    const visibleTeams = teams.slice(start, end);

    if (teams.length === 0) {
      const empty = document.createElement("li");

      empty.className = "team-empty";
      empty.textContent =
        "No teams yet. Generate a code to create your first team.";

      teamList.appendChild(empty);
    } else {
      visibleTeams.forEach((team) => {
        const card = template.content.cloneNode(true);

        card.querySelector(".team-name").textContent = team.name;
        card.querySelector(".team-code").textContent = team.code;

        card.querySelector(".team-members").textContent =
          team.members + (team.members === 1 ? " member" : " members");

        const copyBtn = card.querySelector(".btn-copy");
        copyBtn.dataset.code = team.code;

        const delBtn = card.querySelector(".btn-delete");
        delBtn.dataset.id = team.id;
        delBtn.setAttribute("aria-label", "Delete " + team.name);

        // Team Details Button
        card.querySelector(".btn-details").dataset.id = team.id;

        teamList.appendChild(card);
      });
    }

    updatePagination();

    renderRecentTeams();

    if (window.lucide) {
      lucide.createIcons();
    }
  }

  // ============================================
  // Render Recent Teams
  // ============================================

  function renderRecentTeams() {
    if (!recentTeamList || !recentTeamTemplate) return;

    recentTeamList.innerHTML = "";

    const recentTeams = teams.slice(0, 3);

    if (recentTeams.length === 0) {
      const empty = document.createElement("li");

      empty.textContent = "No recent teams available.";
      empty.className = "recent-team-empty";

      recentTeamList.appendChild(empty);
      return;
    }

    recentTeams.forEach((team) => {
      const card = recentTeamTemplate.content.cloneNode(true);

      card.querySelector(".recent-team-name").textContent = team.name;
      card.querySelector(".recent-team-code").textContent = team.code;

      card.querySelector(".recent-team-members").textContent =
        team.members + (team.members === 1 ? " member" : " members");

      card.querySelector(".recent-team-details").href =
        "team-details.html?id=" + team.id;

      recentTeamList.appendChild(card);
    });

    if (window.lucide) {
      lucide.createIcons();
    }
  }

  // ============================================
  // Load Team Details
  // ============================================

  async function openTeamDetails(teamId) {
    try {
      selectedTeamId = Number(teamId);

      const response = await fetch(`/api/teams/${teamId}/details`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load team details.");
      }

      const team = data.team;
      const manager = data.manager;
      const employees = data.employees || [];

      // Display team information
      detailsTeamName.textContent = team.name;
      detailsAccessCode.textContent = team.access_code;
      detailsManagerName.textContent = manager.name;

      // Display employee count
      detailsEmployeeCount.textContent =
        employees.length +
        (employees.length === 1 ? " Employee" : " Employees");

      // Clear previous employee list
      detailsEmployeeList.innerHTML = "";

      if (employees.length === 0) {
        noTeamEmployees.hidden = false;
      } else {
        noTeamEmployees.hidden = true;

        employees.forEach((employee) => {
          const employeeRow = document.createElement("div");
          employeeRow.className = "details-employee-row";

          const employeeInfo = document.createElement("div");
          employeeInfo.className = "details-employee-info";

          const employeeName = document.createElement("span");
          employeeName.className = "details-employee-name";
          employeeName.textContent = employee.name;

          const removeBtn = document.createElement("button");
          removeBtn.type = "button";
          removeBtn.className = "btn-remove-employee";
          removeBtn.textContent = "Remove";
          removeBtn.dataset.id = employee.id;
          removeBtn.dataset.name = employee.name;

          employeeInfo.appendChild(employeeName);

          employeeRow.appendChild(employeeInfo);
          employeeRow.appendChild(removeBtn);

          detailsEmployeeList.appendChild(employeeRow);
        });
      }

      if (!teamDetailsModal.open) {
        teamDetailsModal.showModal();
      }
    } catch (error) {
      console.error("Loading team details failed:", error);
      alert(error.message || "Unable to load team details.");
    }
  }

  // ============================================
  // Open Remove Employee Confirmation
  // ============================================

  if (detailsEmployeeList) {
    detailsEmployeeList.addEventListener("click", (e) => {
      const removeBtn = e.target.closest(".btn-remove-employee");

      if (!removeBtn) return;

      selectedEmployeeId = Number(removeBtn.dataset.id);
      selectedEmployeeName = removeBtn.dataset.name;

      removeEmployeeName.textContent = selectedEmployeeName;

      removeEmployeeModal.showModal();
    });
  }

  // ============================================
  // Cancel Remove Employee
  // ============================================

  if (cancelRemoveEmployeeBtn && removeEmployeeModal) {
    cancelRemoveEmployeeBtn.addEventListener("click", () => {
      selectedEmployeeId = null;
      selectedEmployeeName = "";

      removeEmployeeModal.close();
    });
  }

  // ============================================
  // Confirm Remove Employee
  // ============================================

  if (confirmRemoveEmployeeBtn && removeEmployeeModal) {
    confirmRemoveEmployeeBtn.addEventListener("click", async () => {
      if (!selectedTeamId || !selectedEmployeeId) {
        alert("No employee selected.");
        return;
      }

      const teamId = selectedTeamId;
      const employeeId = selectedEmployeeId;

      try {
        confirmRemoveEmployeeBtn.disabled = true;
        confirmRemoveEmployeeBtn.textContent = "Removing...";

        const response = await fetch(
          `/api/teams/${teamId}/members/${employeeId}`,
          {
            method: "DELETE",
          },
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to remove employee.");
        }

        // Close confirmation modal
        removeEmployeeModal.close();

        // Clear selected employee
        selectedEmployeeId = null;
        selectedEmployeeName = "";

        // Refresh team details and employee count
        await openTeamDetails(teamId);

        // Refresh team cards and member counts
        await loadTeams();

        alert("Employee successfully removed from the team.");
      } catch (error) {
        console.error("Removing employee failed:", error);
        alert(error.message || "Unable to remove employee.");
      } finally {
        confirmRemoveEmployeeBtn.disabled = false;
        confirmRemoveEmployeeBtn.textContent = "Remove";
      }
    });
  }

  // ============================================
  // Close Team Details Modal
  // ============================================

  if (closeTeamDetailsBtn && teamDetailsModal) {
    closeTeamDetailsBtn.addEventListener("click", () => {
      teamDetailsModal.close();
      selectedTeamId = null;
    });
  }

  // ============================================
  // Create a Team in MySQL
  // ============================================

  async function createTeam() {
    const name = nameInput.value.trim();

    if (!name) {
      nameInput.focus();
      return;
    }

    if (name.length > 30) {
      alert("Team name must not exceed 30 characters.");
      nameInput.focus();
      return;
    }

    try {
      generateBtn.disabled = true;

      const response = await fetch("/api/teams", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          team_name: name,
        }),
      });

      const responseText = await response.text();

      console.log("API Status:", response.status);
      console.log("API Response:", responseText);

      let data;

      try {
        data = JSON.parse(responseText);
      } catch (error) {
        throw new Error(
          "Server returned HTML instead of JSON. Check the API route.",
        );
      }

      if (!response.ok) {
        throw new Error(data.message || "Unable to create team.");
      }

      if (!data.team) {
        throw new Error("The server did not return the created team.");
      }

      const newTeam = formatTeam(data.team);

      teams.unshift(newTeam);

      nameInput.value = "";
      currentPage = 1;

      renderTeams();
    } catch (error) {
      console.error("Creating team failed:", error);
      alert(error.message || "Unable to create team.");
    } finally {
      generateBtn.disabled = false;
    }
  }

  // ============================================
  // Generate Button
  // ============================================

  if (generateBtn) {
    generateBtn.addEventListener("click", createTeam);
  }

  // ============================================
  // Enter Key
  // ============================================

  if (nameInput) {
    nameInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        createTeam();
      }
    });
  }

  // ============================================
  // Team Card Actions
  // ============================================

  teamList.addEventListener("click", (e) => {
    const copy = e.target.closest(".btn-copy");
    const del = e.target.closest(".btn-delete");
    const details = e.target.closest(".btn-details");

    // Copy team code
    if (copy) {
      navigator.clipboard
        .writeText(copy.dataset.code)
        .then(() => {
          if (copyModal) {
            copyModal.showModal();
          }
        })
        .catch(() => {
          alert("Unable to copy team code.");
        });

      return;
    }

    // Open delete confirmation modal
    if (del) {
      selectedTeamId = Number(del.dataset.id);

      if (deleteModal) {
        deleteModal.showModal();
      }

      return;
    }

    // Open team details modal
    if (details) {
      openTeamDetails(details.dataset.id);
    }
  });

  // ============================================
  // Close Copy Success Modal
  // ============================================

  if (okayCopyBtn && copyModal) {
    okayCopyBtn.addEventListener("click", () => {
      copyModal.close();
    });
  }

  // ============================================
  // Cancel Delete
  // ============================================

  if (cancelDeleteBtn && deleteModal) {
    cancelDeleteBtn.addEventListener("click", () => {
      selectedTeamId = null;
      deleteModal.close();
    });
  }

  // ============================================
  // Archive Team Confirmation
  // ============================================

  if (confirmDeleteBtn && deleteModal) {
    confirmDeleteBtn.addEventListener("click", async () => {
      if (!selectedTeamId) {
        alert("No team selected.");
        return;
      }

      try {
        confirmDeleteBtn.disabled = true;
        confirmDeleteBtn.textContent = "Archiving...";

        const response = await fetch(`/api/teams/${selectedTeamId}/archive`, {
          method: "PATCH",
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to archive team.");
        }

        teams = teams.filter((team) => team.id !== selectedTeamId);

        selectedTeamId = null;

        deleteModal.close();

        currentPage = Math.min(currentPage, getTotalPages());

        renderTeams();

        alert("Team archived successfully. All records have been preserved.");
      } catch (error) {
        console.error("Archiving team failed:", error);
        alert(error.message || "Unable to archive team.");
      } finally {
        confirmDeleteBtn.disabled = false;
        confirmDeleteBtn.textContent = "Delete";
      }
    });
  }

  // ============================================
  // Previous Page
  // ============================================

  if (prevBtn) {
    prevBtn.addEventListener("click", () => {
      if (currentPage > 1) {
        currentPage--;
        renderTeams();
      }
    });
  }

  // ============================================
  // Next Page
  // ============================================

  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      if (currentPage < getTotalPages()) {
        currentPage++;
        renderTeams();
      }
    });
  }

  // ============================================
  // Initial Display
  // ============================================

  loadTeams();
}

// ============================================
// Manager Dashboard - Task Statistics
// ============================================

const totalTaskValue = document.querySelector("#boxes1 .task-value");
const completedTaskValue = document.querySelector("#boxes2 .task-value");
const pendingTaskValue = document.querySelector("#boxes3 .task-value");
const overdueTaskValue = document.querySelector("#boxes4 .task-value");

async function loadTaskStatistics() {
  try {
    const response = await fetch("/api/tasks/statistics");
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to load task statistics.");
    }

    const stats = data.statistics;

    totalTaskValue.textContent = stats.totalTasks;
    completedTaskValue.textContent = stats.completedTasks;
    pendingTaskValue.textContent = stats.pendingTasks;
    overdueTaskValue.textContent = stats.overdueTasks;

    console.log("Dashboard statistics loaded:", stats);
  } catch (error) {
    console.error("Loading dashboard statistics failed:", error);
  }
}

// Only run on the Home dashboard
if (
  totalTaskValue &&
  completedTaskValue &&
  pendingTaskValue &&
  overdueTaskValue
) {
  loadTaskStatistics();
}
