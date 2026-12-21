const API_BASE = `${(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')}/api`;

async function request(path, options = {}) {
  const isFormData = options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
    body: isFormData
      ? options.body
      : options.body !== undefined
        ? JSON.stringify(options.body)
        : undefined,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error || `Request failed (${response.status})`);
    err.status = response.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  health: () => request('/health'),

  // Auth
  me: () => request('/auth/me'),
  login: (payload) => request('/auth/login', { method: 'POST', body: payload }),
  register: (payload) => request('/auth/register', { method: 'POST', body: payload }),
  logout: () => request('/auth/logout', { method: 'POST' }),

  // Courses
  listCourses: () => request('/courses'),
  createCourse: (payload) => request('/courses', { method: 'POST', body: payload }),
  getCourse: (id) => request(`/courses/${id}`),
  updateCourse: (id, payload) => request(`/courses/${id}`, { method: 'PATCH', body: payload }),
  deleteCourse: (id) => request(`/courses/${id}`, { method: 'DELETE' }),
  uploadCourseCover: (id, file) => {
    const formData = new FormData();
    formData.append('cover', file);
    return request(`/courses/${id}/cover`, { method: 'POST', body: formData });
  },
  deleteCourseCover: (id) => request(`/courses/${id}/cover`, { method: 'DELETE' }),
  courseCoverUrl: (id) => `${API_BASE}/courses/${id}/cover`,
  enrollCourse: (id) => request(`/courses/${id}/enroll`, { method: 'POST' }),
  getCourseCoverage: (id) => request(`/courses/${id}/coverage`),
  getCourseInsights: (id) => request(`/courses/${id}/insights`),

  // Materials
  uploadMaterial: (courseId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return request(`/materials/course/${courseId}/upload`, { method: 'POST', body: formData });
  },
  getMaterialChunks: (id) => request(`/materials/${id}/chunks`),
  deleteMaterial: (id) => request(`/materials/${id}`, { method: 'DELETE' }),
  materialDownloadUrl: (id) => `${API_BASE}/materials/${id}/download`,

  // Quizzes & Questions
  generateQuiz: (courseId, payload) =>
    request(`/quizzes/course/${courseId}/generate`, { method: 'POST', body: payload }),
  generateMoreQuestions: (quizId, payload) =>
    request(`/quizzes/${quizId}/generate-more`, { method: 'POST', body: payload }),
  getQuiz: (quizId) => request(`/quizzes/${quizId}`),
  updateQuiz: (quizId, payload) => request(`/quizzes/${quizId}`, { method: 'PATCH', body: payload }),
  publishQuiz: (quizId, confirmIgnoreFlagged = false) =>
    request(`/quizzes/${quizId}/publish`, { method: 'POST', body: { confirmIgnoreFlagged } }),
  approvePassingQuestions: (quizId) =>
    request(`/quizzes/${quizId}/approve-passing`, { method: 'POST' }),
  updateQuestion: (questionId, payload) =>
    request(`/quizzes/questions/${questionId}`, { method: 'PATCH', body: payload }),
  deleteQuestion: (questionId) =>
    request(`/quizzes/questions/${questionId}`, { method: 'DELETE' }),

  // Attempts
  startAttempt: (quizId) => request(`/attempts/quiz/${quizId}/start`, { method: 'POST' }),
  submitAttempt: (attemptId, answers) =>
    request(`/attempts/${attemptId}/submit`, { method: 'POST', body: { answers } }),
  myAttempts: () => request('/attempts/my'),
  getAttempt: (attemptId) => request(`/attempts/${attemptId}`),

  // Security Audit Logs
  listAuditLogs: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.courseId) qs.set('courseId', params.courseId);
    if (params.severity) qs.set('severity', params.severity);
    const query = qs.toString();
    return request(`/audit-logs${query ? `?${query}` : ''}`);
  },
};
