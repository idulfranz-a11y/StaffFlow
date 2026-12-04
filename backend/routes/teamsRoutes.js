const express = require("express");
const teamsController = require("../controllers/teamsController");

const router = express.Router();

// ============================================
// Manager routes
// ============================================

router.get("/", teamsController.getTeams);
router.post("/", teamsController.createTeam);
router.patch("/:teamId/archive", teamsController.archiveTeam);

// Remove employee from team
router.delete("/:teamId/members/:employeeId", teamsController.removeTeamMember);

// ============================================
// Employee routes
// ============================================

router.post("/join", teamsController.joinTeam);
router.get("/my-team", teamsController.getMyTeam);

router.delete("/leave", teamsController.leaveTeam);

// ============================================
// Team information routes
// ============================================

router.get("/:teamId/members", teamsController.getTeamMembers);
router.get("/:teamId/details", teamsController.getTeamDetails);

module.exports = router;
