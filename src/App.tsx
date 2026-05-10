import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import Home from "./pages/Home";
import Auth from "./pages/Auth";
import ResetPassword from "./pages/ResetPassword";
import Doctors from "./pages/Doctors";
import DoctorProfile from "./pages/DoctorProfile";
import Booking from "./pages/Booking";
import PatientDashboard from "./pages/patient/Dashboard";
import DoctorDashboard from "./pages/doctor/Dashboard";
import DoctorSchedule from "./pages/doctor/Schedule";
import DoctorSettings from "./pages/doctor/Settings";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const Protected = ({ children, role }: { children: JSX.Element; role?: "patient" | "doctor" }) => {
  const { user, role: userRole, loading } = useAuth();
  if (loading) return <div className="min-h-screen grid place-items-center text-muted-foreground">Loading…</div>;
  if (!user) return <Navigate to="/auth" replace />;
  if (role && userRole && userRole !== role) {
    return <Navigate to={userRole === "doctor" ? "/doctor/dashboard" : "/patient/dashboard"} replace />;
  }
  return children;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/doctors" element={<Doctors />} />
            <Route path="/doctor/:doctorId" element={<DoctorProfile />} />
            <Route path="/book/:doctorId" element={<Protected role="patient"><Booking /></Protected>} />
            <Route path="/patient/dashboard" element={<Protected role="patient"><PatientDashboard /></Protected>} />
            <Route path="/doctor/dashboard" element={<Protected role="doctor"><DoctorDashboard /></Protected>} />
            <Route path="/doctor/schedule" element={<Protected role="doctor"><DoctorSchedule /></Protected>} />
            <Route path="/doctor/settings" element={<Protected role="doctor"><DoctorSettings /></Protected>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
