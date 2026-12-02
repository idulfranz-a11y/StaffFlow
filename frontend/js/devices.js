// ============================================
// STAFFFLOW DEVICE DETECTION
// ============================================

async function detectDevice() {
  try {
    const response = await fetch("/api/device");

    if (!response.ok) {
      throw new Error("Device detection failed");
    }

    const data = await response.json();

    // Add device type to the HTML body
    document.body.dataset.device = data.device;

    console.log("StaffFlow Device:", data.device);
  } catch (error) {
    console.error("Device detection error:", error);
  }
}

detectDevice();
