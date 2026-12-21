import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { InstructorDashboard } from './pages/InstructorDashboard';
import { CourseStudio } from './pages/CourseStudio';
import { QuizReviewPage } from './pages/QuizReviewPage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { StudentDashboard } from './pages/StudentDashboard';
import { StudentCoursePage } from './pages/StudentCoursePage';
import { QuizRunnerPage } from './pages/QuizRunnerPage';
import { AttemptResultPage } from './pages/AttemptResultPage';
import { StudentProgressPage } from './pages/StudentProgressPage';

function ProtectedRoute({ role, children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-paper text-muted gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-teal" />
        Loading CiteDeck...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) {
    return <Navigate to={user.role === 'instructor' ? '/instructor' : '/student'} replace />;
  }
  return <Layout>{children}</Layout>;
}

function HomeRoute() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-paper text-muted gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-teal" />
        Loading CiteDeck...
      </div>
    );
  }
  if (user) {
    return <Navigate to={user.role === 'instructor' ? '/instructor' : '/student'} replace />;
  }
  return <LandingPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomeRoute />} />
          <Route path="/login" element={<AuthPage initialMode="login" />} />
          <Route path="/register" element={<AuthPage initialMode="register" />} />

          {/* Instructor Routes */}
          <Route
            path="/instructor"
            element={
              <ProtectedRoute role="instructor">
                <InstructorDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/instructor/courses/:courseId"
            element={
              <ProtectedRoute role="instructor">
                <CourseStudio />
              </ProtectedRoute>
            }
          />
          <Route
            path="/instructor/quizzes/:quizId"
            element={
              <ProtectedRoute role="instructor">
                <QuizReviewPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/instructor/audit"
            element={
              <ProtectedRoute role="instructor">
                <AuditLogsPage />
              </ProtectedRoute>
            }
          />

          {/* Student Routes */}
          <Route
            path="/student"
            element={
              <ProtectedRoute role="student">
                <StudentDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/courses/:courseId"
            element={
              <ProtectedRoute role="student">
                <StudentCoursePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/attempts/:attemptId/run"
            element={
              <ProtectedRoute role="student">
                <QuizRunnerPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/attempts/:attemptId/result"
            element={
              <ProtectedRoute role="student">
                <AttemptResultPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/progress"
            element={
              <ProtectedRoute role="student">
                <StudentProgressPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<HomeRoute />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
