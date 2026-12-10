// =========================================================
// app.js - Main prototype logic for Humber Career Connect+
// =========================================================

const JOBS_PER_PAGE = 5;

let seedData = null;
let appState = null;
let activePieceId = null;

// Build initial default state for a brand new user
function createDefaultState(seed) {
  return {
    isLoggedIn: false,
    portalType: "student", // "student" | "employer"
    userId: "",
    onboardingDone: false,
    blackboardConnected: false,
    gradesDismissed: false,
    currentView: "view-login",
    currentPage: 1,
    programFilter: "all",
    userSkills: [...seed.studentData.studentProfile.skills],
    jobs: [...seed.jobs],
    appliedJobIds: [],
    portfolio: []
  };
}

// Initialize app on page load
document.addEventListener("DOMContentLoaded", async () => {
  seedData = await loadPrototypeSeedData();
  const saved = loadSavedState();
  appState = saved || createDefaultState(seedData);

  setupEventListeners();
  restoreSessionView();
});

// Decide which screen to show on startup
function restoreSessionView() {
  if (!appState.isLoggedIn) {
    showScreen("view-login");
    return;
  }

  if (appState.portalType === "employer") {
    showScreen("view-employer");
    return;
  }

  if (!appState.onboardingDone) {
    showScreen("view-onboarding");
    return;
  }

  const initialView = appState.currentView === "view-portfolio-detail" && !activePieceId
    ? "view-portfolio"
    : (appState.currentView || "view-jobs");
  showScreen(initialView);
}

// Switch visible screen and update header/tabs
function showScreen(screenId) {
  appState.currentView = screenId;
  saveState(appState);

  // Hide all screens
  document.querySelectorAll(".screen").forEach((el) => {
    el.classList.add("hidden");
  });

  // Show requested screen
  const target = document.getElementById(screenId);
  if (target) {
    target.classList.remove("hidden");
  }

  // Scroll content to top
  const appContent = document.getElementById("app-content");
  if (appContent) appContent.scrollTop = 0;

  const topBar = document.getElementById("app-top-bar");
  const tabBar = document.getElementById("app-tab-bar");
  const portalBadge = document.getElementById("portal-badge");
  const pageTitle = document.getElementById("page-title");

  // Login and Onboarding hide top bar & bottom tabs
  if (screenId === "view-login" || screenId === "view-onboarding") {
    topBar.classList.add("hidden");
    tabBar.classList.add("hidden");
    return;
  }

  topBar.classList.remove("hidden");

  if (appState.portalType === "employer") {
    portalBadge.textContent = "Employer";
    tabBar.classList.add("hidden");
  } else {
    portalBadge.textContent = "Student";
    tabBar.classList.remove("hidden");
  }

  const backEmployerBtn = document.getElementById("btn-back-employer");
  if (backEmployerBtn) {
    backEmployerBtn.classList.toggle("hidden", !(appState.portalType === "employer" && screenId === "view-post-job"));
  }

  // Hide Grades tab if user dismissed the Grades page
  const gradesTab = document.getElementById("tab-grades");
  if (appState.gradesDismissed) {
    gradesTab.classList.add("hidden");
  } else {
    gradesTab.classList.remove("hidden");
  }

  // Update active tab highlight
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    const isMatch = btn.dataset.target === screenId ||
      (screenId === "view-portfolio-detail" && btn.dataset.target === "view-portfolio");
    btn.classList.toggle("active", isMatch);
  });

  // Set page title & render screen data
  const titles = {
    "view-jobs": "Job Offers",
    "view-post-job": "Post a Job Offer",
    "view-portfolio": "Portfolio",
    "view-portfolio-detail": "Portfolio Piece",
    "view-grades": "Grades",
    "view-settings": "Settings",
    "view-employer": "Employer Portal"
  };
  pageTitle.textContent = titles[screenId] || "Humber Career Connect+";

  if (screenId === "view-jobs") renderJobsPage();
  if (screenId === "view-portfolio") renderPortfolioPage();
  if (screenId === "view-grades") renderGradesPage();
  if (screenId === "view-settings") renderSettingsPage();
  if (screenId === "view-employer") renderEmployerPage();
}

// =========================================================
// Event Listeners
// =========================================================
function setupEventListeners() {
  // Portal toggle on login screen
  document.getElementById("btn-portal-student").addEventListener("click", () => switchLoginPortal("student"));
  document.getElementById("btn-portal-employer").addEventListener("click", () => switchLoginPortal("employer"));

  // Login form submission
  document.getElementById("login-form").addEventListener("submit", handleLogin);

  // Blackboard onboarding choices
  document.getElementById("btn-connect-bb-now").addEventListener("click", () => {
    connectBlackboard();
    appState.onboardingDone = true;
    saveState(appState);
    showScreen("view-jobs");
  });

  document.getElementById("btn-skip-bb").addEventListener("click", () => {
    appState.blackboardConnected = false;
    appState.gradesDismissed = false;
    appState.onboardingDone = true;
    saveState(appState);
    showScreen("view-jobs");
  });

  // Bottom Tab Bar navigation
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      showScreen(btn.dataset.target);
    });
  });

  // Jobs filter, pagination, auto-apply, shortcut to post job
  document.getElementById("job-program-filter").addEventListener("change", (e) => {
    appState.programFilter = e.target.value;
    appState.currentPage = 1;
    saveState(appState);
    renderJobsPage();
  });

  document.getElementById("btn-prev-page").addEventListener("click", () => {
    if (appState.currentPage > 1) {
      appState.currentPage -= 1;
      saveState(appState);
      renderJobsPage();
    }
  });

  document.getElementById("btn-next-page").addEventListener("click", () => {
    const totalPages = Math.max(1, Math.ceil(getFilteredJobs().length / JOBS_PER_PAGE));
    if (appState.currentPage < totalPages) {
      appState.currentPage += 1;
      saveState(appState);
      renderJobsPage();
    }
  });

  document.getElementById("btn-auto-apply").addEventListener("click", handleAutoApply);
  document.getElementById("btn-go-post-job").addEventListener("click", () => showScreen("view-post-job"));

  // Post a Job form
  document.getElementById("post-job-form").addEventListener("submit", handlePostJob);

  // Portfolio add modal
  document.getElementById("btn-open-add-portfolio").addEventListener("click", () => {
    document.getElementById("modal-add-portfolio").classList.remove("hidden");
  });
  document.getElementById("btn-close-add-portfolio").addEventListener("click", () => {
    document.getElementById("modal-add-portfolio").classList.add("hidden");
  });
  document.getElementById("add-portfolio-form").addEventListener("submit", handleAddPortfolioWork);

  // Portfolio piece detail page
  document.getElementById("btn-back-portfolio").addEventListener("click", () => showScreen("view-portfolio"));

  document.querySelectorAll('input[name="group-project"]').forEach((radio) => {
    radio.addEventListener("change", (e) => {
      const wrap = document.getElementById("group-details-wrap");
      wrap.classList.toggle("hidden", e.target.value !== "yes");
    });
  });

  document.getElementById("detail-file-input").addEventListener("change", handleRealFileAttach);
  document.getElementById("btn-mock-sketch").addEventListener("click", () => addMockAttachment("sketch_draft_v1.png"));
  document.getElementById("btn-mock-wireframe").addEventListener("click", () => addMockAttachment("wireframe_flow.pdf"));
  document.getElementById("portfolio-detail-form").addEventListener("submit", handleSavePortfolioDetail);

  // Grades page actions (when empty)
  document.getElementById("btn-grades-connect").addEventListener("click", () => {
    connectBlackboard();
    renderGradesPage();
  });

  document.getElementById("btn-grades-dismiss").addEventListener("click", () => {
    appState.gradesDismissed = true;
    saveState(appState);
    showScreen("view-jobs");
  });

  // Settings actions
  document.getElementById("btn-settings-connect-bb").addEventListener("click", () => {
    connectBlackboard();
    showScreen("view-settings");
  });

  document.getElementById("btn-settings-disconnect-bb").addEventListener("click", () => {
    appState.blackboardConnected = false;
    appState.portfolio = appState.portfolio.filter((item) => !item.fromBlackboard);
    saveState(appState);
    showScreen("view-settings");
  });

  document.getElementById("btn-logout").addEventListener("click", handleLogout);
  document.getElementById("btn-reset-prototype").addEventListener("click", handleResetPrototype);

  // Employer Portal actions
  document.getElementById("btn-employer-post-job").addEventListener("click", () => showScreen("view-post-job"));
  document.getElementById("btn-back-employer").addEventListener("click", () => showScreen("view-employer"));
  document.getElementById("btn-employer-logout").addEventListener("click", handleLogout);

  // Job detail modal close
  document.getElementById("btn-close-job-modal").addEventListener("click", () => {
    document.getElementById("modal-job-detail").classList.add("hidden");
  });
}

// =========================================================
// Login & Portal Switching
// =========================================================
function switchLoginPortal(portal) {
  appState.portalType = portal;

  const studentBtn = document.getElementById("btn-portal-student");
  const employerBtn = document.getElementById("btn-portal-employer");
  const idLabel = document.getElementById("login-id-label");
  const idInput = document.getElementById("login-id");
  const submitBtn = document.getElementById("login-submit-btn");

  if (portal === "student") {
    studentBtn.classList.add("active");
    employerBtn.classList.remove("active");
    idLabel.textContent = "Student Number";
    idInput.placeholder = "e.g. N01234567";
    submitBtn.textContent = "Sign In to Student Portal";
  } else {
    employerBtn.classList.add("active");
    studentBtn.classList.remove("active");
    idLabel.textContent = "Employer ID / Email";
    idInput.placeholder = "e.g. hiring@company.com";
    submitBtn.textContent = "Sign In to Employer Portal";
  }
}

function handleLogin(e) {
  e.preventDefault();
  const idVal = document.getElementById("login-id").value.trim();
  const passVal = document.getElementById("login-password").value.trim();
  const errEl = document.getElementById("login-error");

  if (!idVal || !passVal) {
    errEl.textContent = "Please enter both your ID and password.";
    errEl.classList.remove("hidden");
    return;
  }

  errEl.classList.add("hidden");
  appState.isLoggedIn = true;
  appState.userId = idVal;
  saveState(appState);

  if (appState.portalType === "employer") {
    showScreen("view-employer");
  } else if (!appState.onboardingDone) {
    showScreen("view-onboarding");
  } else {
    showScreen("view-jobs");
  }
}

function handleLogout() {
  appState.isLoggedIn = false;
  saveState(appState);
  document.getElementById("login-password").value = "";
  showScreen("view-login");
}

function handleResetPrototype() {
  clearSavedState();
  appState = createDefaultState(seedData);
  document.getElementById("login-id").value = "";
  document.getElementById("login-password").value = "";
  switchLoginPortal("student");
  showScreen("view-login");
}

// =========================================================
// Blackboard Connection Helper
// =========================================================
function connectBlackboard() {
  appState.blackboardConnected = true;
  appState.gradesDismissed = false;

  // Add Blackboard assignments into portfolio without duplicating existing ones
  const existingIds = new Set(appState.portfolio.map((p) => p.id));
  seedData.studentData.blackboardAssignments.forEach((assignment) => {
    if (!existingIds.has(assignment.id)) {
      appState.portfolio.push(JSON.parse(JSON.stringify(assignment)));
    }
  });

  saveState(appState);
}

// =========================================================
// Jobs Page (5 per page, 15 offers, Filter + Auto-Apply)
// =========================================================
function getFilteredJobs() {
  if (appState.programFilter === "all") {
    return appState.jobs;
  }
  return appState.jobs.filter((job) => job.program === appState.programFilter);
}

function jobMatchesUserSkills(job) {
  const userSkillsLower = appState.userSkills.map((s) => s.toLowerCase());
  return job.skills.some((skill) => userSkillsLower.includes(skill.toLowerCase()));
}

function renderJobsPage() {
  const filterSelect = document.getElementById("job-program-filter");
  filterSelect.value = appState.programFilter;

  document.getElementById("user-skills-summary").textContent =
    "Your skills: " + (appState.userSkills.length ? appState.userSkills.join(", ") : "None selected");

  const filtered = getFilteredJobs();
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / JOBS_PER_PAGE));

  if (appState.currentPage > totalPages) {
    appState.currentPage = totalPages;
  }

  const startIndex = (appState.currentPage - 1) * JOBS_PER_PAGE;
  const pageJobs = filtered.slice(startIndex, startIndex + JOBS_PER_PAGE);

  const countLabel = document.getElementById("jobs-count-label");
  if (total === 0) {
    countLabel.textContent = "Showing 0 jobs";
  } else {
    const endNum = Math.min(startIndex + JOBS_PER_PAGE, total);
    countLabel.textContent = `Showing ${startIndex + 1}-${endNum} of ${total}`;
  }

  document.getElementById("page-indicator").textContent = `Page ${appState.currentPage} of ${totalPages}`;
  document.getElementById("btn-prev-page").disabled = appState.currentPage <= 1;
  document.getElementById("btn-next-page").disabled = appState.currentPage >= totalPages;

  const listEl = document.getElementById("jobs-list");
  listEl.innerHTML = "";

  if (pageJobs.length === 0) {
    listEl.innerHTML = `<div class="card"><p class="muted-text">No job offers match this program filter.</p></div>`;
    return;
  }

  pageJobs.forEach((job) => {
    const isApplied = appState.appliedJobIds.includes(job.id);
    const isSkillMatch = jobMatchesUserSkills(job);

    const card = document.createElement("div");
    card.className = "card stack-sm job-card";
    card.innerHTML = `
      <div class="row-between">
        <div>
          <h3>${escapeHtml(job.title)}</h3>
          <p class="small-muted">${escapeHtml(job.company)} &bull; ${escapeHtml(job.type)}</p>
        </div>
        ${isApplied ? '<span class="badge badge-applied">Applied</span>' : (isSkillMatch ? '<span class="badge">Skill Match</span>' : "")}
      </div>
      <p class="small-muted">Program: ${escapeHtml(job.program)}</p>
      <p class="small-muted">${escapeHtml(job.location)} &bull; ${escapeHtml(job.pay)}</p>
      <div class="tag-row">
        ${job.skills.map((s) => `<span class="tag">${escapeHtml(s)}</span>`).join("")}
      </div>
    `;

    card.addEventListener("click", () => openJobModal(job));
    listEl.appendChild(card);
  });
}

function handleAutoApply() {
  const feedback = document.getElementById("auto-apply-feedback");
  let newlyApplied = 0;
  let alreadyApplied = 0;

  appState.jobs.forEach((job) => {
    if (jobMatchesUserSkills(job)) {
      if (!appState.appliedJobIds.includes(job.id)) {
        appState.appliedJobIds.push(job.id);
        newlyApplied += 1;
      } else {
        alreadyApplied += 1;
      }
    }
  });

  saveState(appState);
  renderJobsPage();

  feedback.classList.remove("hidden");
  if (newlyApplied === 0 && alreadyApplied === 0) {
    feedback.textContent = "No jobs currently match your selected skills.";
  } else if (newlyApplied === 0) {
    feedback.textContent = `You have already applied to all ${alreadyApplied} skill-matching job(s).`;
  } else {
    feedback.textContent = `Auto-applied to ${newlyApplied} job(s) matching your skills!`;
  }
}

function openJobModal(job) {
  const modal = document.getElementById("modal-job-detail");
  const titleEl = document.getElementById("job-modal-title");
  const bodyEl = document.getElementById("job-modal-body");
  const isApplied = appState.appliedJobIds.includes(job.id);

  titleEl.textContent = job.title;
  bodyEl.innerHTML = `
    <p class="muted-text"><strong>${escapeHtml(job.company)}</strong> &bull; ${escapeHtml(job.postedBy)} Listing</p>
    <p class="small-muted">Program: ${escapeHtml(job.program)}</p>
    <p class="small-muted">Type: ${escapeHtml(job.type)} | Pay: ${escapeHtml(job.pay)}</p>
    <p class="small-muted">Location: ${escapeHtml(job.location)} | Deadline: ${escapeHtml(job.deadline)}</p>

    <div>
      <strong>Role Description</strong>
      <p class="muted-text">${escapeHtml(job.description)}</p>
    </div>

    <div>
      <strong>Qualifications &amp; Expectations</strong>
      <p class="muted-text">${escapeHtml(job.expectations)}</p>
    </div>

    <div>
      <strong>Required Skills</strong>
      <div class="tag-row" style="margin-top:4px;">
        ${job.skills.map((s) => `<span class="tag">${escapeHtml(s)}</span>`).join("")}
      </div>
    </div>

    <p class="small-muted">Contact: ${escapeHtml(job.contactEmail || "careers@humber.example.ca")}</p>

    <button type="button" id="btn-modal-apply" class="btn btn-primary btn-full" ${isApplied ? "disabled" : ""}>
      ${isApplied ? "Already Applied" : "Apply Now"}
    </button>
  `;

  modal.classList.remove("hidden");

  const applyBtn = document.getElementById("btn-modal-apply");
  if (!isApplied) {
    applyBtn.addEventListener("click", () => {
      appState.appliedJobIds.push(job.id);
      saveState(appState);
      applyBtn.textContent = "Applied!";
      applyBtn.disabled = true;
      renderJobsPage();
    });
  }
}

// =========================================================
// Post a Job Offer (Student / Employer)
// =========================================================
function handlePostJob(e) {
  e.preventDefault();

  const skillsRaw = document.getElementById("post-skills").value;
  const skillsList = skillsRaw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const newJob = {
    id: "job-" + Date.now(),
    title: document.getElementById("post-title").value.trim(),
    company: document.getElementById("post-company").value.trim(),
    program: document.getElementById("post-program").value,
    type: document.getElementById("post-type").value,
    pay: document.getElementById("post-pay").value.trim(),
    location: document.getElementById("post-location").value.trim(),
    deadline: document.getElementById("post-deadline").value,
    skills: skillsList.length ? skillsList : ["Communication"],
    description: document.getElementById("post-description").value.trim(),
    expectations: document.getElementById("post-expectations").value.trim(),
    contactEmail: document.getElementById("post-email").value.trim(),
    postedBy: appState.portalType === "employer" ? "Employer" : "Student"
  };

  // Add new job to the top of the list
  appState.jobs.unshift(newJob);
  appState.programFilter = "all";
  appState.currentPage = 1;
  saveState(appState);

  e.target.reset();

  if (appState.portalType === "employer") {
    showScreen("view-employer");
  } else {
    showScreen("view-jobs");
  }
}

// =========================================================
// Portfolio Page & Portfolio Piece Detail
// =========================================================
function renderPortfolioPage() {
  const listEl = document.getElementById("portfolio-list");
  const subtitleEl = document.getElementById("portfolio-subtitle");
  listEl.innerHTML = "";

  if (appState.portfolio.length === 0) {
    subtitleEl.textContent = "0 pieces";
    listEl.innerHTML = `
      <div class="card stack-md">
        <div class="placeholder-box">[Empty Portfolio]</div>
        <p class="muted-text">
          Your portfolio is currently empty. Add a project to showcase your skills, role, and design/development process.
        </p>
        <button type="button" id="btn-empty-add-work" class="btn btn-primary btn-full">
          + Add Portfolio Work
        </button>
      </div>
    `;
    document.getElementById("btn-empty-add-work").addEventListener("click", () => {
      document.getElementById("modal-add-portfolio").classList.remove("hidden");
    });
    return;
  }

  subtitleEl.textContent = `${appState.portfolio.length} piece(s) — tap any piece to edit process`;

  appState.portfolio.forEach((piece) => {
    const card = document.createElement("div");
    card.className = "card stack-sm portfolio-card";
    const groupLabel = piece.isGroupProject ? "Group Project" : "Solo Project";
    const attachCount = (piece.processAttachments || []).length;

    card.innerHTML = `
      <div class="placeholder-box">[Project Thumbnail Placeholder]</div>
      <div class="row-between">
        <h3>${escapeHtml(piece.title)}</h3>
        <span class="badge">${piece.fromBlackboard ? "Blackboard" : "Added Work"}</span>
      </div>
      <p class="small-muted">${escapeHtml(piece.course)} &bull; ${groupLabel} &bull; ${attachCount} attachment(s)</p>
      <p class="muted-text">${escapeHtml(piece.description)}</p>
      ${piece.teacherFeedback ? `<div class="status-banner">Includes Teacher Feedback</div>` : ""}
    `;

    card.addEventListener("click", () => openPortfolioDetail(piece.id));
    listEl.appendChild(card);
  });
}

function handleAddPortfolioWork(e) {
  e.preventDefault();
  const skillsRaw = document.getElementById("new-work-skills").value;
  const skills = skillsRaw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const newPiece = {
    id: "work-" + Date.now(),
    title: document.getElementById("new-work-title").value.trim(),
    course: document.getElementById("new-work-course").value.trim(),
    date: "Dec 2026",
    description: document.getElementById("new-work-desc").value.trim(),
    skills: skills.length ? skills : ["Portfolio"],
    fromBlackboard: false,
    teacherFeedback: "",
    isGroupProject: false,
    groupDetails: "",
    myContribution: "",
    processNotes: "",
    processAttachments: []
  };

  appState.portfolio.unshift(newPiece);
  saveState(appState);

  e.target.reset();
  document.getElementById("modal-add-portfolio").classList.add("hidden");
  renderPortfolioPage();
}

function openPortfolioDetail(pieceId) {
  activePieceId = pieceId;
  const piece = appState.portfolio.find((p) => p.id === pieceId);
  if (!piece) return;

  document.getElementById("detail-piece-title").textContent = piece.title;
  document.getElementById("detail-piece-badge").textContent = piece.fromBlackboard ? "Blackboard" : "Portfolio";
  document.getElementById("detail-piece-course").textContent = `${piece.course} (${piece.date || "2026"})`;
  document.getElementById("detail-piece-desc").textContent = piece.description;

  const skillsEl = document.getElementById("detail-piece-skills");
  skillsEl.innerHTML = (piece.skills || [])
    .map((s) => `<span class="tag">${escapeHtml(s)}</span>`)
    .join("");

  // Show teacher feedback if this piece came from Blackboard
  const feedbackBox = document.getElementById("detail-feedback-box");
  if (piece.teacherFeedback) {
    feedbackBox.classList.remove("hidden");
    document.getElementById("detail-teacher-feedback").textContent = piece.teacherFeedback;
  } else {
    feedbackBox.classList.add("hidden");
  }

  // Group project radio & details
  const yesRadio = document.querySelector('input[name="group-project"][value="yes"]');
  const noRadio = document.querySelector('input[name="group-project"][value="no"]');
  yesRadio.checked = Boolean(piece.isGroupProject);
  noRadio.checked = !piece.isGroupProject;
  document.getElementById("group-details-wrap").classList.toggle("hidden", !piece.isGroupProject);
  document.getElementById("detail-group-info").value = piece.groupDetails || "";

  // Contribution & process textareas
  document.getElementById("detail-contribution").value = piece.myContribution || "";
  document.getElementById("detail-process").value = piece.processNotes || "";
  document.getElementById("detail-save-msg").classList.add("hidden");

  renderPieceAttachments(piece);
  showScreen("view-portfolio-detail");
}

function renderPieceAttachments(piece) {
  const list = document.getElementById("detail-attachments-list");
  list.innerHTML = "";

  const attachments = piece.processAttachments || [];
  if (attachments.length === 0) {
    list.innerHTML = `<li class="small-muted">No process work attached yet.</li>`;
    return;
  }

  attachments.forEach((fileObj, idx) => {
    const li = document.createElement("li");
    li.className = "attachment-item";
    li.innerHTML = `
      <span>${escapeHtml(fileObj.name)} (${escapeHtml(fileObj.label || "Process File")})</span>
      <button type="button" class="link-btn" data-remove-idx="${idx}">Remove</button>
    `;
    li.querySelector("button").addEventListener("click", () => {
      piece.processAttachments.splice(idx, 1);
      saveState(appState);
      renderPieceAttachments(piece);
    });
    list.appendChild(li);
  });
}

function handleRealFileAttach(e) {
  const piece = appState.portfolio.find((p) => p.id === activePieceId);
  if (!piece) return;

  const files = Array.from(e.target.files || []);
  files.forEach((file) => {
    piece.processAttachments.push({
      name: file.name,
      label: Math.max(1, Math.round(file.size / 1024)) + " KB"
    });
  });

  e.target.value = "";
  saveState(appState);
  renderPieceAttachments(piece);
}

function addMockAttachment(fileName) {
  const piece = appState.portfolio.find((p) => p.id === activePieceId);
  if (!piece) return;

  piece.processAttachments.push({
    name: fileName,
    label: "Sample Process Work"
  });
  saveState(appState);
  renderPieceAttachments(piece);
}

function handleSavePortfolioDetail(e) {
  e.preventDefault();
  const piece = appState.portfolio.find((p) => p.id === activePieceId);
  if (!piece) return;

  const isGroup = document.querySelector('input[name="group-project"][value="yes"]').checked;
  piece.isGroupProject = isGroup;
  piece.groupDetails = isGroup ? document.getElementById("detail-group-info").value.trim() : "";
  piece.myContribution = document.getElementById("detail-contribution").value.trim();
  piece.processNotes = document.getElementById("detail-process").value.trim();

  saveState(appState);

  const msg = document.getElementById("detail-save-msg");
  msg.textContent = "Portfolio piece details saved!";
  msg.classList.remove("hidden");
}

// =========================================================
// Grades Page
// =========================================================
function renderGradesPage() {
  const connectedView = document.getElementById("grades-connected-view");
  const emptyView = document.getElementById("grades-empty-view");

  if (!appState.blackboardConnected) {
    connectedView.classList.add("hidden");
    emptyView.classList.remove("hidden");
    return;
  }

  emptyView.classList.add("hidden");
  connectedView.classList.remove("hidden");

  const grades = seedData.studentData.grades;
  const avg = Math.round(grades.reduce((sum, g) => sum + g.percentage, 0) / grades.length);
  document.getElementById("grades-avg").textContent = `${avg}%`;

  const listEl = document.getElementById("grades-list");
  listEl.innerHTML = "";

  grades.forEach((g) => {
    const card = document.createElement("div");
    card.className = "card grade-row";
    card.innerHTML = `
      <div>
        <strong>${escapeHtml(g.code)}</strong>
        <p class="muted-text">${escapeHtml(g.title)}</p>
        <p class="small-muted">${escapeHtml(g.term)}</p>
      </div>
      <div class="grade-score">
        <span class="grade-letter">${escapeHtml(g.letter)}</span>
        <span class="small-muted">${g.percentage}%</span>
      </div>
    `;
    listEl.appendChild(card);
  });
}

// =========================================================
// Settings Page
// =========================================================
function renderSettingsPage() {
  const profile = seedData.studentData.studentProfile;
  document.getElementById("settings-student-info").textContent =
    `Student ID: ${appState.userId || "N01234567"} | Program: ${profile.program}`;

  const bbStatus = document.getElementById("settings-bb-status");
  const btnConnect = document.getElementById("btn-settings-connect-bb");
  const btnDisconnect = document.getElementById("btn-settings-disconnect-bb");

  if (appState.blackboardConnected) {
    bbStatus.textContent = "Status: Connected. Your grades and Blackboard assignments are synced.";
    btnConnect.classList.add("hidden");
    btnDisconnect.classList.remove("hidden");
  } else {
    bbStatus.textContent = appState.gradesDismissed
      ? "Grades page was dismissed. You can add your grades & connect Blackboard here anytime."
      : "Status: Not connected. Connect to import grades and Blackboard assignments.";
    btnConnect.classList.remove("hidden");
    btnDisconnect.classList.add("hidden");
  }

  // Render skill toggles so user can test Auto-Apply
  const skillsGrid = document.getElementById("settings-skills-list");
  skillsGrid.innerHTML = "";

  profile.availableSkills.forEach((skill) => {
    const isChecked = appState.userSkills.includes(skill);
    const label = document.createElement("label");
    label.className = "skill-check-label";
    label.innerHTML = `
      <input type="checkbox" ${isChecked ? "checked" : ""} value="${escapeHtml(skill)}" />
      <span>${escapeHtml(skill)}</span>
    `;
    label.querySelector("input").addEventListener("change", (e) => {
      if (e.target.checked) {
        if (!appState.userSkills.includes(skill)) appState.userSkills.push(skill);
      } else {
        appState.userSkills = appState.userSkills.filter((s) => s !== skill);
      }
      saveState(appState);
    });
    skillsGrid.appendChild(label);
  });
}

// =========================================================
// Employer Portal Page
// =========================================================
function renderEmployerPage() {
  document.getElementById("employer-welcome").textContent =
    `Signed in as ${appState.userId || "Employer"}. Post new roles or review active listings.`;

  document.getElementById("employer-job-count").textContent = appState.jobs.length;
  const listEl = document.getElementById("employer-jobs-list");
  listEl.innerHTML = "";

  appState.jobs.slice(0, 6).forEach((job) => {
    const item = document.createElement("div");
    item.className = "card stack-sm";
    item.innerHTML = `
      <div class="row-between">
        <strong>${escapeHtml(job.title)}</strong>
        <span class="badge">${escapeHtml(job.type)}</span>
      </div>
      <p class="small-muted">${escapeHtml(job.company)} &bull; ${escapeHtml(job.program)}</p>
    `;
    listEl.appendChild(item);
  });
}

// Simple HTML escape helper to prevent broken markup from user inputs
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
