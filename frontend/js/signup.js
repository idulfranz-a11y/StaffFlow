// ============================================
// SIGNUP ELEMENTS
// ============================================

const firstName = document.getElementById("firstName");
const lastName = document.getElementById("lastName");
const accountID = document.getElementById("id");
const Ypassword = document.getElementById("rightPassword");
const role = document.getElementById("selec-role");

const signupButton = document.getElementById("legitNaSignUp");

// ============================================
// SIGNUP MODAL
// ============================================

const signupDialog = document.getElementById("signupDialog");
const signupDialogTitle = document.getElementById("signupDialogTitle");
const signupDialogMessage = document.getElementById("signupDialogMessage");
const signupDialogBtn = document.getElementById("signupDialogBtn");

function showSignupModal(title, message) {
  signupDialogTitle.textContent = title;
  signupDialogMessage.textContent = message;
  signupDialog.hidden = false;
  signupDialogBtn.focus();
}

function closeSignupModal() {
  signupDialog.hidden = true;
  signupButton.focus();
}

signupDialogBtn.addEventListener("click", closeSignupModal);

// ============================================
// SIGNUP LOGIC
// ============================================

signupButton.addEventListener("click", async function (event) {
  event.preventDefault();

  const first = firstName.value.trim();
  const last = lastName.value.trim();
  const id = accountID.value.trim();
  const pass = Ypassword.value;
  const selectedRole = role.value;

  // Check empty fields
  if (!first || !last || !id || !pass || !selectedRole) {
    showSignupModal(
      "Missing Information",
      "Please fill in all fields before creating your account.",
    );
    return;
  }

  // Validate account role
  const allowedRoles = ["manager", "employee"];

  if (!allowedRoles.includes(selectedRole)) {
    showSignupModal("Invalid Role", "Please select a valid account role.");
    return;
  }

  // Validate names
  const namePattern = /^[a-zA-Z\s'-]+$/;

  if (!namePattern.test(first) || !namePattern.test(last)) {
    showSignupModal("Invalid Name", "Names must contain letters only.");
    return;
  }

  const signupData = {
    first_name: first,
    last_name: last,
    id_number: id,
    password: pass,
    role: selectedRole,
  };

  signupButton.disabled = true;

  try {
    const response = await fetch("/api/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(signupData),
    });

    const result = await response.json();

    if (!response.ok) {
      showSignupModal(
        "Registration Failed",
        result.message || "Registration failed. Please try again.",
      );
      return;
    }

    showSignupModal(
      "Registration Successful",
      result.message || "Your account has been created successfully.",
    );
  } catch (error) {
    console.error("Registration request failed:", error);

    showSignupModal(
      "Connection Error",
      "Unable to connect to the server. Please try again.",
    );
  } finally {
    signupButton.disabled = false;
  }
});
