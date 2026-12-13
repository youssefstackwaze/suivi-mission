import { createBrowserRouter, RouterProvider } from 'react-router'
import { PasswordGate } from './auth/PasswordGate'
import { RequireAuth } from './auth/RequireAuth'
import { Layout } from './components/Layout'
import { Empty } from './components/QueryStates'
import { ChangePasswordPage } from './pages/ChangePasswordPage'
import { DashboardPage } from './pages/DashboardPage'
import { LoginPage } from './pages/LoginPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { RolesPage } from './pages/RolesPage'
import { TeamPage } from './pages/TeamPage'
import { TicketDetailPage } from './pages/TicketDetailPage'
import { TicketFormPage } from './pages/TicketFormPage'
import { TicketsPage } from './pages/TicketsPage'

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  // Public: new members land here from the welcome email to set their password.
  { path: '/reset-password', element: <ResetPasswordPage /> },
  {
    // Everything below requires a valid session.
    element: <RequireAuth />,
    children: [
      // Outside the password gate, so a pending-change user can actually change it.
      { path: '/change-password', element: <ChangePasswordPage /> },
      {
        element: <PasswordGate />,
        children: [
          {
            path: '/',
            element: <Layout />,
            children: [
              { index: true, element: <DashboardPage /> },
              { path: 'tickets', element: <TicketsPage /> },
              { path: 'tickets/nouveau', element: <TicketFormPage /> },
              { path: 'tickets/:id', element: <TicketDetailPage /> },
              { path: 'tickets/:id/modifier', element: <TicketFormPage /> },
              { path: 'equipe', element: <TeamPage /> },
              { path: 'roles-metier', element: <RolesPage /> },
              { path: '*', element: <Empty>Page introuvable.</Empty> },
            ],
          },
        ],
      },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}
