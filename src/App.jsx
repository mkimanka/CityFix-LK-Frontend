import { Component } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import TopNavLayout from './layouts/TopNavLayout.jsx'
import SidebarLayout from './layouts/SidebarLayout.jsx'
import Login from './pages/auth/Login.jsx'
import Register from './pages/auth/Register.jsx'
import ForgotPassword from './pages/auth/ForgotPassword.jsx'
import PublicDashboard from './pages/public/PublicDashboard.jsx'
import CitizenHome from './pages/citizen/CitizenHome.jsx'
import ReportIssue from './pages/citizen/ReportIssue.jsx'
import MyReports from './pages/citizen/MyReports.jsx'
import AccountPage from './pages/citizen/AccountPage.jsx'
import MyTasks from './pages/engineer/MyTasks.jsx'
import TaskDetail from './pages/engineer/TaskDetail.jsx'
import CompletedTasks from './pages/engineer/CompletedTasks.jsx'
import EngineerMapView from './pages/engineer/EngineerMapView.jsx'
import OfficeDashboard from './pages/office/OfficeDashboard.jsx'
import OfficeTickets from './pages/office/OfficeTickets.jsx'
import OfficeTicketDetail from './pages/office/TicketDetail.jsx'
import OfficeCrews from './pages/office/OfficeCrews.jsx'
import OfficeMapView from './pages/office/OfficeMapView.jsx'
import OfficeVerification from './pages/office/OfficeVerification.jsx'
import OfficeTransfers from './pages/office/OfficeTransfers.jsx'
import OfficeReports from './pages/office/OfficeReports.jsx'
import OfficeSettings from './pages/office/OfficeSettings.jsx'
import AdminOverview from './pages/admin/AdminOverview.jsx'
import AdminOffices from './pages/admin/AdminOffices.jsx'
import AdminMap from './pages/admin/AdminMap.jsx'
import AdminEscalations from './pages/admin/AdminEscalations.jsx'
import AdminUsers from './pages/admin/AdminUsers.jsx'
import AdminAI from './pages/admin/AdminAI.jsx'
import AdminLogs from './pages/admin/AdminLogs.jsx'
import AdminBroadcasts from './pages/admin/AdminBroadcasts.jsx'
import AdminReports from './pages/admin/AdminReports.jsx'
import AdminSystem from './pages/admin/AdminSystem.jsx'

const citizenLinks = [
  { to: '/citizen/home', label: 'Home' },
  { to: '/citizen/report', label: 'Report issue' },
  { to: '/citizen/reports', label: 'My reports' },
]
const engineerLinks = [
  { to: '/engineer/tasks', label: 'My tasks' },
  { to: '/engineer/completed', label: 'Completed' },
  { to: '/engineer/map', label: 'Map view' },
]
const officeLinks = [
  { to: '/office/dashboard', label: 'Dashboard' },
  { to: '/office/tickets', label: 'Tickets' },
  { to: '/office/map', label: 'Live map' },
  { to: '/office/verification', label: 'Verification' },
  { to: '/office/crews', label: 'Crews' },
  { to: '/office/transfers', label: 'Transfers' },
  { to: '/office/reports', label: 'Reports' },
  { to: '/office/settings', label: 'Settings' },
]
const adminLinks = [
  { to: '/admin/overview', label: 'Overview' },
  { to: '/admin/offices', label: 'Offices' },
  { to: '/admin/map', label: 'Coverage map' },
  { to: '/admin/escalations', label: 'SLA & alerts' },
  { to: '/admin/users', label: 'Users and roles' },
  { to: '/admin/ai', label: 'AI engine' },
  { to: '/admin/logs', label: 'Audit logs' },
  { to: '/admin/broadcasts', label: 'Broadcasts' },
  { to: '/admin/reports', label: 'Reports' },
  { to: '/admin/system', label: 'System' },
]

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }
  static getDerivedStateFromError(error) {
    return { error }
  }
  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 shadow-sm text-center">
            <h2 className="text-lg font-bold text-slate-900">Something went wrong</h2>
            <p className="text-xs text-slate-500 mt-1.5 break-words">
              {this.state.error?.message || 'Unexpected rendering error'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 px-5 py-2.5 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white text-sm font-semibold transition-colors"
            >
              Reload page
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// Replace each PageStub with a real page component as you build it.
export default function App() {
  return (
    <AppErrorBoundary>
    <Routes>
      <Route path="/" element={<PublicDashboard />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />

      <Route element={<ProtectedRoute role="citizen" />}>
        <Route element={<TopNavLayout links={citizenLinks} />}>
          <Route path="/citizen/home" element={<CitizenHome />} />
          <Route path="/citizen/report" element={<ReportIssue />} />
          <Route path="/citizen/reports" element={<MyReports />} />
          <Route path="/citizen/account" element={<AccountPage />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute role="engineer" />}>
        <Route element={<TopNavLayout links={engineerLinks} />}>
          <Route path="/engineer/tasks" element={<MyTasks />} />
          <Route path="/engineer/tasks/:id" element={<TaskDetail />} />
          <Route path="/engineer/completed" element={<CompletedTasks />} />
          <Route path="/engineer/map" element={<EngineerMapView />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute role="office" />}>
        <Route element={<SidebarLayout links={officeLinks} title="Office admin" />}>
          <Route path="/office/dashboard" element={<OfficeDashboard />} />
          <Route path="/office/tickets" element={<OfficeTickets />} />
          <Route path="/office/tickets/:id" element={<OfficeTicketDetail />} />
          <Route path="/office/map" element={<OfficeMapView />} />
          <Route path="/office/verification" element={<OfficeVerification />} />
          <Route path="/office/crews" element={<OfficeCrews />} />
          <Route path="/office/transfers" element={<OfficeTransfers />} />
          <Route path="/office/reports" element={<OfficeReports />} />
          <Route path="/office/settings" element={<OfficeSettings />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute role="admin" />}>
        <Route element={<SidebarLayout links={adminLinks} dark title="Super admin" />}>
          <Route path="/admin/overview" element={<AdminOverview />} />
          <Route path="/admin/offices" element={<AdminOffices />} />
          <Route path="/admin/map" element={<AdminMap />} />
          <Route path="/admin/escalations" element={<AdminEscalations />} />
          <Route path="/admin/users" element={<AdminUsers />} />
          <Route path="/admin/ai" element={<AdminAI />} />
          <Route path="/admin/logs" element={<AdminLogs />} />
          <Route path="/admin/broadcasts" element={<AdminBroadcasts />} />
          <Route path="/admin/reports" element={<AdminReports />} />
          <Route path="/admin/system" element={<AdminSystem />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </AppErrorBoundary>
  )
}
