import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { getAuthSession } from '../services/authService';

// Public & Hidden Auth Pages
import Home from '../pages/Home/Home';
import SafetyPolicy from '../pages/Home/SafetyPolicy';
import TermsOfService from '../pages/Home/TermsOfService';
import AdminLogin from '../pages/Admin/AdminLogin';

// Protected Route Guard (Existing Admin Guard)
import ProtectedRoute from './ProtectedRoute';

// Authentication pages
import Login from '../pages/Auth/Login';
import CustomerSignUp from '../pages/Auth/CustomerSignUp';
import SignUpElectrician from '../pages/Auth/SignUpElectrician';
import UserProfile from '../pages/Auth/UserProfile';

// Shared Portal Layouts
import CustomerLayout from '../components/portal/CustomerLayout';
import ElectricianLayout from '../components/portal/ElectricianLayout';

// Customer pages
import CustomerDashboard from '../pages/Customer/CustomerDashboard';
import CustomerHome from '../pages/Customer/CustomerHome';
import PostNewJob from '../pages/Customer/PostNewJob';
import EmergencySOS from '../pages/Customer/EmergencySOS';
import LiveJobTracking from '../pages/Customer/LiveJobTracking';
import ApproveEquipmentBill from '../pages/Customer/ApproveEquipmentBill';
import CheckoutPayment from '../pages/Customer/CheckoutPayment';
import SubmitReview from '../pages/Customer/SubmitReview';

// Electrician pages
import ElectricianDashboard from '../pages/Electrician/ElectricianDashboard';
import ToggleAvailability from '../pages/Electrician/ToggleAvailability';
import IncomingJobAlerts from '../pages/Electrician/IncomingJobAlerts';
import ActiveJobExecution from '../pages/Electrician/ActiveJobExecution';
import OTPStartWork from '../pages/Electrician/OTPStartWork';
import SubmitEquipmentList from '../pages/Electrician/SubmitEquipmentList';
import DigitalPortfolio from '../pages/Electrician/DigitalPortfolio';
import WalletAndEarnings from '../pages/Electrician/WalletAndEarnings';
import CircuitSimulator from '../pages/Electrician/CircuitSimulator';

// Admin pages (100% Intact)
import AdminLayout from '../pages/Admin/AdminLayout';
import AdminDashboard from '../pages/Admin/AdminDashboard';
import TechnicianManagement from '../pages/Admin/TechnicianManagement';
import EquipmentManagement from '../pages/Admin/EquipmentManagement';
import UserManagement from '../pages/Admin/UserManagement';
import AdminJobManagement from '../pages/Admin/AdminJobManagement';
import AdminFinancialManagement from '../pages/Admin/AdminFinancialManagement';
import AdminAuditLogs from '../pages/Admin/AdminAuditLogs';
import AdminReports from '../pages/Admin/AdminReports';

// Payment, Notification & Profile Components
import MockPaymentGateway from '../components/payments/MockPaymentGateway';
import NotificationBell from '../components/NotificationBell';
import UserProfileBadge from '../components/UserProfileBadge';

function RequireCustomerLayout({ fallback = '/login' }) {
  const location = useLocation();
  const session = getAuthSession();

  if (!session?.token) {
    const target = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`${fallback}?redirect=${target}`} replace />;
  }

  if (session.role !== 'Customer') {
    return <Navigate to="/login" replace />;
  }

  return <CustomerLayout />;
}

function RequireElectricianLayout() {
  const location = useLocation();
  const session = getAuthSession();

  if (!session?.token) {
    const target = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${target}`} replace />;
  }

  if (session.role !== 'Electrician') {
    return <Navigate to="/login" replace />;
  }

  return <ElectricianLayout />;
}

function RequireCustomerOrElectricianProfile() {
  const session = getAuthSession();
  if (!session?.token || !session?.user) {
    return <Navigate to="/login?redirect=%2Fprofile" replace />;
  }

  if (session.role === 'Electrician') {
    return (
      <ElectricianLayout>
        <UserProfile />
      </ElectricianLayout>
    );
  }

  if (session.role === 'Customer') {
    return (
      <CustomerLayout>
        <UserProfile />
      </CustomerLayout>
    );
  }

  return <UserProfile />;
}

function AppRoutes() {
  return (
    <BrowserRouter>
      <UserProfileBadge />
      <Routes>
        {/* Public Landing & Policy Pages */}
        <Route path="/" element={<Home />} />
        <Route path="/safety-policy" element={<SafetyPolicy />} />
        <Route path="/terms-of-service" element={<TermsOfService />} />

        {/* Hidden Admin Login */}
        <Route path="/admin-portal/login" element={<AdminLogin />} />

        {/* Admin Portal (Protected: Admin Only) */}
        <Route element={<ProtectedRoute allowedRole="Admin" />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="jobs" element={<AdminJobManagement />} />
            <Route path="users" element={<UserManagement />} />

            {/* Unified Technician Management & Backward Compatible Aliases */}
            <Route path="technicians" element={<TechnicianManagement />} />
            <Route path="approvals" element={<TechnicianManagement defaultTab="pending" />} />
            <Route path="approved" element={<TechnicianManagement defaultTab="approved" />} />
            <Route path="rejected" element={<TechnicianManagement defaultTab="rejected" />} />
            <Route path="applications/:id" element={<TechnicianManagement />} />

            {/* Unified Equipment Management & Backward Compatible Aliases */}
            <Route path="equipment" element={<EquipmentManagement />} />
            <Route path="catalog" element={<EquipmentManagement defaultTab="catalog" />} />
            <Route path="equipment-claims" element={<EquipmentManagement defaultTab="claims" />} />

            {/* Financial Management */}
            <Route path="finance" element={<AdminFinancialManagement />} />
            <Route path="financial" element={<AdminFinancialManagement />} />

            {/* Reports & Administration */}
            <Route path="reports" element={<AdminReports />} />
            <Route path="audit-logs" element={<AdminAuditLogs />} />
          </Route>
        </Route>

        {/* Authentication */}
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<CustomerSignUp />} />
        <Route path="/customer/signup" element={<CustomerSignUp />} />
        <Route path="/electrician/signup" element={<SignUpElectrician />} />
        <Route path="/signup-electrician" element={<SignUpElectrician />} />

        {/* Shared Authenticated Profile Page wrapped in Role Portal Layout */}
        <Route path="/profile" element={<RequireCustomerOrElectricianProfile />} />

        {/* Customer Portal (Wrapped in CustomerLayout) */}
        <Route path="/customer" element={<RequireCustomerLayout />}>
          <Route index element={<Navigate replace to="/customer/dashboard" />} />
          <Route path="dashboard" element={<CustomerDashboard />} />
          <Route path="home" element={<CustomerHome />} />
          <Route path="dispatch" element={<PostNewJob />} />
          <Route path="request-service" element={<PostNewJob />} />
          <Route path="post-job" element={<PostNewJob />} />
          <Route path="emergency" element={<EmergencySOS />} />
          <Route path="jobs" element={<LiveJobTracking />} />
          <Route path="tracking" element={<LiveJobTracking />} />
          <Route path="equipment-bill" element={<ApproveEquipmentBill />} />
          <Route path="checkout" element={<CheckoutPayment />} />
          <Route path="checkout/:jobId" element={<CheckoutPayment />} />
          <Route path="payment" element={<CheckoutPayment />} />
          <Route path="review" element={<SubmitReview />} />
        </Route>

        {/* Electrician Portal (Wrapped in ElectricianLayout) */}
        <Route path="/electrician" element={<RequireElectricianLayout />}>
          <Route index element={<Navigate replace to="/electrician/dashboard" />} />
          <Route path="dashboard" element={<ElectricianDashboard />} />
          <Route path="alerts" element={<IncomingJobAlerts />} />
          <Route path="jobs" element={<IncomingJobAlerts />} />
          <Route path="active-job" element={<ActiveJobExecution />} />
          <Route path="active-jobs" element={<ActiveJobExecution />} />
          <Route path="otp-verification" element={<OTPStartWork />} />
          <Route path="equipment" element={<SubmitEquipmentList />} />
          <Route path="availability" element={<ToggleAvailability />} />
          <Route path="portfolio" element={<DigitalPortfolio />} />
          <Route path="wallet" element={<WalletAndEarnings />} />
          <Route path="simulator" element={<CircuitSimulator />} />
        </Route>

        {/* Mock Payment & SignalR Notification Test Route */}
        <Route
          path="/payment-test"
          element={
            <div style={{ padding: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h2>Payment & Notification Test</h2>
                <NotificationBell userId={1} />
              </div>
              <MockPaymentGateway jobId={1} defaultAmount={5000} />
            </div>
          }
        />

        {/* Unknown routes */}
        <Route path="*" element={<h2>Page not found</h2>} />
      </Routes>
    </BrowserRouter>
  );
}

export default AppRoutes;