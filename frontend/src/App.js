import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext";
import { BrandingProvider } from "@/context/BrandingContext";
import { Toaster } from "sonner";

import PublicHomePage from "@/pages/PublicHomePage";
import LoginPage from "@/pages/LoginPage";
import AppLayout from "@/components/AppLayout";

import DashboardPage from "@/pages/admin/DashboardPage";
import BookingsPage from "@/pages/admin/BookingsPage";
import UsersPage from "@/pages/admin/UsersPage";
import { CountersPage, SlotsPage, ShiftsPage, VehiclesPage, RoutesPage, ColorsPage, FaresPage, QuotasPage } from "@/pages/admin/ConfigPages";
import { ReprintApprovalPage, ProtocolApprovalPage } from "@/pages/admin/ApprovalPages";
import ReportsPage from "@/pages/admin/ReportsPage";
import { StockPage, DCRPage } from "@/pages/admin/StockDcrPages";
import { WhatsAppPage, NotificationsPage, AuditLogsPage, SystemConfigPage } from "@/pages/admin/SystemPages";
import BackupRestorePage from "@/pages/admin/BackupRestorePage";
import BrandingPage from "@/pages/admin/BrandingPage";
import WristbandPrinterSetupPage from "@/pages/admin/WristbandPrinterSetupPage";
import DriverReportPage from "@/pages/admin/DriverReportPage";
import DcrPrintPage from "@/pages/admin/DcrPrintPage";
import AbstractReportPage from "@/pages/admin/AbstractReportPage";
import CmsPage from "@/pages/admin/CmsPage";
import QrVerifyPage from "@/pages/admin/QrVerifyPage";
import PrintWristbandPage from "@/pages/PrintWristbandPage";

import CounterDashboardPage from "@/pages/counter/CounterDashboardPage";
import SpotBookingPage from "@/pages/counter/SpotBookingPage";

import DevoteeLoginPage from "@/pages/devotee/DevoteeLoginPage";
import DevoteeHome from "@/pages/devotee/DevoteeHome";
import DevoteeTicketPage from "@/pages/devotee/DevoteeTicketPage";

import DriverApp from "@/pages/pwa/DriverApp";
import ProtocolOfficerApp from "@/pages/pwa/ProtocolOfficerApp";

function App() {
  return (
    <AuthProvider>
      <BrandingProvider>
        <BrowserRouter>
        <Routes>
          {/* Public */}
          <Route path="/" element={<PublicHomePage />} />
          <Route path="/login" element={<LoginPage />} />

          {/* Devotee */}
          <Route path="/devotee/login" element={<DevoteeLoginPage />} />
          <Route path="/devotee" element={<DevoteeHome />} />
          <Route path="/devotee/ticket/:bid" element={<DevoteeTicketPage />} />

          {/* Driver & Protocol PWA */}
          <Route path="/driver" element={<DriverApp />} />
          <Route path="/protocol-officer" element={<ProtocolOfficerApp />} />

          {/* Staff ERP */}
          <Route path="/app" element={<AppLayout allowedRoles={["super_admin","admin","counter_operator","manager"]} />}>
            <Route index element={<Navigate to="dashboard" replace/>} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="bookings" element={<BookingsPage />} />
            <Route path="counter" element={<CounterDashboardPage />} />
            <Route path="spot-booking" element={<SpotBookingPage />} />
            <Route path="print-queue" element={<BookingsPage />} />
            <Route path="print/:bid" element={<PrintWristbandPage />} />
            <Route path="users" element={<UsersPage />} />
            <Route path="counters" element={<CountersPage />} />
            <Route path="slots" element={<SlotsPage />} />
            <Route path="shifts" element={<ShiftsPage />} />
            <Route path="vehicles" element={<VehiclesPage />} />
            <Route path="routes" element={<RoutesPage />} />
            <Route path="colors" element={<ColorsPage />} />
            <Route path="fares" element={<FaresPage />} />
            <Route path="quotas" element={<QuotasPage />} />
            <Route path="protocol" element={<ProtocolApprovalPage />} />
            <Route path="reprints" element={<ReprintApprovalPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="stock" element={<StockPage />} />
            <Route path="dcr" element={<DCRPage />} />
            <Route path="dcr/print" element={<DcrPrintPage />} />
            <Route path="abstract" element={<AbstractReportPage />} />
            <Route path="driver-report" element={<DriverReportPage />} />
            <Route path="branding" element={<BrandingPage />} />
            <Route path="qr-verify" element={<QrVerifyPage />} />
            <Route path="whatsapp" element={<WhatsAppPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="audit" element={<AuditLogsPage />} />
            <Route path="cms" element={<CmsPage />} />
            <Route path="system" element={<SystemConfigPage />} />
            <Route path="backup" element={<BackupRestorePage />} />
            <Route path="printer-setup" element={<WristbandPrinterSetupPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <Toaster position="top-right" richColors />
      </BrowserRouter>
      </BrandingProvider>
    </AuthProvider>
  );
}

export default App;
