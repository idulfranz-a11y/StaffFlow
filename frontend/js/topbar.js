// ============================================
// TOPBAR ACCOUNT INFORMATION
// ============================================

async function loadAccountInfo() {
  const nameElement = document.getElementById("account-name-topbar");
  const roleElement = document.getElementById("role-name-topbar");

  if (!nameElement || !roleElement) return;

  try {
    const response = await fetch("/api/profile", {
      credentials: "include",
    });

    if (!response.ok) {
      throw new Error("Unable to retrieve account information.");
    }

    const data = await response.json();
    const user = data.user;

    nameElement.textContent = `${user.first_name} ${user.last_name}`;

    roleElement.textContent =
      user.role.charAt(0).toUpperCase() + user.role.slice(1);
  } catch (error) {
    console.error("Topbar loading error:", error);
  }
}

document.addEventListener("DOMContentLoaded", loadAccountInfo);
