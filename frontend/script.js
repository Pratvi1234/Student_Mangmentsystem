const API_BASE_URL = "http://localhost:3000";
let students = [];
let courses = [];
let currentSection = "dashboard";
let editingId = null; // Used for Student editing
let editingCourseId = null; // Used for Course editing
let deleteType = ""; // "student" or "course"
let deleteId = null;
let notificationTimeout = null;

// DOM Elements
const studentTableBody = document.getElementById("studentTableBody");
const allStudentsTableBody = document.getElementById("allStudentsTableBody"); // Correct ID
const courseTableBody = document.getElementById("courseTableBody");
const studentModal = document.getElementById("studentModal");
const courseModal = document.getElementById("courseModal");
const deleteConfirmationModal = document.getElementById("deleteConfirmationModal"); 
const studentForm = document.getElementById("studentForm");
const courseForm = document.getElementById("courseForm");
const searchInput = document.querySelector(".search-bar input");
const loadingSpinner = document.querySelector(".loading-spinner");
const navItems = document.querySelectorAll(".nav-item"); 
const deleteConfirmBtn = document.getElementById("confirmDeleteBtn"); 
const notificationContainer = createNotificationContainer();

// ====================================================================
// 1. INITIALIZATION & EVENT LISTENERS
// ====================================================================

document.addEventListener("DOMContentLoaded", async () => {
    initializeEventListeners();
    await checkAndLoadData();
});

function initializeEventListeners() {
    studentForm.addEventListener("submit", handleStudentFormSubmit);
    courseForm.addEventListener("submit", handleCourseFormSubmit);

    searchInput.addEventListener("input", handleSearch);

    navItems.forEach((item) => {
        item.addEventListener("click", () => {
            const section = item.getAttribute("data-section"); 
            navigateToSection(section);
        });
    });

    deleteConfirmBtn.addEventListener("click", confirmDelete);

    // Modal close buttons (the 'X')
    document.querySelectorAll(".close-btn").forEach(btn => {
        btn.addEventListener('click', (e) => {
            const modalId = e.target.closest('.modal').id;
            if (modalId === 'studentModal') closeStudentModal();
            if (modalId === 'courseModal') closeCourseModal();
            if (modalId === 'deleteConfirmationModal') closeDeleteModal();
        });
    });

    // Modal outside click handlers
    window.onclick = (event) => {
        if (event.target === studentModal) closeStudentModal();
        if (event.target === courseModal) closeCourseModal();
        if (event.target === deleteConfirmationModal) closeDeleteModal();
    };
    
    // Add event listener for the "Add Student" and "Add Course" buttons (using correct IDs)
    document.getElementById('addStudentBtn')?.addEventListener('click', () => { 
        editingId = null; 
        studentForm.reset();
        document.getElementById("modalTitle").textContent = "Add New Student";
        document.querySelector("#studentModal .submit-btn").textContent = "Save Student";
        openStudentModal();
    });
    document.getElementById('addCourseBtn')?.addEventListener('click', () => { 
        editingCourseId = null; 
        courseForm.reset();
        document.getElementById("courseModalTitle").textContent = "Add New Course";
        document.querySelector("#courseModal .submit-btn").textContent = "Save Course";
        openCourseModal();
    });
}

// ====================================================================
// 2. DATA LOAD AND CHECKS
// ====================================================================

async function checkAndLoadData() {
    showLoading();
    try {
        // Load courses first to populate dropdowns
        await loadCourses();

        // Check is not strictly necessary but keeps the warning logic
        if (courses.length === 0) {
            showNotification(
                "Please add courses before managing students",
                "warning"
            );
        }
        
        await Promise.all([loadStudents(), updateDashboardStats()]);

    } catch (error) {
        console.error("Error during initialization:", error);
        showNotification("Error initializing application", "error");
    } finally {
        hideLoading();
    }
}

// ====================================================================
// 3. NAVIGATION FUNCTIONS
// ====================================================================

function navigateToSection(section) {
    currentSection = section;

    document.querySelectorAll(".nav-item").forEach((item) => {
        item.classList.remove("active");
        if (item.getAttribute("data-section") === section) {
            item.classList.add("active");
        }
    });

    document.querySelectorAll(".section").forEach((sec) => {
        sec.classList.remove("active")
    });

    document.getElementById(`${section}Section`).classList.add("active"); 

    if (section === "courses") {
        loadCourses();
    } else if (section === "students" || section === "dashboard") {
        loadStudents(); 
        updateDashboardStats();
    }
}

// ====================================================================
// 4. API FUNCTIONS (READ)
// ====================================================================

async function loadStudents() {
    try {
        const response = await fetch(`${API_BASE_URL}/api/students`);
        if (!response.ok) throw new Error("Failed to fetch students")
        students = await response.json();
        renderStudentTables(students);
    } catch (error) {
        console.error("Error loading students:", error);
        showNotification("Error loading students", "error");
        students = [];
        renderStudentTables([]);
    }
}

async function loadCourses() {
    try {
        const response = await fetch(`${API_BASE_URL}/api/courses`);
        if (!response.ok) throw new Error("Failed to fetch courses")
        courses = await response.json();
        renderCourseTable(courses);
        updateCourseDropdown(courses);
        return courses;
    } catch (error) {
        console.error("Error loading courses:", error);
        showNotification("Error loading courses", "error");
        courses = [];
        renderCourseTable([]);
    }
}

async function updateDashboardStats() {
    try {
        const response = await fetch(`${API_BASE_URL}/api/dashboard/stats`);
        if (!response.ok) throw new Error("Failed to fetch dashboard stats")
        const stats = await response.json();

        // Update dashboard cards (using safe access with optional chaining or ternary)
        document.querySelector(".card:nth-child(1) .card-value").textContent = stats.totalStudents ? stats.totalStudents.toLocaleString() : '0';
        document.querySelector(".card:nth-child(2) .card-value").textContent = stats.activeCourses ? stats.activeCourses.toLocaleString() : '0';
        document.querySelector(".card:nth-child(3) .card-value").textContent = stats.graduates ? stats.graduates.toLocaleString() : '0';
        document.querySelector(".card:nth-child(4) .card-value").textContent = `${stats.successRate || 0}%`;

    } catch (error) {
        console.error("Error updating dashboard stats:", error);
        showNotification("Error updating statistics", "error");
    }
}

// ====================================================================
// 5. CRUD OPRATION FOR STUDENTS (WRITE)
// ====================================================================

async function createStudentData(studentData) {
    const response = await fetch(`${API_BASE_URL}/api/students`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(studentData),
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to create student");
    }
    return response.json();
}

async function updateStudent(id, studentData) {
    const response = await fetch(`${API_BASE_URL}/api/students/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(studentData),
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to update student");
    }
    return response.json();
}

function editStudent(id) {
    const student = students.find(s => s._id === id);
    if (!student) return;

    editingId = id;
    document.getElementById("modalTitle").textContent = "Edit Student";
    document.querySelector("#studentModal .submit-btn").textContent = "Update Student";

    document.getElementById("studentName").value = student.name;
    document.getElementById("studentEmail").value = student.email;
    document.getElementById("studentCourse").value = student.courseId || student.course; // Use courseId or course
    document.getElementById("enrollmentDate").value = student.enrollmentDate ? formatDate(student.enrollmentDate) : ''; // Use utility format

    openStudentModal();
}

function deleteStudentInitiate(id) { 
    deleteType = "student";
    deleteId = id;
    openDeleteModal();
}

// ====================================================================
// 6. CRUD OPRATION FOR COURSES (WRITE)
// ====================================================================

async function createCourseData(courseData) { // CORRECTED NAME
    const response = await fetch(`${API_BASE_URL}/api/courses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(courseData),
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to create course");
    }
    return response.json();
}

async function updateCourse(id, courseData) {
    const response = await fetch(`${API_BASE_URL}/api/courses/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(courseData),
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to update course");
    }
    return response.json();
}

function editCourse(id) {
    const course = courses.find(c => c._id === id);
    if (!course) return;

    editingCourseId = id;
    document.getElementById("courseModalTitle").textContent = "Edit Course";
    document.querySelector("#courseModal .submit-btn").textContent = "Update Course";

    document.getElementById("courseName").value = course.name;
    document.getElementById("courseDescription").value = course.description;
    document.getElementById("courseDuration").value = course.duration;
    document.getElementById("courseStatus").value = course.status;

    openCourseModal();
}

function deleteCourseInitiate(id) {
    deleteType = "course";
    deleteId = id;
    openDeleteModal();
}


// ====================================================================
// 7. MODAL OPERATION FUNCTIONS
// ====================================================================

function openStudentModal() {
    studentModal.style.display = "flex";
    studentModal.classList.add("active");
}

function closeStudentModal() {
    studentModal.classList.remove("active");
    setTimeout(() => studentModal.style.display = "none", 300);
    studentForm.reset();
    editingId = null;
    document.getElementById("modalTitle").textContent = "Add New Student";
    document.querySelector("#studentModal .submit-btn").textContent = "Save Student";
}

function openCourseModal() {
    courseModal.style.display = "flex";
    courseModal.classList.add("active");
}

function closeCourseModal() {
    courseModal.classList.remove("active");
    setTimeout(() => courseModal.style.display = "none", 300);
    courseForm.reset();
    editingCourseId = null;
    document.getElementById("courseModalTitle").textContent = "Add New Course";
    document.querySelector("#courseModal .submit-btn").textContent = "Save Course";
}

function openDeleteModal() {
    deleteConfirmationModal.style.display = 'flex';
    deleteConfirmationModal.classList.add("active");
}

function closeDeleteModal() {
    deleteConfirmationModal.classList.remove("active");
    setTimeout(() => deleteConfirmationModal.style.display = 'none', 300);
    deleteType = '';
    deleteId = null;
}

// ====================================================================
// 8. CONFIRM DELETION LOGIC
// ====================================================================

async function confirmDelete() {
    showLoading();
    try {
        if (deleteType === 'student') {
            const response = await fetch(`${API_BASE_URL}/api/students/${deleteId}`, { method: 'DELETE' });
            if (!response.ok) throw new Error('Failed to delete student');
            showNotification('Student deleted successfully', 'success');
            await loadStudents();
            await updateDashboardStats();
        } else if (deleteType === 'course') {
            const response = await fetch(`${API_BASE_URL}/api/courses/${deleteId}`, { method: 'DELETE' });
            if (!response.ok) throw new Error('Failed to delete course');
            showNotification('Course deleted successfully', 'success');
            await loadCourses();
            await loadStudents(); 
            await updateDashboardStats();
        }
    } catch (error) {
        console.error('Error during deletion:', error);
        showNotification(error.message || 'Error during deletion', 'error');
    } finally {
        hideLoading();
        closeDeleteModal();
    }
}


// ====================================================================
// 9. FORM SUBMISSION HANDLERS
// ====================================================================

async function handleStudentFormSubmit(e) {
    e.preventDefault();
    showLoading();

    const studentData = {
        name: document.getElementById("studentName").value.trim(),
        email: document.getElementById("studentEmail").value.trim(),
        course: document.getElementById("studentCourse").value, // Storing Course ID/Reference
        enrollmentDate: document.getElementById("enrollmentDate").value,
        status: "active",
    };
    try {
        if (editingId) {
            // Merge existing data with form data for PUT request
            await updateStudent(editingId, {...students.find(s => s._id === editingId), ...studentData}); 
            showNotification("Student updated successfully", "success");
        } else {
            await createStudentData(studentData); 
            showNotification("Student created successfully", "success");
        }
        closeStudentModal(); 
        await loadStudents();
        await updateDashboardStats();
    } catch (error) {
        console.error("Error:", error);
        showNotification("Error saving student data", "error");
    } finally {
        hideLoading();
    }
}


async function handleCourseFormSubmit(e) {
    e.preventDefault();
    showLoading();

    const courseData = {
        name: document.getElementById("courseName").value.trim(),
        description: document.getElementById("courseDescription").value.trim(),
        duration: parseInt(document.getElementById("courseDuration").value),
        status: document.getElementById("courseStatus").value,
    };
    try {
        if (editingCourseId) {
            await updateCourse(editingCourseId, courseData);
            showNotification("Course updated successfully", "success");
        } else {
            await createCourseData(courseData); 
            showNotification("Course created successfully", "success");
        }
        closeCourseModal(); 
        await loadCourses();
        await updateDashboardStats();
    } catch (error) {
        console.error("Error:", error);
        showNotification("Error saving course data", "error");
    } finally {
        hideLoading();
    }
}

// ====================================================================
// 10. UI RENDERING FUNCTIONS
// ====================================================================

function renderStudentTables(studentsToRender) {
    // Render recent students (first 5) in the dashboard
    const recentStudents = studentsToRender.slice(0, 5);
    renderTableBody(studentTableBody, recentStudents, 'student');

    // Render all students in the students section
    renderTableBody(allStudentsTableBody, studentsToRender, 'student');
    
    updateCourseDropdown(courses);
}

function renderCourseTable(coursesToRender) {
    renderTableBody(courseTableBody, coursesToRender, 'course');
}

function renderTableBody(tableBody, dataToRender, type) {
    if (!tableBody) return;
    tableBody.innerHTML = "";
    
    const tableElement = tableBody.closest("table");
    const colSpan = tableElement ? tableElement.querySelectorAll("th").length : 6;

    if (dataToRender.length === 0) {
        const message = type === 'student' 
            ? '<h3>No Students Found</h3><p>Click "Add Student" to add your first student.</p>'
            : '<h3>No Courses Found</h3><p>Click "Add Course" to manage your offerings.</p>';
            
        tableBody.innerHTML = `
            <tr>
                <td colspan="${colSpan}" class="empty-state">
                    <i class="fas fa-box-open" style="font-size: 2rem;"></i>
                    ${message}
                </td>
            </tr>
        `;
        return;
    }

    dataToRender.forEach((item) => {
        const row = document.createElement("tr");

        if (type === 'student') {
            const course = courses.find(c => c._id === item.course) || {name: 'N/A'};
            const statusClass = item.status === 'active' ? 'status-active' : (item.status === 'graduated' ? 'status-graduated' : 'status-inactive');
            
            row.innerHTML = `
                <td data-label="ID">${escapeHtml(item._id)}</td>
                <td data-label="Name">${escapeHtml(item.name)}</td>
                <td data-label="Course">${escapeHtml(course.name)}</td>
                <td data-label="Enrollment Date">${formatDate(item.enrollmentDate)}</td>
                <td data-label="Status"><span class="status-badge ${statusClass}">${item.status.charAt(0).toUpperCase() + item.status.slice(1)}</span></td>
                <td data-label="Action" class="action-button">
                    <button class="action-btn edit-btn" onclick="editStudent('${escapeHtml(item._id)}')"><i class="fas fa-edit"></i></button>
                    <button class="action-btn delete-btn" onclick="deleteStudentInitiate('${escapeHtml(item._id)}')"><i class="fas fa-trash"></i></button>
                </td>`;
        } else if (type === 'course') {
            const statusClass = item.status === 'active' ? 'status-active' : 'status-inactive';
            
            row.innerHTML = `
                <td data-label="ID">${escapeHtml(item._id)}</td>
                <td data-label="Name">${escapeHtml(item.name)}</td>
                <td data-label="Description">${escapeHtml(item.description.substring(0, 50))}...</td>
                <td data-label="Duration">${item.duration}</td>
                <td data-label="Status"><span class="status-badge ${statusClass}">${item.status.charAt(0).toUpperCase() + item.status.slice(1)}</span></td>
                <td data-label="Action" class="action-button">
                    <button class="action-btn edit-btn" onclick="editCourse('${escapeHtml(item._id)}')"><i class="fas fa-edit"></i></button>
                    <button class="action-btn delete-btn" onclick="deleteCourseInitiate('${escapeHtml(item._id)}')"><i class="fas fa-trash"></i></button>
                </td>`;
        }
        tableBody.appendChild(row);
    });
}

function updateCourseDropdown(courses) {
    const courseSelect = document.getElementById("studentCourse");
    if (!courseSelect) return;
    
    courseSelect.innerHTML = '<option value ="">Select Course</option>';

    courses.filter((course) => course.status === "active").forEach((course) => {
        const option = document.createElement("option");
        option.value = course._id;
        option.textContent = course.name;
        courseSelect.appendChild(option);
    });
}

// ====================================================================
// 11. SEARCH FUNCTIONALITY
// ====================================================================

function handleSearch(event) {
    const searchTerm = event.target.value.toLowerCase().trim();

    if (currentSection === 'students' || currentSection === 'dashboard') {
        const filteredStudents = students.filter(student =>
            student.name.toLowerCase().includes(searchTerm) ||
            student._id.toLowerCase().includes(searchTerm) ||
            (courses.find(c => c._id === student.course)?.name || '').toLowerCase().includes(searchTerm)
        );
        
        if (currentSection === 'students') {
            renderTableBody(allStudentsTableBody, filteredStudents, 'student');
        } else {
            renderTableBody(studentTableBody, filteredStudents.slice(0, 5), 'student');
        }
    } else if (currentSection === 'courses') {
        const filteredCourses = courses.filter(course =>
            course.name.toLowerCase().includes(searchTerm) ||
            course._id.toLowerCase().includes(searchTerm)
        );
        renderTableBody(courseTableBody, filteredCourses, 'course');
    }
}

// ====================================================================
// 12. UTILITY FUNCTIONS (Loading, Notifications, Formatting)
// ====================================================================

function showLoading() {
    loadingSpinner.style.display = 'flex';
}

function hideLoading() {
    loadingSpinner.style.display = 'none';
}

function formatDate(dateString) {
    if (!dateString) return 'N/A';
    try {
        // Ensure only the date part is returned for form population/display
        return new Date(dateString).toISOString().split('T')[0];
    } catch (e) {
        return dateString;
    }
}

function escapeHtml(text) {
    if (!text) return '';
    return text.toString()
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function createNotificationContainer() {
    const container = document.createElement('div');
    container.id = 'notification-container';
    container.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 5000;
        display: flex;
        flex-direction: column;
        gap: 10px;
    `;
    document.body.appendChild(container);
    return container;
}

function showNotification(message, type = 'info', duration = 4000) {
    clearTimeout(notificationTimeout);
    
    const notification = document.createElement('div');
    notification.textContent = message;
    
    let backgroundColor = '#333';
    let color = '#fff';

    switch (type) {
        case 'success':
            backgroundColor = '#28a745';
            break;
        case 'error':
            backgroundColor = '#dc3545';
            break;
        case 'warning':
            backgroundColor = '#ffc107';
            color = '#333';
            break;
        default:
            backgroundColor = '#4A90E2';
            break;
    }

    notification.style.cssText = `
        padding: 12px 20px;
        border-radius: 6px;
        color: ${color};
        background-color: ${backgroundColor};
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        opacity: 0;
        transition: opacity 0.3s ease-in-out;
        min-width: 250px;
    `;
    
    notificationContainer.appendChild(notification);
    setTimeout(() => notification.style.opacity = 1, 10);
    
    notificationTimeout = setTimeout(() => {
        notification.style.opacity = 0;
        setTimeout(() => notification.remove(), 300);
    }, duration);
}