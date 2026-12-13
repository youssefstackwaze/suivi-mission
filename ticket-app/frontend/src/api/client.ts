import { getToken, setToken } from '../auth/session'
import type {
  BusinessRole,
  BusinessRoleInput,
  ChangePasswordInput,
  CreateTicketInput,
  CreateUserInput,
  CreateUserResponse,
  DashboardStats,
  LoginInput,
  LoginResponse,
  Me,
  Page,
  ResetPasswordInput,
  ResetTokenInfo,
  Team,
  Ticket,
  TicketListQuery,
  UpdateTicketInput,
  User,
} from './types'

export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'

async function request<T>(path: string, method: Method = 'GET', body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  const token = getToken()
  if (token) headers['Authorization'] = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const res = await fetch(`/api/v1${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  // Sliding session: the server returns a fresh token when the current one is aging. Store it,
  // so an actively-used session keeps renewing itself and never hits the expiry.
  const refreshed = res.headers.get('x-refreshed-token')
  if (refreshed) setToken(refreshed)
  if (!res.ok) {
    let code = 'http_error'
    let message = `Erreur ${res.status}`
    try {
      const errBody = (await res.json()) as { error: { code: string; message: string } }
      code = errBody.error.code
      message = errBody.error.message
    } catch {
      // non-JSON error body (e.g. backend down, proxy error)
    }
    throw new ApiError(res.status, code, message)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

function toQueryString(query: TicketListQuery): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '' && value !== false) params.set(key, String(value))
  }
  const s = params.toString()
  return s ? `?${s}` : ''
}

export const api = {
  // auth
  login: (input: LoginInput) => request<LoginResponse>('/auth/login', 'POST', input),
  me: () => request<Me>('/auth/me'),
  changePassword: (input: ChangePasswordInput) => request<Me>('/auth/change-password', 'POST', input),
  logout: () => request<void>('/auth/logout', 'POST'),
  // Public: validate an activation/reset link, then set the password with it.
  checkResetToken: (token: string) =>
    request<ResetTokenInfo>(`/auth/reset-password?token=${encodeURIComponent(token)}`),
  resetPassword: (input: ResetPasswordInput) => request<void>('/auth/reset-password', 'POST', input),

  // user management (admin)
  createUser: (input: CreateUserInput) => request<CreateUserResponse>('/users', 'POST', input),

  // business-role catalogue (per team): list for members, write for admins
  businessRoles: () => request<BusinessRole[]>('/business-roles'),
  createBusinessRole: (input: BusinessRoleInput) => request<BusinessRole>('/business-roles', 'POST', input),
  updateBusinessRole: (id: string, input: BusinessRoleInput) =>
    request<BusinessRole>(`/business-roles/${id}`, 'PATCH', input),
  deleteBusinessRole: (id: string) => request<void>(`/business-roles/${id}`, 'DELETE'),

  // data (the Bearer token identifies the current user)
  tickets: (query: TicketListQuery) => request<Page<Ticket>>(`/tickets${toQueryString(query)}`),
  ticket: (id: string) => request<Ticket>(`/tickets/${id}`),
  team: (id: string) => request<Team>(`/teams/${id}`),
  teamMembers: (id: string) => request<User[]>(`/teams/${id}/members`),
  dashboard: () => request<DashboardStats>('/dashboard/stats'),

  createTicket: (input: CreateTicketInput) => request<Ticket>('/tickets', 'POST', input),
  updateTicket: (id: string, input: UpdateTicketInput) => request<Ticket>(`/tickets/${id}`, 'PATCH', input),
  deleteTicket: (id: string) => request<void>(`/tickets/${id}`, 'DELETE'),
}
