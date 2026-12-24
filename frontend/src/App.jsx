import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { useAuth } from "./context/auth";
import HeroSection from "./pages/HeroSection";
import LoginPage from "./pages/LoginPage";
import DemoApp from "./pages/DemoApp";
import { isDemoPath } from "./services/demoStore";

import Workspace from "./pages/Workspace";
import LandingPage from "./pages/LandingPage";
import StudentDashboard from "./pages/StudentDashboard";
import ProfessorDashboard from "./pages/ProfessorDashboard";
import ThemeToggle from "./components/ThemeToggle";
import "./theme.css";

function ProtectedRoute({ children, allowedRole, requireSession = false }) {
  const { user, loading, sessionId } = useAuth();

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (requireSession && user.role === 'student' && !sessionId) return <Navigate to="/session" replace />;
  if (allowedRole && user.role !== allowedRole) {
    return (
      <Navigate
        to={user.role === "professor" ? "/dashboard" : "/session"}
        replace
      />
    );
  }
  return children;
}

function JoinExamRoute() {
  const { code } = useParams();
  const { user } = useAuth();
  const query = new URLSearchParams({ join: code });
  if (!user) {
    query.set("role", "student");
    return <Navigate to={"/login?" + query} replace />;
  }
  return <Navigate to={user.role === "student" ? "/session?" + query : "/dashboard"} replace />;
}

function AppRoutes() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return null;
  const joinCode = new URLSearchParams(location.search).get("join");
  const studentHome = joinCode ? "/session?" + new URLSearchParams({ join: joinCode }) : "/session";

  return (
    <>
    <Routes>
      {/* Public: Hero landing page */}
      <Route
        path="/"
        element={
          user ? (
            <Navigate
              to={user.role === "professor" ? "/dashboard" : "/session"}
              replace
            />
          ) : (
            <LandingPage />
          )
        }
      />
      {/* Public: Login page */}
      <Route
        path="/login"
        element={
          user ? (
            <Navigate
              to={user.role === "professor" ? "/dashboard" : studentHome}
              replace
            />
          ) : (
            <><LoginPage /><a href="/demo" style={{position:"fixed",bottom:16,left:16,zIndex:50,padding:"10px 14px",background:"#103c3a",color:"#fff",borderRadius:8,fontSize:13}}>Explore demo accounts</a></>
          )
        }
      />
      {/* Protected: Student routes */}
      <Route
        path="/session"
        element={
          <ProtectedRoute allowedRole="student">
            <StudentDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/join/:code"
        element={<JoinExamRoute />}
      />
      <Route
        path="/workspace"
        element={
          <ProtectedRoute allowedRole="student" requireSession>
            <Workspace />
          </ProtectedRoute>
        }
      />
      {/* Protected: Professor route */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute allowedRole="professor">
            <ProfessorDashboard />
          </ProtectedRoute>
        }
      />
      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    {!["/workspace", "/dashboard", "/session"].includes(location.pathname) && <ThemeToggle />}
    </>
  );
}

export default function App() {
  if (isDemoPath()) return <DemoApp />;
  return (
    <BrowserRouter>
      <AuthProvider>
        <ThemeProvider>
          <AppRoutes />
        </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
