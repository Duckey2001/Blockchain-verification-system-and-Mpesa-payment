import { Routes, Route, Navigate } from "react-router-dom";
import LandingPage from "./Pages/LandingPage.jsx";
import EcolDashboard from "./Pages/EcolDashboard.jsx";
import InstitutionDashboard from "./Pages/InstitutionDashboard.jsx";
import AdminDashboard from "./Pages/AdminDashboard.jsx";

export default function App() {
  return (
    <div className="app-container">
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/ecol" element={<EcolDashboard />} />
        <Route path="/institution" element={<InstitutionDashboard />} />
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}