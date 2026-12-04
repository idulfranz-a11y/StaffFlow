const teamCodeInput = document.getElementById("team-code");
const joinButton = document.getElementById("join-btn");
const joinMessage = document.getElementById("join-message");

// ============================================
// LEAVE TEAM ELEMENTS
// ============================================

const leaveTeamButton = document.getElementById("leave-team-btn");
const leaveTeamModal = document.getElementById("leave-team-modal");
const cancelLeaveTeamButton = document.getElementById("cancel-leave-team");
const confirmLeaveTeamButton = document.getElementById("confirm-leave-team");

let currentTeamId = null;

// ============================================
// JOIN TEAM
// ============================================

joinButton.addEventListener("click", async () => {
  const access_code = teamCodeInput.value.trim();

  if (!access_code) {
    joinMessage.textContent = "Please enter a team code.";
    return;
  }

  joinButton.disabled = true;
  joinMessage.textContent = "Joining team...";

  try {
    const response = await fetch("/api/teams/join", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({ access_code }),
    });

    const data = await response.json();

    if (!response.ok) {
      joinMessage.textContent = data.message || "Unable to join team.";
      return;
    }

    joinMessage.textContent = data.message;
    teamCodeInput.value = "";

    await loadMyTeam();
  } catch (error) {
    console.error("Join team error:", error);
    joinMessage.textContent = "Unable to connect to the server.";
  } finally {
    joinButton.disabled = false;
  }
});

// ============================================
// LOAD EMPLOYEE'S CURRENT TEAM
// ============================================

async function loadMyTeam() {
  try {
    const response = await fetch("/api/teams/my-team", {
      method: "GET",
      credentials: "include",
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("Loading team failed:", data.message);
      return;
    }

    // HTML ELEMENTS
    const teamTitle = document.getElementById("current-team-name");
    const managerName = document.getElementById("current-team-manager");

    const memberCount = document.getElementById("member-count");
    const memberTotal = document.getElementById("team-member-count");

    const memberList = document.getElementById("member-list");
    const memberTemplate = document.getElementById("member-template");

    // Clear previous members
    memberList.querySelectorAll(".member-row").forEach((row) => {
      row.remove();
    });

    // Check if employee belongs to a team
    if (!data.team) {
      currentTeamId = null;

      teamTitle.textContent = "No team yet";
      managerName.textContent = "You are not currently part of a team.";

      memberCount.textContent = "0";
      memberTotal.textContent = "0";

      leaveTeamButton.hidden = true;

      return;
    }

    const team = data.team;

    currentTeamId = team.id;

    // Display team name
    teamTitle.textContent = team.name;

    // Display manager name
    managerName.textContent = `Managed by: ${team.manager}`;

    // Display member count
    memberCount.textContent = team.members.length;
    memberTotal.textContent = team.members.length;

    // Show Leave Team button
    leaveTeamButton.hidden = false;

    // Display team members
    team.members.forEach((member) => {
      const clone = memberTemplate.content.cloneNode(true);

      const initials = member.name
        .split(" ")
        .map((name) => name.charAt(0))
        .join("")
        .toUpperCase();

      clone.querySelector(".member-initials").textContent = initials;
      clone.querySelector(".member-name").textContent = member.name;
      clone.querySelector(".member-role").textContent = member.role;

      memberList.appendChild(clone);
    });
  } catch (error) {
    console.error("Load team error:", error);
  }
}

// ============================================
// OPEN LEAVE TEAM MODAL
// ============================================

leaveTeamButton.addEventListener("click", () => {
  if (!currentTeamId) {
    return;
  }

  leaveTeamModal.showModal();
});

// ============================================
// CANCEL LEAVING TEAM
// ============================================

cancelLeaveTeamButton.addEventListener("click", () => {
  leaveTeamModal.close();
});

// ============================================
// CONFIRM LEAVING TEAM
// ============================================

confirmLeaveTeamButton.addEventListener("click", async () => {
  if (!currentTeamId) {
    return;
  }

  confirmLeaveTeamButton.disabled = true;
  confirmLeaveTeamButton.textContent = "Leaving...";

  try {
    const response = await fetch("/api/teams/leave", {
      method: "DELETE",
      credentials: "include",
    });

    const data = await response.json();

    if (!response.ok) {
      alert(data.message || "Unable to leave team.");
      return;
    }

    // Close confirmation modal
    leaveTeamModal.close();

    // Refresh team information
    await loadMyTeam();

    // Display success message
    joinMessage.textContent = "You have successfully left your team.";
  } catch (error) {
    console.error("Leave team error:", error);
    alert("Unable to connect to the server.");
  } finally {
    confirmLeaveTeamButton.disabled = false;
    confirmLeaveTeamButton.textContent = "Leave Team";
  }
});

// ============================================
// AUTOMATICALLY LOAD TEAM WHEN PAGE OPENS
// ============================================

loadMyTeam();
