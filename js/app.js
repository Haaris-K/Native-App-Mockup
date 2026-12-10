// =========================================================
// app.js - Main prototype logic for Humber Career Connect+
// =========================================================

const JOBS_PER_PAGE = 5;
const VERIFICATION_DELAY_MS = 30000;

let seedData = null;
let appState = null;
let activePieceId = null;
let activeEmployerJobId = null;
let activeApplicantId = null;
let toastTimer = null;
const verificationTimers = new Map();

// Build initial default state for a brand new user
function createDefaultState(seed) {
  return {
    isLoggedIn: false,
    portalType: "student", // "student" | "employer"
    userId: "",
    onboardingDone: false,
    blackboardConnected: false,
    currentView: "view-login",
    currentPage: 1,
    programFilter: "all",
    userSkills: [...seed.studentData.studentProfile.skills],
    jobs: [...seed.jobs],
    appliedJobIds: [],
    studentInterviews: {},
    portfolio: [],
    notifications: []
  };
}

// Initialize app on page load
document.addEventListener("DOMContentLoaded", async () => {
  seedData = await loadPrototypeSeedData();
  const saved = loadSavedState();
  appState = saved || createDefaultState(seedData);

  // Ensure newer state fields exist if upgrading from an older session
  if (!appState.studentInterviews) appState.studentInterviews = {};
  if (!appState.notifications) appState.notifications = [];

  setupEventListeners();
  resumePendingVerificationTimers();
  restoreSessionView();
  updateNotificationBadge();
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

  let initialView = appState.currentView || "view-jobs";
  if (initialView === "view-portfolio-detail" && !activePieceId) initialView = "view-portfolio";
  if (initialView === "view-employer-applicants" && !activeEmployerJobId) initialView = "view-employer";
  if (initialView === "view-applicant-detail" && !activeApplicantId) initialView = "view-employer";
  showScreen(initialView);
}

// Switch visible screen and update frosted header, back chevron & tabs
function showScreen(screenId) {
  appState.currentView = screenId;
  saveState(appState);

  document.querySelectorAll(".screen").forEach((el) => {
    el.classList.add("hidden");
  });

  const target = document.getElementById(screenId);
  if (target) {
    target.classList.remove("hidden");
  }

  const appContent = document.getElementById("app-content");
  if (appContent) appContent.scrollTop = 0;

  const topBar = document.getElementById("app-top-bar");
  const tabBar = document.getElementById("app-tab-bar");
  const portalBadge = document.getElementById("portal-badge");
  const pageTitle = document.getElementById("page-title");
  const backBtn = document.getElementById("btn-top-back");
  const backLabel = document.getElementById("top-back-label");
  const topLogo = document.getElementById("top-bar-logo");

  topBar.classList.remove("is-scrolled", "force-title");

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

  // Configure iOS Back Chevron on detail/sub-screens
  const backConfig = {
    "view-portfolio-detail": { label: "Portfolio", target: "view-portfolio" },
    "view-employer-applicants": { label: "Employer", target: "view-employer" },
    "view-applicant-detail": { label: "Applicants", target: "view-employer-applicants" }
  };

  if (appState.portalType === "employer" && screenId === "view-post-job") {
    backConfig["view-post-job"] = { label: "Employer", target: "view-employer" };
  }

  const activeBack = backConfig[screenId];
  if (activeBack) {
    backBtn.classList.remove("hidden");
    backBtn.dataset.backTarget = activeBack.target;
    backLabel.textContent = activeBack.label;
    topLogo.classList.add("hidden");
    topBar.classList.add("force-title");
  } else {
    backBtn.classList.add("hidden");
    topLogo.classList.remove("hidden");
  }

  // Update active tab highlight
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    const isMatch =
      btn.dataset.target === screenId ||
      (screenId === "view-portfolio-detail" && btn.dataset.target === "view-portfolio");
    btn.classList.toggle("active", isMatch);
  });

  // Set compact top bar title (shown when scrolled or on sub-screens)
  const titles = {
    "view-jobs": "Job Offers",
    "view-post-job": "Post a Job",
    "view-portfolio": "Portfolio",
    "view-portfolio-detail": "Case Study",
    "view-settings": "Settings",
    "view-employer": "Employer Portal",
    "view-employer-applicants": "Applicants",
    "view-applicant-detail": "Applicant Profile"
  };
  pageTitle.textContent = titles[screenId] || "Career Connect+";

  if (screenId === "view-jobs") renderJobsPage();
  if (screenId === "view-portfolio") renderPortfolioPage();
  if (screenId === "view-settings") renderSettingsPage();
  if (screenId === "view-employer") renderEmployerPage();
  if (screenId === "view-employer-applicants") renderApplicantsPage(activeEmployerJobId);
  if (screenId === "view-applicant-detail") renderApplicantDetailPage(activeEmployerJobId, activeApplicantId);

  updateNotificationBadge();
}

// =========================================================
// Event Listeners
// =========================================================
function setupEventListeners() {
  // Large collapsing title scroll behavior
  const appContent = document.getElementById("app-content");
  const topBar = document.getElementById("app-top-bar");
  appContent.addEventListener("scroll", () => {
    topBar.classList.toggle("is-scrolled", appContent.scrollTop > 22);
  });

  // Top bar back chevron
  document.getElementById("btn-top-back").addEventListener("click", (e) => {
    const target = e.currentTarget.dataset.backTarget;
    if (target) showScreen(target);
  });

  // Notifications sheet
  document.getElementById("btn-notifications").addEventListener("click", openNotificationsSheet);
  document.getElementById("btn-close-notifications").addEventListener("click", () => {
    document.getElementById("modal-notifications").classList.add("hidden");
  });
  document.getElementById("ios-toast").addEventListener("click", () => {
    document.getElementById("ios-toast").classList.add("hidden");
    if (appState.isLoggedIn) openNotificationsSheet();
  });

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
  document.querySelectorAll('input[name="group-project"]').forEach((radio) => {
    radio.addEventListener("change", (e) => {
      const wrap = document.getElementById("group-details-wrap");
      wrap.classList.toggle("hidden", e.target.value !== "yes");
    });
  });

  document.getElementById("detail-file-input").addEventListener("change", handleRealFileAttach);
  document.getElementById("btn-mock-sketch").addEventListener("click", () => addMockAttachment("concept_sketch_v1.png"));
  document.getElementById("btn-mock-wireframe").addEventListener("click", () => addMockAttachment("wireframe_flow.pdf"));
  document.getElementById("portfolio-detail-form").addEventListener("submit", handleSavePortfolioDetail);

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
  document.getElementById("btn-employer-logout").addEventListener("click", handleLogout);

  // Interview scheduling sheet
  document.getElementById("btn-close-interview-sheet").addEventListener("click", closeInterviewSheet);
  document.getElementById("btn-cancel-interview").addEventListener("click", closeInterviewSheet);
  document.getElementById("interview-form").addEventListener("submit", handleSendInterviewInvitation);

  // Job detail modal close
  document.getElementById("btn-close-job-modal").addEventListener("click", () => {
    document.getElementById("modal-job-detail").classList.add("hidden");
  });
}

// =========================================================
// iOS In-App Notifications & Toast Banners
// =========================================================
function showIosToast(title, message) {
  const toast = document.getElementById("ios-toast");
  document.getElementById("ios-toast-title").textContent = title;
  document.getElementById("ios-toast-message").textContent = message;
  toast.classList.remove("hidden");

  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add("hidden");
  }, 4500);
}

function addAppNotification(recipientPortal, title, message, meta = null) {
  appState.notifications.unshift({
    id: "notif-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
    recipientPortal, // "student" | "employer"
    title,
    message,
    meta,
    createdAt: new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
    read: false
  });
  saveState(appState);
  updateNotificationBadge();
}

function getRelevantNotifications() {
  return appState.notifications.filter((n) => n.recipientPortal === appState.portalType);
}

function updateNotificationBadge() {
  const badge = document.getElementById("notif-badge");
  if (!badge || !appState) return;
  const unreadCount = getRelevantNotifications().filter((n) => !n.read).length;
  if (unreadCount > 0) {
    badge.textContent = unreadCount > 9 ? "9+" : String(unreadCount);
    badge.classList.remove("hidden");
  } else {
    badge.classList.add("hidden");
  }
}

function openNotificationsSheet() {
  const modal = document.getElementById("modal-notifications");
  const listEl = document.getElementById("notifications-list");
  const relevant = getRelevantNotifications();

  listEl.innerHTML = "";
  if (relevant.length === 0) {
    listEl.innerHTML = `<p class="muted-text">No notifications yet. Job verification updates and interview invitations will appear here.</p>`;
  } else {
    relevant.forEach((n) => {
      n.read = true;
      const card = document.createElement("div");
      card.className = "card stack-sm";
      card.innerHTML = `
        <div class="row-between">
          <strong>${escapeHtml(n.title)}</strong>
          <span class="small-muted">${escapeHtml(n.createdAt)}</span>
        </div>
        <p class="muted-text">${escapeHtml(n.message)}</p>
        ${n.meta && n.meta.date ? `<span class="badge badge-interview">Scheduled: ${escapeHtml(n.meta.date)} at ${escapeHtml(n.meta.time)}</span>` : ""}
      `;
      listEl.appendChild(card);
    });
    saveState(appState);
    updateNotificationBadge();
  }

  modal.classList.remove("hidden");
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

  // Surface any unread interview invitations upon login
  const unreadInterview = getRelevantNotifications().find((n) => !n.read);
  if (unreadInterview) {
    showIosToast(unreadInterview.title, unreadInterview.message);
  }
}

function handleLogout() {
  appState.isLoggedIn = false;
  saveState(appState);
  document.getElementById("login-password").value = "";
  showScreen("view-login");
}

function handleResetPrototype() {
  verificationTimers.forEach((timerId) => clearTimeout(timerId));
  verificationTimers.clear();
  clearSavedState();
  appState = createDefaultState(seedData);
  document.getElementById("login-id").value = "";
  document.getElementById("login-password").value = "";
  switchLoginPortal("student");
  showScreen("view-login");
}

// =========================================================
// Blackboard Connection Helper (Portfolio only, no grades)
// =========================================================
function connectBlackboard() {
  appState.blackboardConnected = true;

  const existingIds = new Set(appState.portfolio.map((p) => p.id));
  seedData.studentData.blackboardAssignments.forEach((assignment) => {
    if (!existingIds.has(assignment.id)) {
      appState.portfolio.push(JSON.parse(JSON.stringify(assignment)));
    }
  });

  saveState(appState);
}

// =========================================================
// Job Ownership & Verification Helpers
// =========================================================
function isOwnJob(job) {
  if (!job.ownerId) return false;
  return job.ownerId === appState.userId && job.ownerPortal === appState.portalType;
}

function scheduleVerificationTimer(job) {
  if (job.status !== "Pending Verification") return;
  if (verificationTimers.has(job.id)) return;

  const remainingMs = Math.max(0, (job.verifyAt || Date.now() + VERIFICATION_DELAY_MS) - Date.now());
  const timerId = setTimeout(() => {
    verificationTimers.delete(job.id);
    const targetJob = appState.jobs.find((j) => j.id === job.id);
    if (!targetJob) return;

    targetJob.status = "Verified/Live";
    delete targetJob.verifyAt;
    saveState(appState);

    const msg = `"${targetJob.title}" has been verified and is now live in public job listings.`;
    addAppNotification(targetJob.ownerPortal || "student", "Posting Verified & Live", msg);
    if (appState.isLoggedIn) {
      showIosToast("Posting Verified & Live", msg);
    }

    if (appState.currentView === "view-jobs") renderJobsPage();
    if (appState.currentView === "view-employer") renderEmployerPage();
    if (appState.currentView === "view-employer-applicants" && activeEmployerJobId === targetJob.id) {
      renderApplicantsPage(targetJob.id);
    }
  }, remainingMs);

  verificationTimers.set(job.id, timerId);
}

function resumePendingVerificationTimers() {
  appState.jobs.forEach((job) => {
    if (job.status === "Pending Verification") {
      scheduleVerificationTimer(job);
    }
  });
}

// =========================================================
// Jobs Page (Public Verified Listings, Filter + Auto-Apply)
// =========================================================
function getPublicJobs() {
  return appState.jobs.filter((job) => job.status !== "Pending Verification");
}

function getFilteredJobs() {
  const publicJobs = getPublicJobs();
  if (appState.programFilter === "all") {
    return publicJobs;
  }
  return publicJobs.filter((job) => job.program === appState.programFilter);
}

function jobMatchesUserSkills(job) {
  const userSkillsLower = appState.userSkills.map((s) => s.toLowerCase());
  return job.skills.some((skill) => userSkillsLower.includes(skill.toLowerCase()));
}

function getStudentApplicationStatus(job) {
  if (appState.studentInterviews && appState.studentInterviews[job.id]) {
    return "Interview Scheduled";
  }
  if (appState.appliedJobIds.includes(job.id)) {
    return "Applied";
  }
  return null;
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
    countLabel.textContent = `Showing ${startIndex + 1}–${endNum} of ${total}`;
  }

  document.getElementById("page-indicator").textContent = `Page ${appState.currentPage} of ${totalPages}`;
  document.getElementById("btn-prev-page").disabled = appState.currentPage <= 1;
  document.getElementById("btn-next-page").disabled = appState.currentPage >= totalPages;

  const listEl = document.getElementById("jobs-list");
  listEl.innerHTML = "";

  if (pageJobs.length === 0) {
    listEl.innerHTML = `<div class="card"><p class="muted-text">No verified job offers match this program filter yet.</p></div>`;
    return;
  }

  pageJobs.forEach((job) => {
    const appStatus = getStudentApplicationStatus(job);
    const ownPost = isOwnJob(job);
    const isSkillMatch = jobMatchesUserSkills(job);

    let badgeHtml = "";
    if (ownPost) {
      badgeHtml = '<span class="badge badge-gold">Your Posting</span>';
    } else if (appStatus === "Interview Scheduled") {
      badgeHtml = '<span class="badge badge-interview">Interview Scheduled</span>';
    } else if (appStatus === "Applied") {
      badgeHtml = '<span class="badge badge-applied">Applied</span>';
    } else if (isSkillMatch) {
      badgeHtml = '<span class="badge">Skill Match</span>';
    }

    const card = document.createElement("div");
    card.className = "card stack-sm job-card";
    card.innerHTML = `
      <div class="row-between">
        <div>
          <h3>${escapeHtml(job.title)}</h3>
          <p class="small-muted">${escapeHtml(job.company)} &bull; ${escapeHtml(job.type)}</p>
        </div>
        ${badgeHtml}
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

function recordStudentApplicationOnJob(job) {
  if (!Array.isArray(job.applicants)) job.applicants = [];
  const studentAppId = "student-" + (appState.userId || "alex");
  const alreadyListed = job.applicants.some((a) => a.id === studentAppId);
  if (alreadyListed) return;

  const profile = seedData.studentData.studentProfile;
  const firstPortfolio = appState.portfolio[0] || seedData.studentData.blackboardAssignments[0];
  job.applicants.unshift({
    id: studentAppId,
    isCurrentStudent: true,
    name: `${profile.name} (${appState.userId || "Student"})`,
    initials: "AJ",
    school: profile.school,
    program: profile.program,
    graduationYear: profile.graduationYear,
    email: `${(appState.userId || "alex").toLowerCase()}@humber.example.ca`,
    skills: [...appState.userSkills],
    summary: profile.summary,
    experience: [...(profile.experience || [])],
    portfolioHighlight: firstPortfolio ? firstPortfolio.title : "Portfolio Profile",
    status: "Applied",
    interview: null
  });
}

function handleAutoApply() {
  const feedback = document.getElementById("auto-apply-feedback");
  let newlyApplied = 0;
  let alreadyApplied = 0;

  getPublicJobs().forEach((job) => {
    if (isOwnJob(job)) return; // Enforce no self-applying
    if (jobMatchesUserSkills(job)) {
      if (!appState.appliedJobIds.includes(job.id)) {
        appState.appliedJobIds.push(job.id);
        recordStudentApplicationOnJob(job);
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
    feedback.textContent = "No eligible jobs currently match your selected skills.";
  } else if (newlyApplied === 0) {
    feedback.textContent = `You have already applied to all ${alreadyApplied} eligible skill-matching job(s).`;
  } else {
    feedback.textContent = `Auto-applied to ${newlyApplied} job(s) matching your skills!`;
  }
}

function openJobModal(job) {
  const modal = document.getElementById("modal-job-detail");
  const titleEl = document.getElementById("job-modal-title");
  const bodyEl = document.getElementById("job-modal-body");

  const ownPost = isOwnJob(job);
  const appStatus = getStudentApplicationStatus(job);
  const interviewInfo = appState.studentInterviews ? appState.studentInterviews[job.id] : null;

  let actionAreaHtml = "";
  if (ownPost) {
    actionAreaHtml = `
      <div class="status-banner">You posted this job. Self-applying is disabled.</div>
    `;
  } else if (appStatus === "Interview Scheduled" && interviewInfo) {
    actionAreaHtml = `
      <div class="status-banner">
        <strong>Interview Scheduled:</strong> ${escapeHtml(interviewInfo.date)} at ${escapeHtml(interviewInfo.time)}
        ${interviewInfo.message ? `<br/>Message: ${escapeHtml(interviewInfo.message)}` : ""}
      </div>
      <button type="button" id="btn-modal-apply" class="btn btn-gold btn-full" disabled>Interview Scheduled</button>
    `;
  } else if (appStatus === "Applied") {
    actionAreaHtml = `
      <button type="button" id="btn-modal-apply" class="btn btn-primary btn-full" disabled>Already Applied</button>
    `;
  } else {
    actionAreaHtml = `
      <button type="button" id="btn-modal-apply" class="btn btn-primary btn-full">Apply Now</button>
    `;
  }

  titleEl.textContent = job.title;
  bodyEl.innerHTML = `
    <p class="muted-text"><strong>${escapeHtml(job.company)}</strong> &bull; ${escapeHtml(job.postedBy)} Listing</p>
    <p class="small-muted">Program: ${escapeHtml(job.program)}</p>
    <p class="small-muted">Type: ${escapeHtml(job.type)} &bull; Pay: ${escapeHtml(job.pay)}</p>
    <p class="small-muted">Location: ${escapeHtml(job.location)} &bull; Deadline: ${escapeHtml(job.deadline)}</p>

    <div class="stack-sm">
      <strong>Role Description</strong>
      <p class="muted-text">${escapeHtml(job.description)}</p>
    </div>

    <div class="stack-sm">
      <strong>Qualifications &amp; Expectations</strong>
      <p class="muted-text">${escapeHtml(job.expectations)}</p>
    </div>

    <div class="stack-sm">
      <strong>Required Skills</strong>
      <div class="tag-row">
        ${job.skills.map((s) => `<span class="tag">${escapeHtml(s)}</span>`).join("")}
      </div>
    </div>

    <p class="small-muted">Contact: ${escapeHtml(job.contactEmail || "careers@humber.example.ca")}</p>
    ${actionAreaHtml}
  `;

  modal.classList.remove("hidden");

  const applyBtn = document.getElementById("btn-modal-apply");
  if (applyBtn && !ownPost && !appStatus) {
    applyBtn.addEventListener("click", () => {
      appState.appliedJobIds.push(job.id);
      recordStudentApplicationOnJob(job);
      saveState(appState);
      applyBtn.textContent = "Applied!";
      applyBtn.disabled = true;
      showIosToast("Application Sent", `You applied to "${job.title}" at ${job.company}.`);
      renderJobsPage();
    });
  }
}

// =========================================================
// Post a Job Offer (Student & Employer + 30s Verification)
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
    postedBy: appState.portalType === "employer" ? "Employer" : "Student",
    ownerPortal: appState.portalType,
    ownerId: appState.userId,
    status: "Pending Verification",
    verifyAt: Date.now() + VERIFICATION_DELAY_MS,
    applicants: []
  };

  appState.jobs.unshift(newJob);
  appState.programFilter = "all";
  appState.currentPage = 1;
  saveState(appState);

  e.target.reset();

  const verifyMsg = `"${newJob.title}" is pending verification and will appear publicly in 30 seconds.`;
  addAppNotification(appState.portalType, "Posting Being Verified", verifyMsg);
  showIosToast("Posting Being Verified", verifyMsg);

  scheduleVerificationTimer(newJob);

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
    subtitleEl.textContent = "0 projects";
    listEl.innerHTML = `
      <div class="card stack-md">
        <h3>Start Your Portfolio</h3>
        <p class="muted-text">
          Showcase your design work, code projects, and process reflections to stand out to Humber employers.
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

  subtitleEl.textContent = `${appState.portfolio.length} project(s) — tap to edit`;

  appState.portfolio.forEach((piece) => {
    const card = document.createElement("div");
    card.className = "card stack-sm portfolio-card";
    const groupLabel = piece.isGroupProject ? "Group Project" : "Solo Project";
    const attachCount = (piece.processAttachments || []).length;

    card.innerHTML = `
      <div class="row-between">
        <h3>${escapeHtml(piece.title)}</h3>
        <span class="badge ${piece.fromBlackboard ? "badge-gold" : ""}">${piece.fromBlackboard ? "Blackboard" : "Custom"}</span>
      </div>
      <p class="small-muted">${escapeHtml(piece.course)} &bull; ${groupLabel} &bull; ${attachCount} attachment(s)</p>
      <p class="muted-text">${escapeHtml(piece.description)}</p>
      <div class="tag-row">
        ${(piece.skills || []).map((s) => `<span class="tag">${escapeHtml(s)}</span>`).join("")}
      </div>
      ${piece.teacherFeedback ? `<div class="status-banner">Includes Instructor Feedback</div>` : ""}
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

  const feedbackBox = document.getElementById("detail-feedback-box");
  if (piece.teacherFeedback) {
    feedbackBox.classList.remove("hidden");
    document.getElementById("detail-teacher-feedback").textContent = piece.teacherFeedback;
  } else {
    feedbackBox.classList.add("hidden");
  }

  const yesRadio = document.querySelector('input[name="group-project"][value="yes"]');
  const noRadio = document.querySelector('input[name="group-project"][value="no"]');
  yesRadio.checked = Boolean(piece.isGroupProject);
  noRadio.checked = !piece.isGroupProject;
  document.getElementById("group-details-wrap").classList.toggle("hidden", !piece.isGroupProject);
  document.getElementById("detail-group-info").value = piece.groupDetails || "";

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
    label: "Process Attachment"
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
  msg.textContent = "Portfolio project details saved!";
  msg.classList.remove("hidden");
}

// =========================================================
// Settings Page (iOS Toggles, Blackboard Sync)
// =========================================================
function renderSettingsPage() {
  const profile = seedData.studentData.studentProfile;
  document.getElementById("settings-student-info").textContent =
    `${profile.name} (${appState.userId || "N01234567"}) • ${profile.program} • ${profile.graduationYear}`;

  const bbStatus = document.getElementById("settings-bb-status");
  const btnConnect = document.getElementById("btn-settings-connect-bb");
  const btnDisconnect = document.getElementById("btn-settings-disconnect-bb");

  if (appState.blackboardConnected) {
    bbStatus.textContent = "Status: Connected. Your Blackboard assignments are synced to your portfolio.";
    btnConnect.classList.add("hidden");
    btnDisconnect.classList.remove("hidden");
  } else {
    bbStatus.textContent = "Status: Not connected. Connect to import Blackboard assignments into your portfolio.";
    btnConnect.classList.remove("hidden");
    btnDisconnect.classList.add("hidden");
  }

  // Render iOS toggle switches for skills
  const skillsList = document.getElementById("settings-skills-list");
  skillsList.innerHTML = "";

  profile.availableSkills.forEach((skill) => {
    const isChecked = appState.userSkills.includes(skill);
    const row = document.createElement("div");
    row.className = "grouped-row";
    row.innerHTML = `
      <span>${escapeHtml(skill)}</span>
      <label class="ios-toggle">
        <input type="checkbox" ${isChecked ? "checked" : ""} value="${escapeHtml(skill)}" />
        <span class="ios-toggle-slider"></span>
      </label>
    `;
    row.querySelector("input").addEventListener("change", (e) => {
      if (e.target.checked) {
        if (!appState.userSkills.includes(skill)) appState.userSkills.push(skill);
      } else {
        appState.userSkills = appState.userSkills.filter((s) => s !== skill);
      }
      saveState(appState);
    });
    skillsList.appendChild(row);
  });
}

// =========================================================
// Employer Portal, Applicant Management & Interview Scheduling
// =========================================================
function getEmployerManagedJobs() {
  return appState.jobs.filter(
    (job) => job.ownerPortal === "employer" || job.postedBy === "Employer"
  );
}

function renderEmployerPage() {
  document.getElementById("employer-welcome").textContent =
    `Signed in as ${appState.userId || "Employer"}. Post new roles or review applicants.`;

  const employerJobs = getEmployerManagedJobs();
  document.getElementById("employer-job-count").textContent = employerJobs.length;
  const listEl = document.getElementById("employer-jobs-list");
  listEl.innerHTML = "";

  employerJobs.forEach((job) => {
    const applicantCount = (job.applicants || []).length;
    const isPending = job.status === "Pending Verification";
    const statusBadgeClass = isPending ? "badge-pending" : "badge-live";
    const statusLabel = isPending ? "Pending Verification" : "Verified/Live";

    const item = document.createElement("div");
    item.className = "card stack-sm interactive-card";
    item.innerHTML = `
      <div class="row-between">
        <strong>${escapeHtml(job.title)}</strong>
        <span class="badge ${statusBadgeClass}">${statusLabel}</span>
      </div>
      <p class="small-muted">${escapeHtml(job.company)} &bull; ${escapeHtml(job.type)}</p>
      <div class="row-between">
        <span class="small-muted">${escapeHtml(job.program)}</span>
        <span class="badge">${applicantCount} Applicant${applicantCount === 1 ? "" : "s"}</span>
      </div>
    `;
    item.addEventListener("click", () => {
      activeEmployerJobId = job.id;
      showScreen("view-employer-applicants");
    });
    listEl.appendChild(item);
  });
}

function renderApplicantsPage(jobId) {
  const job = appState.jobs.find((j) => j.id === jobId);
  if (!job) {
    showScreen("view-employer");
    return;
  }

  document.getElementById("applicants-job-title").textContent = "Applicants";
  const isPending = job.status === "Pending Verification";

  document.getElementById("applicants-job-meta").innerHTML = `
    <div class="row-between">
      <h3>${escapeHtml(job.title)}</h3>
      <span class="badge ${isPending ? "badge-pending" : "badge-live"}">${isPending ? "Pending Verification" : "Verified/Live"}</span>
    </div>
    <p class="small-muted">${escapeHtml(job.company)} &bull; ${escapeHtml(job.program)}</p>
  `;

  const listEl = document.getElementById("applicants-list");
  listEl.innerHTML = "";

  const applicants = job.applicants || [];
  if (applicants.length === 0) {
    listEl.innerHTML = `
      <div class="card">
        <p class="muted-text">No applicants yet for this posting. When students apply, their profiles will appear here.</p>
      </div>
    `;
    return;
  }

  applicants.forEach((applicant) => {
    const isScheduled = applicant.status === "Interview Scheduled";
    const card = document.createElement("div");
    card.className = "card stack-sm interactive-card";
    card.innerHTML = `
      <div class="row-between">
        <div class="row-gap" style="align-items: center;">
          <div class="avatar-circle">${escapeHtml(applicant.initials || "ST")}</div>
          <div>
            <h3>${escapeHtml(applicant.name)}</h3>
            <p class="small-muted">${escapeHtml(applicant.program)}</p>
          </div>
        </div>
        <span class="badge ${isScheduled ? "badge-interview" : ""}">${escapeHtml(applicant.status)}</span>
      </div>
      <div class="tag-row">
        ${(applicant.skills || []).slice(0, 4).map((s) => `<span class="tag">${escapeHtml(s)}</span>`).join("")}
      </div>
    `;

    card.addEventListener("click", () => {
      activeApplicantId = applicant.id;
      showScreen("view-applicant-detail");
    });
    listEl.appendChild(card);
  });
}

function renderApplicantDetailPage(jobId, applicantId) {
  const job = appState.jobs.find((j) => j.id === jobId);
  const applicant = job && (job.applicants || []).find((a) => a.id === applicantId);
  if (!job || !applicant) {
    showScreen("view-employer");
    return;
  }

  const isScheduled = applicant.status === "Interview Scheduled";
  const container = document.getElementById("applicant-profile-card");

  const experienceHtml = (applicant.experience || []).length
    ? applicant.experience
        .map(
          (exp) => `
      <div class="experience-item stack-sm">
        <div class="row-between">
          <strong>${escapeHtml(exp.role)}</strong>
          <span class="small-muted">${escapeHtml(exp.duration)}</span>
        </div>
        <p class="small-muted">${escapeHtml(exp.company)}</p>
        <p class="muted-text">${escapeHtml(exp.details)}</p>
      </div>
    `
        )
        .join("")
    : `<p class="muted-text">No prior work experience listed.</p>`;

  const interviewCardHtml =
    isScheduled && applicant.interview
      ? `
      <div class="card status-banner">
        <strong>Interview Scheduled</strong>
        <p class="small-muted" style="color: var(--navy); margin-top: 4px;">
          ${escapeHtml(applicant.interview.date)} at ${escapeHtml(applicant.interview.time)}
          ${applicant.interview.message ? `<br/>Note: ${escapeHtml(applicant.interview.message)}` : ""}
        </p>
      </div>
    `
      : "";

  container.innerHTML = `
    <div class="card stack-md">
      <div class="row-between">
        <div class="row-gap" style="align-items: center;">
          <div class="avatar-circle large">${escapeHtml(applicant.initials || "ST")}</div>
          <div>
            <h2>${escapeHtml(applicant.name)}</h2>
            <p class="small-muted">${escapeHtml(applicant.school || "Humber Polytechnic")}</p>
            <p class="small-muted">${escapeHtml(applicant.program)} &bull; ${escapeHtml(applicant.graduationYear || "2027")}</p>
          </div>
        </div>
      </div>

      <div class="row-between">
        <span class="small-muted">${escapeHtml(applicant.email || "")}</span>
        <span class="badge ${isScheduled ? "badge-interview" : ""}">${escapeHtml(applicant.status)}</span>
      </div>
    </div>

    ${interviewCardHtml}

    <div class="card stack-sm">
      <h3>Resume Summary</h3>
      <p class="muted-text">${escapeHtml(applicant.summary || "")}</p>
    </div>

    <div class="card stack-sm">
      <h3>Skills</h3>
      <div class="tag-row">
        ${(applicant.skills || []).map((s) => `<span class="tag">${escapeHtml(s)}</span>`).join("")}
      </div>
    </div>

    <div class="card stack-md">
      <h3>Experience</h3>
      ${experienceHtml}
    </div>

    <div class="card stack-sm">
      <h3>Featured Portfolio Work</h3>
      <p class="muted-text">${escapeHtml(applicant.portfolioHighlight || "Student Portfolio")}</p>
    </div>

    <button type="button" id="btn-open-interview-sheet" class="btn btn-gold btn-full">
      ${isScheduled ? "Reschedule Interview Invitation" : "Send Interview Invitation"}
    </button>
  `;

  document.getElementById("btn-open-interview-sheet").addEventListener("click", () => {
    openInterviewSheet(job, applicant);
  });
}

function openInterviewSheet(job, applicant) {
  document.getElementById("interview-sheet-subtitle").textContent =
    `Invite ${applicant.name} to interview for ${job.title}.`;

  const dateInput = document.getElementById("interview-date");
  const timeInput = document.getElementById("interview-time");
  const msgInput = document.getElementById("interview-message");

  if (applicant.interview) {
    dateInput.value = applicant.interview.date || "";
    timeInput.value = applicant.interview.time || "";
    msgInput.value = applicant.interview.message || "";
  } else {
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split("T")[0];
    dateInput.value = tomorrow;
    timeInput.value = "14:00";
    msgInput.value = "";
  }

  document.getElementById("modal-interview-sheet").classList.remove("hidden");
}

function closeInterviewSheet() {
  document.getElementById("modal-interview-sheet").classList.add("hidden");
}

function handleSendInterviewInvitation(e) {
  e.preventDefault();

  const job = appState.jobs.find((j) => j.id === activeEmployerJobId);
  const applicant = job && (job.applicants || []).find((a) => a.id === activeApplicantId);
  if (!job || !applicant) return;

  const date = document.getElementById("interview-date").value;
  const time = document.getElementById("interview-time").value;
  const message = document.getElementById("interview-message").value.trim();

  applicant.status = "Interview Scheduled";
  applicant.interview = { date, time, message };

  // Sync status & notification to the student side
  if (applicant.isCurrentStudent || appState.appliedJobIds.includes(job.id)) {
    appState.studentInterviews[job.id] = {
      date,
      time,
      message,
      company: job.company,
      jobTitle: job.title
    };
  }

  const notifMsg = `${job.company} invited you to an interview for "${job.title}" on ${date} at ${time}.${message ? ` Note: ${message}` : ""}`;
  addAppNotification("student", "Interview Invitation", notifMsg, { date, time });

  saveState(appState);
  closeInterviewSheet();

  showIosToast("Interview Notification Sent", `${applicant.name}'s status is now Interview Scheduled.`);
  renderApplicantDetailPage(job.id, applicant.id);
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
