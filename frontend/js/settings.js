// ============================================
// StaffFlow Settings
// ============================================

// LOAD USER PROFILE
async function loadProfile() {
  const profileName = document.getElementById("profile-name");
  const profileId = document.getElementById("profile-id");
  const profileRole = document.getElementById("profile-role");

  // Stop if the profile elements are missing
  if (!profileName || !profileId || !profileRole) {
    console.error("Profile HTML elements were not found.");
    return;
  }

  try {
    const response = await fetch("http://localhost:3000/api/profile", {
      method: "GET",
      credentials: "include",
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Failed to load profile.");
    }

    const user = data.user;

    profileName.textContent = `${user.first_name} ${user.last_name}`;
    profileId.textContent = user.id_number;
    profileRole.textContent =
      user.role.charAt(0).toUpperCase() + user.role.slice(1);
  } catch (error) {
    console.error("Profile loading error:", error);

    profileName.textContent = "Unable to load";
    profileId.textContent = "Unable to load";
    profileRole.textContent = "Unable to load";
  }
}

// ============================================
// LIGHT AND DARK MODE BUTTONS
// ============================================

const lightBtn = document.getElementById("light-btn");
const darkBtn = document.getElementById("darkbtn");

function setTheme(theme) {
  document.body.classList.remove("light-mode", "dark-mode");
  document.body.classList.add(`${theme}-mode`);

  localStorage.setItem("staffflow-theme", theme);
}

if (lightBtn) {
  lightBtn.addEventListener("click", () => {
    setTheme("light");
  });
}

if (darkBtn) {
  darkBtn.addEventListener("click", () => {
    setTheme("dark");
  });
}

// ============================================
// LOAD SAVED THEME
// ============================================

const savedTheme = localStorage.getItem("staffflow-theme") || "light";
setTheme(savedTheme);

// ============================================
// INITIALIZE SETTINGS
// ============================================

document.addEventListener("DOMContentLoaded", () => {
  loadProfile();
});
