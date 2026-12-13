/**
 * Logic Frontend - Hệ thống Lưu trữ & Đánh giá Đề thi THPT Ea H'leo
 */

const STORAGE_KEYS = {
  API_URL: "eahleo_apps_script_url",
  USER: "eahleo_current_user",
  GEMINI_KEY: "eahleo_gemini_api_key",
  THEME: "eahleo_theme"
};

let state = {
  user: null,
  exams: [],
  navPath: { grade: null, examType: null, subject: null },
  lastAiReview: null // { examId, text }
};

// ============================================================================
// KHỞI TẠO ỨNG DỤNG
// ============================================================================

document.addEventListener("DOMContentLoaded", () => {
  initPortalHeader();
  initDropdowns();
  restoreSession();
  bindEvents();
  checkApiSetup();
  loadExams();
});

function initPortalHeader() {
  const dateEl = document.getElementById("currentDateText");
  if (dateEl) {
    const now = new Date();
    const days = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
    const d = String(now.getDate()).padStart(2, "0");
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const y = now.getFullYear();
    dateEl.textContent = `${days[now.getDay()]}, ${d}/${m}/${y}`;
  }

  const topInput = document.getElementById("topSearchInput");
  const topBtn = document.getElementById("btnTopSearch");
  const runTopSearch = () => {
    const q = topInput ? topInput.value : "";
    const filterInput = document.getElementById("filterSearch");
    if (filterInput) {
      filterInput.value = q;
      switchTab("archive");
      renderArchive();
    }
  };
  if (topInput) {
    topInput.addEventListener("input", runTopSearch);
  }
  if (topBtn) {
    topBtn.addEventListener("click", runTopSearch);
  }
}

function getApiUrl() {
  return localStorage.getItem(STORAGE_KEYS.API_URL) || window.APP_CONFIG.APPS_SCRIPT_URL || "";
}

function checkApiSetup() {
  const url = getApiUrl();
  const banner = document.getElementById("setupBanner");
  if (!url) {
    banner.classList.remove("hidden");
  } else {
    banner.classList.add("hidden");
  }
}

function initDropdowns() {
  const { GRADES, EXAM_TYPES, SUBJECTS, DEPARTMENTS } = window.APP_CONFIG;

  fillSelect("filterGrade", GRADES, "Tất cả khối");
  fillSelect("filterExamType", EXAM_TYPES, "Tất cả kỳ thi");
  fillSelect("filterSubject", SUBJECTS, "Tất cả môn");

  fillSelect("upGrade", GRADES);
  fillSelect("upExamType", EXAM_TYPES);
  fillSelect("upSubject", SUBJECTS);

  fillSelect("statsGradeFilter", GRADES, "Tất cả khối");
  fillSelect("statsTypeFilter", EXAM_TYPES, "Tất cả kỳ thi");

  fillSelect("uDepartment", DEPARTMENTS);
  fillSelect("uSubject", SUBJECTS);

  const savedGeminiKey = localStorage.getItem(STORAGE_KEYS.GEMINI_KEY);
  if (savedGeminiKey) {
    document.getElementById("geminiApiKey").value = savedGeminiKey;
  }
}

function fillSelect(id, items, defaultLabel = null) {
  const el = document.getElementById(id);
  if (!el) return;
  el.innerHTML = "";
  if (defaultLabel !== null) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = defaultLabel;
    el.appendChild(opt);
  }
  items.forEach(item => {
    const opt = document.createElement("option");
    opt.value = item;
    opt.textContent = item;
    el.appendChild(opt);
  });
}

function bindEvents() {
  // Modals
  document.getElementById("btnOpenLogin").addEventListener("click", () => openModal("loginModal"));
  document.getElementById("btnChangePass").addEventListener("click", () => openModal("changePassModal"));
  document.getElementById("btnApiConfig").addEventListener("click", openApiConfigModal);
  document.getElementById("btnLogout").addEventListener("click", logout);

  // Forms
  document.getElementById("loginForm").addEventListener("submit", handleLoginSubmit);
  document.getElementById("changePassForm").addEventListener("submit", handleChangePassSubmit);
  document.getElementById("apiConfigForm").addEventListener("submit", handleApiConfigSubmit);
  document.getElementById("uploadExamForm").addEventListener("submit", handleUploadExamSubmit);
  document.getElementById("upsertUserForm").addEventListener("submit", handleUpsertUserSubmit);

  // Bộ lọc kho đề
  ["filterGrade", "filterExamType", "filterSubject"].forEach(id => {
    document.getElementById(id).addEventListener("change", renderArchive);
  });
  document.getElementById("filterSearch").addEventListener("input", renderArchive);
  document.getElementById("btnRefreshExams").addEventListener("click", loadExams);

  // File upload preview
  document.getElementById("upFile").addEventListener("change", updateUploadPreview);
  ["upGrade", "upExamType", "upSubject"].forEach(id => {
    document.getElementById(id).addEventListener("change", updateUploadPreview);
  });

  // BGH Actions
  document.getElementById("btnLoadStats").addEventListener("click", loadStats);
  document.getElementById("statsGradeFilter").addEventListener("change", loadStats);
  document.getElementById("statsTypeFilter").addEventListener("change", loadStats);
  document.getElementById("btnRefreshUsers").addEventListener("click", loadUsers);
  document.getElementById("btnBulkImport").addEventListener("click", handleBulkImport);

  // AI Actions
  document.getElementById("btnSaveGeminiKey").addEventListener("click", () => {
    const key = document.getElementById("geminiApiKey").value.trim();
    localStorage.setItem(STORAGE_KEYS.GEMINI_KEY, key);
    showToast("Đã lưu Gemini API Key trên trình duyệt.", "success");
  });
  document.getElementById("btnRunAiReview").addEventListener("click", runAiEvaluation);
  document.getElementById("btnSaveAiReviewToSheet").addEventListener("click", saveAiReviewToSheet);
}

function openTool(tabName, requireAuth = false, requireBgh = false) {
  if (requireAuth && !state.user) {
    showToast("Vui lòng đăng nhập bằng số CCCD để sử dụng tính năng này.", "error");
    openModal("loginModal");
    return;
  }
  if (requireBgh && (!state.user || state.user.role !== "BGH")) {
    showToast("Tính năng này chỉ dành cho tài khoản Ban Giám Hiệu.", "error");
    return;
  }
  switchTab(tabName);
  const ws = document.getElementById("workspaceSection");
  if (ws) {
    ws.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function switchTab(tabName) {
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.toggle("active", b.dataset.tab === tabName));
  document.querySelectorAll(".tab-panel").forEach(p => p.classList.toggle("active", p.id === `tab-${tabName}`));

  if (tabName === "stats") loadStats();
  if (tabName === "users") loadUsers();
  if (tabName === "ai-review") populateAiExamSelect();
}

// ============================================================================
// GỌI API GOOGLE APPS SCRIPT
// ============================================================================

async function callApi(action, payload = {}) {
  const url = getApiUrl();
  if (!url) {
    throw new Error("Chưa cấu hình URL Google Apps Script. Vui lòng bấm ⚙️ Kết nối.");
  }

  const resp = await fetch(url, {
    method: "POST",
    redirect: "follow",
    headers: {
      "Content-Type": "text/plain;charset=utf-8"
    },
    body: JSON.stringify({ action, ...payload })
  });

  if (!resp.ok) {
    throw new Error(`Lỗi kết nối máy chủ (${resp.status})`);
  }

  const data = await resp.json();
  if (!data.ok) {
    throw new Error(data.error || "Có lỗi xảy ra từ máy chủ.");
  }
  return data;
}

// ============================================================================
// XÁC THỰC & PHIÊN ĐĂNG NHẬP
// ============================================================================

function restoreSession() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.USER);
    if (saved) {
      state.user = JSON.parse(saved);
    }
  } catch (e) {
    state.user = null;
  }
  updateAuthUI();
}

function updateAuthUI() {
  const user = state.user;
  const userMenu = document.getElementById("userMenu");
  const btnLogin = document.getElementById("btnOpenLogin");
  const badge = document.getElementById("userBadge");

  if (user) {
    userMenu.classList.remove("hidden");
    btnLogin.classList.add("hidden");
    badge.textContent = `${user.full_name} (${user.role})`;

    document.querySelectorAll(".auth-only").forEach(el => el.classList.remove("hidden"));
    document.querySelectorAll(".guest-only").forEach(el => el.classList.add("hidden"));
    document.querySelectorAll(".bgh-only").forEach(el => {
      el.classList.toggle("hidden", user.role !== "BGH");
    });

    if (user.subject && document.getElementById("upSubject")) {
      const opts = Array.from(document.getElementById("upSubject").options).map(o => o.value);
      if (opts.includes(user.subject)) {
        document.getElementById("upSubject").value = user.subject;
      }
    }
  } else {
    userMenu.classList.add("hidden");
    btnLogin.classList.remove("hidden");
    document.querySelectorAll(".auth-only, .bgh-only").forEach(el => el.classList.add("hidden"));
    document.querySelectorAll(".guest-only").forEach(el => el.classList.remove("hidden"));
    switchTab("archive");
  }
}

async function handleLoginSubmit(e) {
  e.preventDefault();
  const cccd = document.getElementById("loginCccd").value.trim();
  const password = document.getElementById("loginPass").value;
  const btn = e.target.querySelector("button[type='submit']");

  try {
    btn.disabled = true;
    btn.textContent = "Đang đăng nhập...";
    const res = await callApi("login", { cccd, password });
    state.user = res.user;
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(res.user));
    updateAuthUI();
    closeModal("loginModal");
    e.target.reset();
    showToast(`Chào mừng ${res.user.full_name}!`, "success");

    if (res.user.is_default_password) {
      showToast("Bạn đang dùng mật khẩu mặc định (20262027). Hãy đổi mật khẩu để bảo mật!", "error");
    }
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Đăng nhập";
  }
}

async function handleChangePassSubmit(e) {
  e.preventDefault();
  const oldPassword = document.getElementById("cpOld").value;
  const newPassword = document.getElementById("cpNew").value;
  const confirm = document.getElementById("cpConfirm").value;

  if (newPassword !== confirm) {
    showToast("Mật khẩu xác nhận không khớp.", "error");
    return;
  }

  try {
    await callApi("changePassword", {
      cccd: state.user.cccd,
      oldPassword,
      newPassword
    });
    closeModal("changePassModal");
    e.target.reset();
    showToast("Đổi mật khẩu thành công!", "success");
  } catch (err) {
    showToast(err.message, "error");
  }
}

function logout() {
  state.user = null;
  localStorage.removeItem(STORAGE_KEYS.USER);
  updateAuthUI();
  renderArchive();
  showToast("Đã đăng xuất.");
}

function openApiConfigModal() {
  document.getElementById("inputApiUrl").value = getApiUrl();
  openModal("apiConfigModal");
}

function handleApiConfigSubmit(e) {
  e.preventDefault();
  const url = document.getElementById("inputApiUrl").value.trim();
  localStorage.setItem(STORAGE_KEYS.API_URL, url);
  closeModal("apiConfigModal");
  checkApiSetup();
  showToast("Đã lưu URL kết nối!", "success");
  loadExams();
}

// ============================================================================
// KHO ĐỀ THI (SẮP XẾP KHỐI -> KỲ THI -> MÔN -> DANH SÁCH THEO GV)
// ============================================================================

async function loadExams() {
  const container = document.getElementById("archiveContent");
  if (!getApiUrl()) {
    container.innerHTML = `<div class="empty-state">Chưa kết nối Google Apps Script. Hãy bấm <strong>⚙️ Kết nối</strong> ở góc trên bên phải.</div>`;
    return;
  }

  container.innerHTML = `<div class="empty-state">⏳ Đang tải kho đề thi từ Google Sheets...</div>`;
  try {
    const res = await callApi("getExams");
    state.exams = res.exams || [];
    const heroCount = document.getElementById("heroExamCount");
    if (heroCount) heroCount.textContent = state.exams.length;
    renderArchive();
    populateAiExamSelect();
  } catch (err) {
    container.innerHTML = `<div class="empty-state">Lỗi tải dữ liệu: ${escapeHtml(err.message)}</div>`;
  }
}

function renderArchive() {
  const container = document.getElementById("archiveContent");
  const breadcrumb = document.getElementById("archiveBreadcrumb");

  const fGrade = document.getElementById("filterGrade").value;
  const fType = document.getElementById("filterExamType").value;
  const fSub = document.getElementById("filterSubject").value;
  const fSearch = document.getElementById("filterSearch").value.trim().toLowerCase();

  // Nếu người dùng đang lọc/tìm kiếm trực tiếp -> hiển thị danh sách kết quả ngay
  if (fGrade || fType || fSub || fSearch) {
    breadcrumb.innerHTML = `<span class="muted">Đang lọc danh sách đề thi (${fSearch ? `từ khóa "${escapeHtml(fSearch)}"` : "theo bộ lọc"})</span>`;
    const filtered = state.exams.filter(ex => {
      if (fGrade && ex.grade !== fGrade) return false;
      if (fType && ex.exam_type !== fType) return false;
      if (fSub && ex.subject !== fSub) return false;
      if (fSearch) {
        const hay = `${ex.teacher_name} ${ex.subject} ${ex.pdf_filename} ${ex.grade} ${ex.exam_type}`.toLowerCase();
        if (!hay.includes(fSearch)) return false;
      }
      return true;
    });
    renderExamList(filtered, container);
    return;
  }

  // Điều hướng dạng thư mục: Khối -> Kỳ thi -> Môn thi -> Danh sách GV
  const { grade, examType, subject } = state.navPath;
  renderBreadcrumb(breadcrumb);

  if (!grade) {
    const grades = window.APP_CONFIG.GRADES;
    container.innerHTML = grades.map(g => {
      const count = state.exams.filter(e => e.grade === g).length;
      return `
        <div class="folder-card" onclick="navTo('${g}', null, null)">
          <div class="folder-icon">📁</div>
          <div>
            <div class="folder-title">${escapeHtml(g)}</div>
            <div class="folder-meta">${count} đề thi PDF</div>
          </div>
        </div>
      `;
    }).join("");
    return;
  }

  if (!examType) {
    const types = window.APP_CONFIG.EXAM_TYPES;
    container.innerHTML = types.map(t => {
      const count = state.exams.filter(e => e.grade === grade && e.exam_type === t).length;
      return `
        <div class="folder-card" onclick="navTo('${grade}', '${t}', null)">
          <div class="folder-icon">🗂️</div>
          <div>
            <div class="folder-title">${escapeHtml(t)}</div>
            <div class="folder-meta">${count} đề thi</div>
          </div>
        </div>
      `;
    }).join("");
    return;
  }

  if (!subject) {
    const subjects = window.APP_CONFIG.SUBJECTS;
    container.innerHTML = subjects.map(s => {
      const count = state.exams.filter(e => e.grade === grade && e.exam_type === examType && e.subject === s).length;
      return `
        <div class="folder-card" onclick="navTo('${grade}', '${examType}', '${s}')">
          <div class="folder-icon">📘</div>
          <div>
            <div class="folder-title">${escapeHtml(s)}</div>
            <div class="folder-meta">${count} đề thi</div>
          </div>
        </div>
      `;
    }).join("");
    return;
  }

  const list = state.exams.filter(e => e.grade === grade && e.exam_type === examType && e.subject === subject);
  renderExamList(list, container);
}

function navTo(grade, examType, subject) {
  state.navPath = { grade, examType, subject };
  renderArchive();
}

function renderBreadcrumb(el) {
  const { grade, examType, subject } = state.navPath;
  let html = `<button class="crumb-btn ${!grade ? 'active' : ''}" onclick="navTo(null, null, null)">🏫 Tất cả Khối</button>`;
  if (grade) {
    html += `<span>›</span><button class="crumb-btn ${!examType ? 'active' : ''}" onclick="navTo('${grade}', null, null)">${escapeHtml(grade)}</button>`;
  }
  if (examType) {
    html += `<span>›</span><button class="crumb-btn ${!subject ? 'active' : ''}" onclick="navTo('${grade}', '${examType}', null)">${escapeHtml(examType)}</button>`;
  }
  if (subject) {
    html += `<span>›</span><button class="crumb-btn active" onclick="navTo('${grade}', '${examType}', '${subject}')">${escapeHtml(subject)}</button>`;
  }
  el.innerHTML = html;
}

function renderExamList(list, container) {
  if (!list.length) {
    container.innerHTML = `<div class="empty-state">Chưa có đề thi nào trong mục này.</div>`;
    return;
  }

  const currentCccd = state.user ? String(state.user.cccd).toUpperCase() : "";
  const isBgh = state.user && state.user.role === "BGH";

  container.innerHTML = `<div class="exam-list">` + list.map(ex => {
    const canDelete = isBgh || (currentCccd && String(ex.teacher_cccd).toUpperCase() === currentCccd);
    const dateStr = ex.created_at ? new Date(ex.created_at).toLocaleString("vi-VN") : "";
    const hasAnswerBadge = ex.has_answer === "Có đáp án"
      ? `<span class="badge badge-success">✅ Có đáp án</span>`
      : `<span class="badge badge-warn">Chưa xác nhận đáp án</span>`;

    const aiBtn = ex.ai_review
      ? `<button class="btn btn-outline btn-sm" onclick="viewSavedAiReview('${ex.id}')">🤖 Xem nhận xét AI</button>`
      : "";

    const delBtn = canDelete
      ? `<button class="btn btn-danger btn-sm" onclick="deleteExam('${ex.id}')">🗑️ Xóa</button>`
      : "";

    return `
      <div class="exam-card">
        <div class="exam-info">
          <h4>👩‍🏫 GV: ${escapeHtml(ex.teacher_name)} <span class="badge badge-info">${escapeHtml(ex.grade)} • ${escapeHtml(ex.exam_type)} • ${escapeHtml(ex.subject)}</span></h4>
          <div class="exam-meta">
            <span>📄 <strong>${escapeHtml(ex.pdf_filename)}</strong></span>
            ${hasAnswerBadge}
            <span>🕒 ${dateStr}</span>
          </div>
        </div>
        <div class="exam-actions">
          <a class="btn btn-outline btn-sm" href="${ex.view_url}" target="_blank" rel="noopener">👁️ Xem PDF</a>
          <a class="btn btn-primary btn-sm" href="${ex.download_url}" target="_blank" rel="noopener">⬇️ Tải PDF</a>
          ${aiBtn}
          ${delBtn}
        </div>
      </div>
    `;
  }).join("") + `</div>`;
}

async function deleteExam(examId) {
  if (!confirm("Bạn có chắc muốn xóa đề thi này khỏi kho và Google Drive?")) return;
  try {
    await callApi("deleteExam", { examId, actorCccd: state.user.cccd });
    showToast("Đã xóa đề thi.", "success");
    await loadExams();
  } catch (err) {
    showToast(err.message, "error");
  }
}

// ============================================================================
// NỘP ĐỀ THI (GIÁO VIÊN)
// ============================================================================

function updateUploadPreview() {
  const fileInput = document.getElementById("upFile");
  const preview = document.getElementById("uploadPreviewName");
  const dropText = document.getElementById("dropzoneText");
  const file = fileInput.files[0];

  if (!file) {
    preview.textContent = "";
    dropText.innerHTML = `📄 Kéo thả file vào đây hoặc <strong>bấm để chọn file</strong> (.doc, .docx, .pdf)`;
    return;
  }

  dropText.innerHTML = `✅ Đã chọn: <strong>${escapeHtml(file.name)}</strong> (${(file.size / 1024 / 1024).toFixed(2)} MB)`;
  const g = document.getElementById("upGrade").value;
  const t = document.getElementById("upExamType").value;
  const s = document.getElementById("upSubject").value;
  preview.textContent = `Sẽ lưu vào thư mục Drive: ${g} / ${t} / ${s} (tự động chuyển sang PDF)`;
}

async function handleUploadExamSubmit(e) {
  e.preventDefault();
  if (!state.user) {
    showToast("Vui lòng đăng nhập để nộp đề thi.", "error");
    return;
  }

  const file = document.getElementById("upFile").files[0];
  if (!file) {
    showToast("Vui lòng chọn file đề thi.", "error");
    return;
  }
  if (file.size > 15 * 1024 * 1024) {
    showToast("File vượt quá 15MB. Vui lòng nén nhỏ hơn.", "error");
    return;
  }

  const grade = document.getElementById("upGrade").value;
  const examType = document.getElementById("upExamType").value;
  const subject = document.getElementById("upSubject").value;
  const hasAnswer = document.getElementById("upHasAnswer").checked;

  const btn = document.getElementById("btnSubmitExam");
  try {
    btn.disabled = true;
    btn.textContent = "⏳ Đang tải lên & chuyển đổi PDF...";

    const base64Data = await readFileAsBase64(file);
    await callApi("uploadExam", {
      teacher_cccd: state.user.cccd,
      grade,
      exam_type: examType,
      subject,
      has_answer: hasAnswer,
      fileName: file.name,
      mimeType: file.type,
      base64Data
    });

    showToast("Nộp đề thi và chuyển đổi PDF thành công!", "success");
    e.target.reset();
    updateUploadPreview();
    await loadExams();
    navTo(grade, examType, subject);
    switchTab("archive");
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "🚀 Tải lên & Chuyển đổi PDF";
  }
}

// ============================================================================
// THỐNG KÊ BAN GIÁM HIỆU
// ============================================================================

async function loadStats() {
  if (!state.user || state.user.role !== "BGH") return;
  const grade = document.getElementById("statsGradeFilter").value;
  const examType = document.getElementById("statsTypeFilter").value;
  const tbody = document.getElementById("statsTableBody");
  tbody.innerHTML = `<tr><td colspan="8" class="text-center muted">⏳ Đang tổng hợp số liệu...</td></tr>`;

  try {
    const res = await callApi("getStats", {
      actorCccd: state.user.cccd,
      grade,
      exam_type: examType
    });

    document.getElementById("kpiTotalExams").textContent = res.total_exams;
    document.getElementById("kpiTotalTeachers").textContent = res.total_teachers;

    let okCount = 0;
    let missingCount = 0;

    tbody.innerHTML = res.by_subject.map(row => {
      const isOk = row.submitted >= row.expected;
      if (isOk) okCount++; else missingCount++;

      const statusBadge = isOk
        ? `<span class="badge badge-success">Đủ (${row.submitted}/${row.expected})</span>`
        : `<span class="badge badge-danger">Thiếu ${row.expected - row.submitted}</span>`;

      const submittedNames = row.teachers_submitted.length
        ? row.teachers_submitted.map(escapeHtml).join(", ")
        : `<span class="muted">Chưa có</span>`;

      const missingNames = row.teachers_missing.length
        ? `<span class="text-danger">${row.teachers_missing.map(escapeHtml).join(", ")}</span>`
        : `<span class="text-success">Không</span>`;

      return `
        <tr>
          <td>${escapeHtml(row.department)}</td>
          <td><strong>${escapeHtml(row.subject)}</strong></td>
          <td>${row.expected}</td>
          <td><strong>${row.submitted}</strong></td>
          <td>${statusBadge}</td>
          <td>${submittedNames}</td>
          <td>${missingNames}</td>
          <td>
            <button class="btn btn-outline btn-sm" onclick="promptUpdateTarget('${escapeHtml(row.department)}', '${escapeHtml(row.subject)}', ${row.expected})">Sửa ĐM</button>
          </td>
        </tr>
      `;
    }).join("");

    document.getElementById("kpiSubjectsOk").textContent = okCount;
    document.getElementById("kpiSubjectsMissing").textContent = missingCount;
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-center text-danger">${escapeHtml(err.message)}</td></tr>`;
  }
}

async function promptUpdateTarget(department, subject, currentExpected) {
  const val = prompt(`Nhập định mức số đề cho môn ${subject}:`, currentExpected);
  if (val === null) return;
  const num = parseInt(val, 10);
  if (isNaN(num) || num < 0) {
    showToast("Số định mức không hợp lệ.", "error");
    return;
  }
  try {
    await callApi("updateTarget", {
      actorCccd: state.user.cccd,
      department,
      subject,
      expected: num
    });
    showToast("Đã cập nhật định mức!", "success");
    loadStats();
  } catch (err) {
    showToast(err.message, "error");
  }
}

// ============================================================================
// QUẢN LÝ TÀI KHOẢN GIÁO VIÊN (BGH)
// ============================================================================

async function loadUsers() {
  if (!state.user || state.user.role !== "BGH") return;
  const tbody = document.getElementById("usersTableBody");
  tbody.innerHTML = `<tr><td colspan="5" class="text-center muted">⏳ Đang tải...</td></tr>`;

  try {
    const res = await callApi("listUsers", { actorCccd: state.user.cccd });
    const users = res.users || [];
    document.getElementById("userCount").textContent = users.length;
    tbody.innerHTML = users.map(u => `
      <tr>
        <td><code>${escapeHtml(u.cccd)}</code></td>
        <td><strong>${escapeHtml(u.full_name)}</strong></td>
        <td><span class="badge ${u.role === 'BGH' ? 'badge-warn' : 'badge-info'}">${escapeHtml(u.role)}</span></td>
        <td>${escapeHtml(u.department)}</td>
        <td>${escapeHtml(u.subject)}</td>
      </tr>
    `).join("");
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="5" class="text-center text-danger">${escapeHtml(err.message)}</td></tr>`;
  }
}

async function handleUpsertUserSubmit(e) {
  e.preventDefault();
  try {
    const res = await callApi("upsertUser", {
      actorCccd: state.user.cccd,
      cccd: document.getElementById("uCccd").value.trim(),
      full_name: document.getElementById("uFullName").value.trim(),
      role: document.getElementById("uRole").value,
      department: document.getElementById("uDepartment").value,
      subject: document.getElementById("uSubject").value,
      resetPassword: document.getElementById("uResetPass").checked
    });
    showToast(res.message, "success");
    e.target.reset();
    loadUsers();
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function handleBulkImport() {
  const raw = document.getElementById("bulkUsersInput").value.trim();
  if (!raw) return;

  const users = raw.split("\n").map(line => {
    const parts = line.split(",").map(p => p.trim());
    return {
      cccd: parts[0] || "",
      full_name: parts[1] || "",
      department: parts[2] || "",
      subject: parts[3] || "",
      role: "GV"
    };
  }).filter(u => u.cccd && u.full_name);

  if (!users.length) {
    showToast("Không đọc được dữ liệu hợp lệ.", "error");
    return;
  }

  try {
    const res = await callApi("bulkImportUsers", {
      actorCccd: state.user.cccd,
      users
    });
    showToast(res.message, "success");
    document.getElementById("bulkUsersInput").value = "";
    loadUsers();
  } catch (err) {
    showToast(err.message, "error");
  }
}

// ============================================================================
// AI ĐÁNH GIÁ ĐỀ THI BẰNG GEMINI API
// ============================================================================

function populateAiExamSelect() {
  const sel = document.getElementById("aiExamSelect");
  if (!sel) return;
  const current = sel.value;
  sel.innerHTML = `<option value="">-- Chọn đề thi từ kho --</option>`;
  state.exams.forEach(ex => {
    const opt = document.createElement("option");
    opt.value = ex.id;
    opt.textContent = `[${ex.grade} - ${ex.exam_type} - ${ex.subject}] GV: ${ex.teacher_name}`;
    sel.appendChild(opt);
  });
  if (current) sel.value = current;
}

async function runAiEvaluation() {
  const apiKey = document.getElementById("geminiApiKey").value.trim();
  const model = document.getElementById("geminiModel").value;
  const examId = document.getElementById("aiExamSelect").value;
  const matrixFile = document.getElementById("aiMatrixFile").files[0];
  const extraPrompt = document.getElementById("aiExtraPrompt").value.trim();

  if (!apiKey) {
    showToast("Vui lòng nhập Gemini API Key.", "error");
    return;
  }
  if (!examId) {
    showToast("Vui lòng chọn đề thi cần đánh giá.", "error");
    return;
  }
  if (!matrixFile) {
    showToast("Vui lòng tải lên file Ma trận đề thi.", "error");
    return;
  }

  const exam = state.exams.find(e => e.id === examId);
  if (!exam) return;

  const btn = document.getElementById("btnRunAiReview");
  const resultBox = document.getElementById("aiResultBody");
  const saveBtn = document.getElementById("btnSaveAiReviewToSheet");
  saveBtn.classList.add("hidden");

  try {
    btn.disabled = true;
    btn.textContent = "⏳ Đang tải đề thi & xử lý ma trận...";
    resultBox.innerHTML = `<p class="muted">⏳ Đang lấy file PDF đề thi từ Google Drive và gửi sang Gemini AI...</p>`;

    // 1. Lấy PDF đề thi từ Drive qua Apps Script
    const examFileRes = await callApi("getExamBase64", {
      actorCccd: state.user.cccd,
      drive_file_id: exam.drive_file_id
    });

    // 2. Xử lý file Ma trận
    const parts = [];
    const promptText = `Bạn là chuyên gia khảo thí và đánh giá đề thi THPT của Bộ GD&ĐT Việt Nam (Chương trình GDPT 2018).
Hãy đọc kỹ **Đề thi** (kèm đáp án) và **Ma trận đề thi** được đính kèm dưới đây cho môn **${exam.subject}**, **${exam.grade}**, kỳ thi **${exam.exam_type}**.

Hãy đánh giá chi tiết bằng tiếng Việt theo các mục sau:
1. **Mức độ bám sát Ma trận đề thi**:
   - Đối chiếu số lượng câu hỏi, nội dung kiến thức, và tỷ lệ các mức độ (Nhận biết, Thông hiểu, Vận dụng, Vận dụng cao) giữa đề thi và ma trận. Chỉ rõ phần nào khớp, phần nào lệch (nếu có).
2. **Đánh giá độ khó & tính phân loại**:
   - Đề thi có quá khó, quá dễ, hay phù hợp với mục tiêu kỳ thi (${exam.exam_type})?
3. **Kiểm tra Đáp án & Tính rõ ràng của câu hỏi**:
   - Rà soát từng câu hỏi và đáp án kèm theo: có câu nào **sai đáp án**, **thiếu dữ kiện**, **tối nghĩa/không rõ ràng**, hoặc **có nhiều hơn 1 đáp án đúng** không? Liệt kê cụ thể số thứ tự câu nếu phát hiện lỗi.
4. **Kết luận & Đề xuất chỉnh sửa**:
   - Đưa ra kết luận tổng quan (Đạt / Cần chỉnh sửa) và các gợi ý chỉnh sửa cụ thể cho giáo viên.
${extraPrompt ? `\nYêu cầu bổ sung từ Ban Giám Hiệu: ${extraPrompt}` : ""}`;

    parts.push({ text: promptText });
    parts.push({
      inlineData: {
        mimeType: "application/pdf",
        data: examFileRes.base64
      }
    });

    const mName = matrixFile.name.toLowerCase();
    if (mName.endsWith(".txt")) {
      const txt = await matrixFile.text();
      parts.push({ text: "\n--- NỘI DUNG MA TRẬN ĐỀ THI ---\n" + txt });
    } else if (mName.endsWith(".doc") || mName.endsWith(".docx")) {
      const mBase64 = await readFileAsBase64(matrixFile);
      const convRes = await callApi("convertFileToPdfBase64", {
        actorCccd: state.user.cccd,
        fileName: matrixFile.name,
        mimeType: matrixFile.type,
        base64Data: mBase64
      });
      parts.push({
        inlineData: {
          mimeType: "application/pdf",
          data: convRes.base64
        }
      });
    } else {
      const mBase64 = await readFileAsBase64(matrixFile);
      parts.push({
        inlineData: {
          mimeType: matrixFile.type || "application/pdf",
          data: mBase64
        }
      });
    }

    btn.textContent = "🤖 Gemini AI đang phân tích...";
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const aiResp = await fetch(geminiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts }]
      })
    });

    const aiJson = await aiResp.json();
    if (!aiResp.ok) {
      throw new Error(aiJson.error?.message || "Lỗi gọi Gemini API.");
    }

    const reviewText = aiJson.candidates?.[0]?.content?.parts?.[0]?.text || "Không nhận được phản hồi từ AI.";
    state.lastAiReview = { examId, text: reviewText };

    resultBox.classList.remove("muted");
    resultBox.innerHTML = window.marked ? window.marked.parse(reviewText) : `<pre>${escapeHtml(reviewText)}</pre>`;
    saveBtn.classList.remove("hidden");
    showToast("AI đã hoàn thành đánh giá đề thi!", "success");
  } catch (err) {
    resultBox.innerHTML = `<p class="text-danger">❌ Lỗi: ${escapeHtml(err.message)}</p>`;
    showToast(err.message, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "✨ Bắt đầu AI Đánh Giá";
  }
}

async function saveAiReviewToSheet() {
  if (!state.lastAiReview) return;
  try {
    await callApi("saveAiReview", {
      actorCccd: state.user.cccd,
      examId: state.lastAiReview.examId,
      reviewText: state.lastAiReview.text
    });
    showToast("Đã lưu kết quả đánh giá AI vào Google Sheets!", "success");
    await loadExams();
  } catch (err) {
    showToast(err.message, "error");
  }
}

function viewSavedAiReview(examId) {
  const ex = state.exams.find(e => e.id === examId);
  if (!ex || !ex.ai_review) return;
  const content = document.getElementById("aiDetailContent");
  content.innerHTML = window.marked ? window.marked.parse(ex.ai_review) : `<pre>${escapeHtml(ex.ai_review)}</pre>`;
  openModal("aiDetailModal");
}

// ============================================================================
// TIỆN ÍCH CHUNG
// ============================================================================

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || "");
      const idx = res.indexOf(",");
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error("Không thể đọc file."));
    reader.readAsDataURL(file);
  });
}

function openModal(id) {
  document.getElementById(id).classList.remove("hidden");
}

function closeModal(id) {
  document.getElementById(id).classList.add("hidden");
}

function showToast(msg, type = "") {
  const container = document.getElementById("toastContainer");
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
