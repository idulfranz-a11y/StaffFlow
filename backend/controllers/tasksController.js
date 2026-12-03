const db = require("../database");
const fs = require("fs");
const path = require("path");

// ============================================
// Helper: Remove Uploaded Task Attachment
// ============================================

const removeTaskAttachmentFile = (file) => {
  if (!file?.path) return;

  fs.unlink(file.path, (error) => {
    if (error && error.code !== "ENOENT") {
      console.error("Attachment cleanup failed:", error.message);
    }
  });
};

// ============================================
// Create a Task (Manager)
// ============================================

const createTask = (req, res) => {
  const cleanupFile = () => removeTaskAttachmentFile(req.file);

  // 1. Verify manager session
  if (!req.session.user || req.session.user.role !== "manager") {
    cleanupFile();

    return res.status(403).json({
      message: "Only managers can create tasks.",
    });
  }

  const managerID = req.session.user.id;

  let { title, description, team_id, priority, deadline, assigned_members } =
    req.body;

  // 2. Parse assigned_members because FormData sends it as a string
  if (typeof assigned_members === "string") {
    try {
      assigned_members = JSON.parse(assigned_members);
    } catch (error) {
      cleanupFile();

      return res.status(400).json({
        message: "Invalid employee selection format.",
      });
    }
  }

  // 3. Validate task information
  if (typeof title !== "string" || !title.trim()) {
    cleanupFile();

    return res.status(400).json({
      message: "Task title is required.",
    });
  }

  if (title.trim().length > 150) {
    cleanupFile();

    return res.status(400).json({
      message: "Task title must not exceed 150 characters.",
    });
  }

  if (!team_id || !Number.isInteger(Number(team_id))) {
    cleanupFile();

    return res.status(400).json({
      message: "Please select a valid team.",
    });
  }

  if (!deadline) {
    cleanupFile();

    return res.status(400).json({
      message: "Task deadline is required.",
    });
  }

  if (!Array.isArray(assigned_members) || assigned_members.length === 0) {
    cleanupFile();

    return res.status(400).json({
      message: "Please assign the task to at least one employee.",
    });
  }

  const allowedPriorities = ["Low", "Medium", "High"];

  if (!allowedPriorities.includes(priority)) {
    cleanupFile();

    return res.status(400).json({
      message: "Invalid task priority.",
    });
  }

  const cleanTitle = title.trim();
  const cleanDescription =
    typeof description === "string" ? description.trim() : "";

  const selectedTeam = Number(team_id);
  const employeeIDs = [...new Set(assigned_members.map(Number))];

  if (employeeIDs.some((id) => !Number.isSafeInteger(id) || id <= 0)) {
    cleanupFile();

    return res.status(400).json({
      message: "Invalid employee selection.",
    });
  }

  // 4. Verify that the team belongs to this manager
  const checkTeam = `
    SELECT id
    FROM teams
    WHERE id = ? AND manager_id = ?
    LIMIT 1
  `;

  db.query(checkTeam, [selectedTeam, managerID], (error, teams) => {
    if (error) {
      cleanupFile();

      console.error("Team verification failed:", error.message);

      return res.status(500).json({
        message: "Unable to verify the selected team.",
      });
    }

    if (teams.length === 0) {
      cleanupFile();

      return res.status(403).json({
        message: "You do not own this team.",
      });
    }

    // 5. Verify that all selected employees belong to the team
    const placeholders = employeeIDs.map(() => "?").join(", ");

    const checkMembers = `
      SELECT tm.user_id
      FROM team_members tm
      JOIN users u ON tm.user_id = u.id
      WHERE tm.team_id = ?
        AND tm.user_id IN (${placeholders})
        AND u.role = 'employee'
    `;

    db.query(checkMembers, [selectedTeam, ...employeeIDs], (error, members) => {
      if (error) {
        cleanupFile();

        console.error("Employee verification failed:", error.message);

        return res.status(500).json({
          message: "Unable to verify selected employees.",
        });
      }

      if (members.length !== employeeIDs.length) {
        cleanupFile();

        return res.status(400).json({
          message: "One or more selected employees do not belong to this team.",
        });
      }

      // 6. Begin database transaction
      db.beginTransaction((error) => {
        if (error) {
          cleanupFile();

          console.error("Transaction failed:", error.message);

          return res.status(500).json({
            message: "Unable to start task creation.",
          });
        }

        // Handle transaction errors
        const failTransaction = (message, logMessage, error) => {
          db.rollback(() => {
            cleanupFile();

            if (error) {
              console.error(logMessage, error.message);
            }

            return res.status(500).json({ message });
          });
        };

        // Commit transaction
        const finishTransaction = (taskRecordID, finalTaskID) => {
          db.commit((error) => {
            if (error) {
              return failTransaction(
                "Unable to save task.",
                "Transaction commit failed:",
                error,
              );
            }

            return res.status(201).json({
              message: "Task created successfully!",
              task: {
                id: taskRecordID,
                task_id: finalTaskID,
                title: cleanTitle,
                team_id: selectedTeam,
                assigned_members: employeeIDs,
                attachment: req.file
                  ? {
                      file_name: req.file.originalname,
                    }
                  : null,
              },
            });
          });
        };

        // 7. Insert main task
        const insertTask = `
          INSERT INTO tasks (
            task_id,
            title,
            description,
            assigned_by,
            team_id,
            deadline,
            priority
          )
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `;

        const temporaryTaskID = `TEMP-${Date.now()}`;

        db.query(
          insertTask,
          [
            temporaryTaskID,
            cleanTitle,
            cleanDescription,
            managerID,
            selectedTeam,
            deadline,
            priority,
          ],
          (error, result) => {
            if (error) {
              return failTransaction(
                "Unable to create task.",
                "Task insertion failed:",
                error,
              );
            }

            const taskRecordID = result.insertId;
            const finalTaskID = `TASK-${String(taskRecordID).padStart(4, "0")}`;

            // 8. Update task reference
            const updateTaskID = `
              UPDATE tasks
              SET task_id = ?
              WHERE id = ?
            `;

            db.query(updateTaskID, [finalTaskID, taskRecordID], (error) => {
              if (error) {
                return failTransaction(
                  "Unable to generate task reference.",
                  "Task ID update failed:",
                  error,
                );
              }

              // 9. Create employee assignments
              const assignmentValues = employeeIDs.map((employeeID) => [
                taskRecordID,
                employeeID,
              ]);

              const insertAssignments = `
                INSERT INTO task_assignments (
                  task_record_id,
                  user_id
                )
                VALUES ?
              `;

              db.query(insertAssignments, [assignmentValues], (error) => {
                if (error) {
                  return failTransaction(
                    "Unable to assign task to employees.",
                    "Assignment insertion failed:",
                    error,
                  );
                }

                // 10. Save attachment if the manager uploaded one
                if (req.file) {
                  const insertAttachment = `
                    INSERT INTO task_attachments (
                      task_record_id,
                      file_name,
                      stored_name,
                      file_path
                    )
                    VALUES (?, ?, ?, ?)
                  `;

                  db.query(
                    insertAttachment,
                    [
                      taskRecordID,
                      req.file.originalname,
                      req.file.filename,
                      req.file.path,
                    ],
                    (error) => {
                      if (error) {
                        return failTransaction(
                          "Unable to save task attachment.",
                          "Attachment insertion failed:",
                          error,
                        );
                      }

                      finishTransaction(taskRecordID, finalTaskID);
                    },
                  );
                } else {
                  finishTransaction(taskRecordID, finalTaskID);
                }
              });
            });
          },
        );
      });
    });
  });
};

// ============================================
// Submit Work (Employee)
// ============================================

const submitWork = (req, res) => {
  // 1. Verify employee session
  if (!req.session.user || req.session.user.role !== "employee") {
    if (req.file) fs.unlink(req.file.path, () => {});

    return res.status(403).json({
      message: "Only employees can submit work.",
    });
  }

  // 2. Check uploaded file
  if (!req.file) {
    return res.status(400).json({
      message: "Please attach a file before submitting.",
    });
  }

  const employeeID = req.session.user.id;
  const taskID = req.params.taskId;

  const removeUploadedFile = () => {
    fs.unlink(req.file.path, () => {});
  };

  // 3. Verify employee assignment
  const checkAssignment = `
    SELECT ta.id AS assignment_id
    FROM tasks t
    JOIN task_assignments ta
      ON t.id = ta.task_record_id
    WHERE t.task_id = ?
      AND ta.user_id = ?
    LIMIT 1
  `;

  db.query(checkAssignment, [taskID, employeeID], (error, results) => {
    if (error) {
      removeUploadedFile();

      console.error("Assignment verification failed:", error.message);

      return res.status(500).json({
        message: "Unable to verify task assignment.",
      });
    }

    if (results.length === 0) {
      removeUploadedFile();

      return res.status(403).json({
        message: "You are not assigned to this task.",
      });
    }

    const assignmentID = results[0].assignment_id;

    // 4. Create or retrieve submission record
    const createSubmission = `
      INSERT INTO task_submissions (assignment_id)
      VALUES (?)
      ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)
    `;

    db.query(createSubmission, [assignmentID], (error, result) => {
      if (error) {
        removeUploadedFile();

        console.error("Submission creation failed:", error.message);

        return res.status(500).json({
          message: "Unable to prepare your submission.",
        });
      }

      const submissionID = result.insertId;

      // 5. Check latest submission version
      const latestVersion = `
        SELECT status
        FROM submission_versions
        WHERE submission_id = ?
        ORDER BY id DESC
        LIMIT 1
      `;

      db.query(latestVersion, [submissionID], (error, versions) => {
        if (error) {
          removeUploadedFile();

          console.error("Submission check failed:", error.message);

          return res.status(500).json({
            message: "Unable to check your previous submission.",
          });
        }

        if (versions.length > 0 && versions[0].status === "Submitted") {
          removeUploadedFile();

          return res.status(409).json({
            message: "Your work is already submitted.",
          });
        }

        // 6. Save new submission version
        const insertVersion = `
          INSERT INTO submission_versions (
            submission_id,
            file_name,
            stored_name,
            file_path,
            status
          )
          VALUES (?, ?, ?, ?, 'Submitted')
        `;

        db.query(
          insertVersion,
          [
            submissionID,
            req.file.originalname,
            req.file.filename,
            req.file.path,
          ],
          (error, result) => {
            if (error) {
              removeUploadedFile();

              console.error("File submission failed:", error.message);

              return res.status(500).json({
                message: "Unable to save your submission.",
              });
            }

            return res.status(201).json({
              message: "Work submitted successfully!",
              submission: {
                id: result.insertId,
                file_name: req.file.originalname,
                status: "Submitted",
              },
            });
          },
        );
      });
    });
  });
};

// ============================================
// Get Assigned Tasks (Employee)
// ============================================

const getMyTasks = (req, res) => {
  // 1. Verify employee session
  if (!req.session.user || req.session.user.role !== "employee") {
    return res.status(403).json({
      message: "Only employees can view assigned tasks.",
    });
  }

  const employeeID = req.session.user.id;

  // 2. Retrieve assigned tasks, attachments, status, and latest submission
  const query = `
    SELECT
      t.id,
      t.task_id,
      t.title,
      t.description,
      t.deadline,
      t.priority,
      t.team_id,
      ta.status AS status,
      CONCAT(manager.first_name, ' ', manager.last_name) AS assignedBy,

      sv.id AS submission_version_id,
      sv.file_name AS submission_file_name,
      sv.status AS submission_status,
      sv.submitted_at,

      COALESCE(
        (
          SELECT JSON_ARRAYAGG(
            JSON_OBJECT(
              'id', a.id,
              'file_name', a.file_name
            )
          )
          FROM task_attachments a
          WHERE a.task_record_id = t.id
        ),
        JSON_ARRAY()
      ) AS attachments

    FROM tasks t

    JOIN task_assignments ta
      ON t.id = ta.task_record_id

    JOIN users manager
      ON t.assigned_by = manager.id

    LEFT JOIN task_submissions ts
      ON ta.id = ts.assignment_id

    LEFT JOIN submission_versions sv
      ON sv.id = (
        SELECT sv2.id
        FROM submission_versions sv2
        WHERE sv2.submission_id = ts.id
        ORDER BY sv2.id DESC
        LIMIT 1
      )

    WHERE ta.user_id = ?
    ORDER BY t.deadline ASC
  `;

  db.query(query, [employeeID], (error, results) => {
    if (error) {
      console.error("Employee task retrieval failed:", error.message);

      return res.status(500).json({
        message: "Unable to retrieve assigned tasks.",
      });
    }

    return res.status(200).json({
      message: "Assigned tasks retrieved successfully.",
      tasks: results,
    });
  });
};

// ============================================
// Return Submission for Revision (Manager)
// ============================================

const returnSubmission = (req, res) => {
  if (!req.session.user || req.session.user.role !== "manager") {
    return res.status(403).json({
      message: "Only managers can return submissions.",
    });
  }

  const managerID = req.session.user.id;
  const { taskId, versionId } = req.params;

  const checkSubmission = `
    SELECT sv.id, sv.status
    FROM submission_versions sv
    JOIN task_submissions ts
      ON sv.submission_id = ts.id
    JOIN task_assignments ta
      ON ts.assignment_id = ta.id
    JOIN tasks t
      ON ta.task_record_id = t.id
    WHERE sv.id = ?
      AND t.task_id = ?
      AND t.assigned_by = ?
      AND sv.id = (
        SELECT MAX(sv2.id)
        FROM submission_versions sv2
        WHERE sv2.submission_id = sv.submission_id
      )
    LIMIT 1
  `;

  db.query(
    checkSubmission,
    [versionId, taskId, managerID],
    (error, results) => {
      if (error) {
        console.error("Submission verification failed:", error.message);

        return res.status(500).json({
          message: "Unable to verify submission.",
        });
      }

      if (results.length === 0) {
        return res.status(404).json({
          message: "Submission not found or you do not manage this task.",
        });
      }

      if (results[0].status !== "Submitted") {
        return res.status(409).json({
          message: "This submission cannot be returned.",
        });
      }

      const updateStatus = `
        UPDATE submission_versions
        SET status = 'Returned for revision'
        WHERE id = ?
          AND status = 'Submitted'
      `;

      db.query(updateStatus, [versionId], (error, result) => {
        if (error) {
          console.error("Submission update failed:", error.message);

          return res.status(500).json({
            message: "Unable to return submission.",
          });
        }

        if (result.affectedRows === 0) {
          return res.status(409).json({
            message: "Submission status has already changed.",
          });
        }

        return res.json({
          message: "Submission returned for revision.",
          submission: {
            id: Number(versionId),
            status: "Returned for revision",
          },
        });
      });
    },
  );
};

// ============================================
// Get Created Tasks (Manager)
// ============================================

const getMyCreatedTasks = (req, res) => {
  // 1. Verify manager session
  if (!req.session.user || req.session.user.role !== "manager") {
    return res.status(403).json({
      message: "Only managers can view their created tasks.",
    });
  }

  const managerID = req.session.user.id;

  // 2. Retrieve tasks, assigned employees, and attachments
  const query = `
    SELECT
      t.id,
      t.task_id,
      t.title,
      t.description,
      t.team_id,
      t.deadline,
      t.priority,

      COALESCE(
        (
          SELECT JSON_ARRAYAGG(
            JSON_OBJECT(
              'id', u.id,
              'first_name', u.first_name,
              'last_name', u.last_name,
              'status', ta.status
            )
          )
          FROM task_assignments ta
          INNER JOIN users u ON u.id = ta.user_id
          WHERE ta.task_record_id = t.id
        ),
        JSON_ARRAY()
      ) AS assigned_members,

      COALESCE(
        (
          SELECT JSON_ARRAYAGG(
            JSON_OBJECT(
              'id', a.id,
              'file_name', a.file_name
            )
          )
          FROM task_attachments a
          WHERE a.task_record_id = t.id
        ),
        JSON_ARRAY()
      ) AS attachments

    FROM tasks t
    WHERE t.assigned_by = ?
    ORDER BY t.deadline ASC
  `;

  db.query(query, [managerID], (error, results) => {
    if (error) {
      console.error("Manager task retrieval failed:", error.message);

      return res.status(500).json({
        message: "Unable to retrieve created tasks.",
      });
    }

    return res.status(200).json({
      message: "Created tasks retrieved successfully.",
      tasks: results,
    });
  });
};

// ============================================
// Get Submission Versions (Manager)
// ============================================

const getSubmissions = (req, res) => {
  if (!req.session.user || req.session.user.role !== "manager") {
    return res.status(403).json({
      message: "Only managers can view submissions.",
    });
  }

  const managerID = req.session.user.id;
  const taskID = req.params.taskId;

  const query = `
    SELECT
      sv.id AS version_id,
      sv.file_name,
      sv.status,
      sv.submitted_at,
      u.first_name,
      u.last_name
    FROM tasks t
    JOIN task_assignments ta
      ON t.id = ta.task_record_id
    JOIN users u
      ON ta.user_id = u.id
    JOIN task_submissions ts
      ON ta.id = ts.assignment_id
    JOIN submission_versions sv
      ON ts.id = sv.submission_id
    WHERE t.task_id = ?
      AND t.assigned_by = ?
    ORDER BY u.last_name ASC, sv.id DESC
  `;

  db.query(query, [taskID, managerID], (error, results) => {
    if (error) {
      console.error("Submission retrieval failed:", error.message);

      return res.status(500).json({
        message: "Unable to retrieve submissions.",
      });
    }

    return res.json({
      submissions: results.map((row) => ({
        version_id: row.version_id,
        file_name: row.file_name,
        status: row.status,
        submitted_at: row.submitted_at,
        employee_name: `${row.first_name} ${row.last_name}`,
      })),
    });
  });
};

// ============================================
// Preview Submission (Manager)
// ============================================

const previewSubmission = (req, res) => {
  if (!req.session.user || req.session.user.role !== "manager") {
    return res.status(403).json({
      message: "Only managers can preview submissions.",
    });
  }

  const managerID = req.session.user.id;
  const { taskId, versionId } = req.params;

  const query = `
    SELECT sv.file_path, sv.file_name
    FROM submission_versions sv
    JOIN task_submissions ts
      ON sv.submission_id = ts.id
    JOIN task_assignments ta
      ON ts.assignment_id = ta.id
    JOIN tasks t
      ON ta.task_record_id = t.id
    WHERE sv.id = ?
      AND t.task_id = ?
      AND t.assigned_by = ?
    LIMIT 1
  `;

  db.query(query, [versionId, taskId, managerID], (error, results) => {
    if (error) {
      console.error("Preview verification failed:", error.message);

      return res.status(500).json({
        message: "Unable to retrieve submission.",
      });
    }

    if (results.length === 0) {
      return res.status(404).json({
        message: "Submission not found.",
      });
    }

    const file = results[0];
    const extension = path.extname(file.file_name).toLowerCase();

    const allowedTypes = {
      ".pdf": "application/pdf",
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
    };

    const contentType = allowedTypes[extension];

    if (!contentType) {
      return res.status(415).json({
        message: "This file type cannot be previewed in the browser.",
      });
    }

    const uploadDirectory = path.resolve(__dirname, "../uploads/submissions");

    const filePath = path.resolve(file.file_path);
    const relativePath = path.relative(uploadDirectory, filePath);

    if (
      relativePath === ".." ||
      relativePath.startsWith(`..${path.sep}`) ||
      path.isAbsolute(relativePath)
    ) {
      return res.status(403).json({
        message: "Invalid file location.",
      });
    }

    res.setHeader("Content-Type", contentType);
    res.setHeader("Content-Disposition", "inline");
    res.setHeader("X-Content-Type-Options", "nosniff");

    return res.sendFile(filePath, (error) => {
      if (error && !res.headersSent) {
        console.error("Preview failed:", error.message);

        return res.status(404).json({
          message: "The submitted file could not be found.",
        });
      }
    });
  });
};

// ============================================
// Download Task Attachment
// Manager and Assigned Employees
// ============================================

const downloadTaskAttachment = (req, res) => {
  if (
    !req.session.user ||
    !["manager", "employee"].includes(req.session.user.role)
  ) {
    return res.status(403).json({
      message: "You are not authorized to download this attachment.",
    });
  }

  const userID = req.session.user.id;
  const userRole = req.session.user.role;
  const { taskId, attachmentId } = req.params;

  let accessCondition = "";
  const queryValues = [attachmentId, taskId];

  if (userRole === "manager") {
    accessCondition = "AND t.assigned_by = ?";
    queryValues.push(userID);
  } else {
    accessCondition = `
      AND EXISTS (
        SELECT 1
        FROM task_assignments ta
        WHERE ta.task_record_id = t.id
          AND ta.user_id = ?
      )
    `;

    queryValues.push(userID);
  }

  const query = `
    SELECT
      a.file_name,
      a.file_path
    FROM task_attachments a
    INNER JOIN tasks t
      ON t.id = a.task_record_id
    WHERE a.id = ?
      AND t.task_id = ?
      ${accessCondition}
    LIMIT 1
  `;

  db.query(query, queryValues, (error, results) => {
    if (error) {
      console.error("Attachment lookup failed:", error.message);

      return res.status(500).json({
        message: "Unable to retrieve task attachment.",
      });
    }

    if (results.length === 0) {
      return res.status(404).json({
        message: "Attachment not found or access denied.",
      });
    }

    const file = results[0];

    const uploadDirectory = path.resolve(
      __dirname,
      "../uploads/task-attachments",
    );

    const filePath = path.resolve(file.file_path);
    const relativePath = path.relative(uploadDirectory, filePath);

    // Ensure the file is inside the task attachments folder
    if (
      relativePath === ".." ||
      relativePath.startsWith(`..${path.sep}`) ||
      path.isAbsolute(relativePath)
    ) {
      return res.status(403).json({
        message: "Invalid file location.",
      });
    }

    const originalFileName = path.basename(file.file_name.replace(/\\/g, "/"));

    return res.download(filePath, originalFileName, (error) => {
      if (error && !res.headersSent) {
        console.error("Attachment download failed:", error.message);

        return res.status(404).json({
          message: "The task attachment could not be downloaded.",
        });
      }
    });
  });
};

// ============================================
// Check Whether User Can Access a Task
// ============================================

const findAccessibleTask = (req, callback) => {
  const { taskId } = req.params;
  const { id, role } = req.session.user;

  let sql;
  let values;

  if (role === "manager") {
    sql = `
      SELECT id
      FROM tasks
      WHERE task_id = ? AND assigned_by = ?
    `;

    values = [taskId, id];
  } else if (role === "employee") {
    sql = `
      SELECT t.id
      FROM tasks t
      INNER JOIN task_assignments ta
        ON ta.task_record_id = t.id
      WHERE t.task_id = ? AND ta.user_id = ?
    `;

    values = [taskId, id];
  } else {
    return callback(null, null);
  }

  db.query(sql, values, (error, results) => {
    if (error) return callback(error);

    callback(null, results[0] || null);
  });
};

// ============================================
// Get Shared Task Comments
// ============================================

const getTaskComments = (req, res) => {
  if (
    !req.session.user ||
    !["manager", "employee"].includes(req.session.user.role)
  ) {
    return res.status(403).json({
      message: "You are not authorized to view comments.",
    });
  }

  findAccessibleTask(req, (error, task) => {
    if (error) {
      return res.status(500).json({
        message: "Database error.",
      });
    }

    if (!task) {
      return res.status(404).json({
        message: "Task not found or access denied.",
      });
    }

    const sql = `
      SELECT
        c.id,
        c.comment,
        c.created_at,
        u.first_name,
        u.last_name,
        u.role
      FROM task_comments c
      INNER JOIN users u ON u.id = c.user_id
      WHERE c.task_record_id = ?
      ORDER BY c.created_at ASC, c.id ASC
    `;

    db.query(sql, [task.id], (error, results) => {
      if (error) {
        return res.status(500).json({
          message: "Failed to retrieve comments.",
        });
      }

      return res.json(results);
    });
  });
};

// ============================================
// Create Shared Task Comment
// ============================================

const createTaskComment = (req, res) => {
  if (
    !req.session.user ||
    !["manager", "employee"].includes(req.session.user.role)
  ) {
    return res.status(403).json({
      message: "You are not authorized to send comments.",
    });
  }

  const comment = req.body.comment?.trim();

  if (!comment) {
    return res.status(400).json({
      message: "Comment cannot be empty.",
    });
  }

  if (comment.length > 2000) {
    return res.status(400).json({
      message: "Comment cannot exceed 2000 characters.",
    });
  }

  findAccessibleTask(req, (error, task) => {
    if (error) {
      return res.status(500).json({
        message: "Database error.",
      });
    }

    if (!task) {
      return res.status(404).json({
        message: "Task not found or access denied.",
      });
    }

    const userID = req.session.user.id;

    const insertSQL = `
      INSERT INTO task_comments (task_record_id, user_id, comment)
      VALUES (?, ?, ?)
    `;

    db.query(insertSQL, [task.id, userID, comment], (error, result) => {
      if (error) {
        return res.status(500).json({
          message: "Failed to save comment.",
        });
      }

      const selectSQL = `
        SELECT
          c.id,
          c.comment,
          c.created_at,
          u.first_name,
          u.last_name,
          u.role
        FROM task_comments c
        INNER JOIN users u ON u.id = c.user_id
        WHERE c.id = ?
      `;

      db.query(selectSQL, [result.insertId], (error, results) => {
        if (error) {
          return res.status(500).json({
            message: "Comment was saved, but could not be retrieved.",
          });
        }

        return res.status(201).json(results[0]);
      });
    });
  });
};

// ============================================
// Create Progress Update (Employee)
// ============================================

const createTaskProgress = (req, res) => {
  if (!req.session.user || req.session.user.role !== "employee") {
    return res.status(403).json({
      message: "Only employees can submit progress updates.",
    });
  }

  const employeeID = req.session.user.id;
  const taskID = req.params.taskId;
  const progressUpdate = req.body.progress_update?.trim();

  if (!progressUpdate) {
    return res.status(400).json({
      message: "Progress update cannot be empty.",
    });
  }

  if (progressUpdate.length > 2000) {
    return res.status(400).json({
      message: "Progress update cannot exceed 2000 characters.",
    });
  }

  const checkAssignment = `
    SELECT ta.id AS assignment_id
    FROM tasks t
    INNER JOIN task_assignments ta
      ON ta.task_record_id = t.id
    WHERE t.task_id = ?
      AND ta.user_id = ?
    LIMIT 1
  `;

  db.query(checkAssignment, [taskID, employeeID], (error, results) => {
    if (error) {
      console.error("Progress assignment check failed:", error.message);

      return res.status(500).json({
        message: "Unable to verify task assignment.",
      });
    }

    if (results.length === 0) {
      return res.status(403).json({
        message: "You are not assigned to this task.",
      });
    }

    const assignmentID = results[0].assignment_id;

    const insertSQL = `
      INSERT INTO task_progress (
        assignment_id,
        user_id,
        progress_update
      )
      VALUES (?, ?, ?)
    `;

    db.query(
      insertSQL,
      [assignmentID, employeeID, progressUpdate],
      (error, result) => {
        if (error) {
          console.error("Progress saving failed:", error.message);

          return res.status(500).json({
            message: "Unable to save progress update.",
          });
        }

        return res.status(201).json({
          message: "Progress update saved successfully.",
          id: result.insertId,
        });
      },
    );
  });
};

// ============================================
// Get Progress Updates (Manager)
// ============================================

const getTaskProgress = (req, res) => {
  if (!req.session.user || req.session.user.role !== "manager") {
    return res.status(403).json({
      message: "Only managers can view these progress updates.",
    });
  }

  findAccessibleTask(req, (error, task) => {
    if (error) {
      console.error("Progress task verification failed:", error.message);

      return res.status(500).json({
        message: "Database error.",
      });
    }

    if (!task) {
      return res.status(404).json({
        message: "Task not found or access denied.",
      });
    }

    const sql = `
      SELECT
        tp.id,
        tp.progress_update,
        tp.created_at,
        u.first_name,
        u.last_name
      FROM task_progress tp
      INNER JOIN task_assignments ta
        ON ta.id = tp.assignment_id
      INNER JOIN users u
        ON u.id = tp.user_id
      WHERE ta.task_record_id = ?
        AND ta.user_id = tp.user_id
      ORDER BY tp.created_at ASC, tp.id ASC
    `;

    db.query(sql, [task.id], (error, results) => {
      if (error) {
        console.error("Progress retrieval failed:", error.message);

        return res.status(500).json({
          message: "Unable to retrieve progress updates.",
        });
      }

      return res.json(results);
    });
  });
};

// ============================================
// Download Submission (Manager)
// ============================================

const downloadSubmission = (req, res) => {
  if (!req.session.user || req.session.user.role !== "manager") {
    return res.status(403).json({
      message: "Only managers can download submissions.",
    });
  }

  const managerID = req.session.user.id;
  const { taskId, versionId } = req.params;

  const query = `
    SELECT sv.file_path, sv.file_name
    FROM submission_versions sv
    JOIN task_submissions ts
      ON sv.submission_id = ts.id
    JOIN task_assignments ta
      ON ts.assignment_id = ta.id
    JOIN tasks t
      ON ta.task_record_id = t.id
    WHERE sv.id = ?
      AND t.task_id = ?
      AND t.assigned_by = ?
    LIMIT 1
  `;

  db.query(query, [versionId, taskId, managerID], (error, results) => {
    if (error) {
      console.error("Download verification failed:", error.message);

      return res.status(500).json({
        message: "Unable to retrieve submission.",
      });
    }

    if (results.length === 0) {
      return res.status(404).json({
        message: "Submission not found.",
      });
    }

    const file = results[0];
    const extension = path.extname(file.file_name).toLowerCase();

    const allowedExtensions = [
      ".doc",
      ".docx",
      ".xls",
      ".xlsx",
      ".ppt",
      ".pptx",
    ];

    if (!allowedExtensions.includes(extension)) {
      return res.status(415).json({
        message: "This file type cannot be downloaded through this endpoint.",
      });
    }

    const uploadDirectory = path.resolve(__dirname, "../uploads/submissions");

    const filePath = path.resolve(file.file_path);
    const relativePath = path.relative(uploadDirectory, filePath);

    if (
      relativePath === ".." ||
      relativePath.startsWith(`..${path.sep}`) ||
      path.isAbsolute(relativePath)
    ) {
      return res.status(403).json({
        message: "Invalid file location.",
      });
    }

    const originalFileName = path.basename(file.file_name.replace(/\\/g, "/"));

    return res.download(filePath, originalFileName, (error) => {
      if (error && !res.headersSent) {
        console.error("File download failed:", error.message);

        return res.status(404).json({
          message: "The submitted file could not be downloaded.",
        });
      }
    });
  });
};

// ============================================
// Update Employee Task Status
// ============================================

const updateTaskStatus = (req, res) => {
  if (!req.session.user || req.session.user.role !== "employee") {
    return res.status(403).json({
      message: "Only employees can update their task status.",
    });
  }

  const employeeID = req.session.user.id;
  const taskID = req.params.taskId;
  const { status } = req.body;

  const allowedStatuses = ["Pending", "In Progress", "Completed"];

  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({
      message: "Invalid task status.",
    });
  }

  const findAssignmentQuery = `
    SELECT ta.id
    FROM task_assignments ta
    JOIN tasks t ON t.id = ta.task_record_id
    WHERE t.task_id = ? AND ta.user_id = ?
  `;

  db.query(findAssignmentQuery, [taskID, employeeID], (error, results) => {
    if (error) {
      console.error("Task assignment lookup failed:", error.message);

      return res.status(500).json({
        message: "Unable to find task assignment.",
      });
    }

    if (results.length === 0) {
      return res.status(404).json({
        message: "Task assignment not found.",
      });
    }

    const updateQuery = `
      UPDATE task_assignments
      SET status = ?
      WHERE id = ?
    `;

    db.query(updateQuery, [status, results[0].id], (updateError) => {
      if (updateError) {
        console.error("Task status update failed:", updateError.message);

        return res.status(500).json({
          message: "Unable to update task status.",
        });
      }

      return res.status(200).json({
        message: "Task status updated successfully.",
        status,
      });
    });
  });
};

// ============================================
// Get Manager Dashboard Statistics
// ============================================

const getTaskStatistics = (req, res) => {
  if (!req.session.user || req.session.user.role !== "manager") {
    return res.status(403).json({
      message: "Only managers can view task statistics.",
    });
  }

  const managerID = req.session.user.id;

  const query = `
    SELECT
      COUNT(*) AS total_tasks,

      SUM(
        CASE
          WHEN stats.total_assigned > 0
            AND stats.completed_count = stats.total_assigned
          THEN 1 ELSE 0
        END
      ) AS completed_tasks,

      SUM(
        CASE
          WHEN stats.pending_count > 0
          THEN 1 ELSE 0
        END
      ) AS pending_tasks,

      SUM(
        CASE
          WHEN t.deadline < CURDATE()
            AND (
              COALESCE(stats.total_assigned, 0) = 0
              OR stats.completed_count < stats.total_assigned
            )
          THEN 1 ELSE 0
        END
      ) AS overdue_tasks

    FROM tasks t

    LEFT JOIN (
      SELECT
        task_record_id,
        COUNT(*) AS total_assigned,
        SUM(status = 'Completed') AS completed_count,
        SUM(status = 'Pending') AS pending_count
      FROM task_assignments
      GROUP BY task_record_id
    ) stats ON stats.task_record_id = t.id

    WHERE t.assigned_by = ?
  `;

  db.query(query, [managerID], (error, results) => {
    if (error) {
      console.error("Dashboard statistics failed:", error.message);

      return res.status(500).json({
        message: "Unable to retrieve dashboard statistics.",
      });
    }

    const stats = results[0];

    return res.status(200).json({
      message: "Dashboard statistics retrieved successfully.",
      statistics: {
        totalTasks: Number(stats.total_tasks) || 0,
        completedTasks: Number(stats.completed_tasks) || 0,
        pendingTasks: Number(stats.pending_tasks) || 0,
        overdueTasks: Number(stats.overdue_tasks) || 0,
      },
    });
  });
};

// ============================================
// Export Controllers
// ============================================

module.exports = {
  createTask,
  getMyTasks,
  getMyCreatedTasks,
  submitWork,
  returnSubmission,
  getSubmissions,
  previewSubmission,
  downloadSubmission,
  downloadTaskAttachment,
  getTaskComments,
  createTaskComment,
  createTaskProgress,
  getTaskProgress,
  updateTaskStatus,
  getTaskStatistics,
};
