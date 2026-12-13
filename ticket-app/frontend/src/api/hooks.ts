// TanStack Query hooks. The Bearer token identifies the user to the backend; we still put
// the current user id in every query key so data refetches cleanly across accounts.

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/AuthContext'
import { api } from './client'
import type {
  BusinessRoleInput,
  ChangePasswordInput,
  CreateTicketInput,
  CreateUserInput,
  TicketListQuery,
  UpdateTicketInput,
} from './types'

/** Current user id, for scoping query keys. Protected pages only render once authenticated. */
function useUserId(): string {
  const { user } = useAuth()
  if (!user) throw new Error('No authenticated user')
  return user.id
}

/** The current user comes straight from the auth context (loaded at login / on reload). */
export function useMe() {
  const { user } = useAuth()
  return { data: user }
}

export function useTickets(query: TicketListQuery) {
  const userId = useUserId()
  return useQuery({
    queryKey: ['tickets', userId, query],
    queryFn: () => api.tickets(query),
    placeholderData: keepPreviousData, // no flicker when paging/filtering
  })
}

export function useTicket(id: string) {
  const userId = useUserId()
  return useQuery({ queryKey: ['ticket', userId, id], queryFn: () => api.ticket(id) })
}

export function useTeam(id: string | undefined) {
  const userId = useUserId()
  return useQuery({
    queryKey: ['team', userId, id],
    queryFn: () => api.team(id!),
    enabled: !!id,
  })
}

export function useTeamMembers(id: string | undefined) {
  const userId = useUserId()
  return useQuery({
    queryKey: ['team-members', userId, id],
    queryFn: () => api.teamMembers(id!),
    enabled: !!id,
  })
}

export function useDashboard() {
  const userId = useUserId()
  return useQuery({ queryKey: ['dashboard', userId], queryFn: () => api.dashboard() })
}

// ---------- auth ----------

export function useChangePassword() {
  const { setUser } = useAuth()
  return useMutation({
    mutationFn: (input: ChangePasswordInput) => api.changePassword(input),
    // The backend returns the updated user (must_change_password = false): refresh the
    // context so PasswordGate lets us through.
    onSuccess: (updated) => setUser(updated),
  })
}

export function useLogout() {
  return useAuth().logout
}

// ---------- business roles (rôle métier catalogue) ----------

/** The current user's team catalogue (feeds the member-creation dropdown). */
export function useBusinessRoles() {
  const userId = useUserId()
  return useQuery({ queryKey: ['business-roles', userId], queryFn: () => api.businessRoles() })
}

function useInvalidateBusinessRoles() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: ['business-roles'] })
}

export function useCreateBusinessRole() {
  const invalidate = useInvalidateBusinessRoles()
  return useMutation({
    mutationFn: (input: BusinessRoleInput) => api.createBusinessRole(input),
    onSuccess: invalidate,
  })
}

export function useUpdateBusinessRole() {
  const invalidate = useInvalidateBusinessRoles()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: BusinessRoleInput }) =>
      api.updateBusinessRole(id, input),
    onSuccess: invalidate,
  })
}

export function useDeleteBusinessRole() {
  const invalidate = useInvalidateBusinessRoles()
  return useMutation({
    mutationFn: (id: string) => api.deleteBusinessRole(id),
    onSuccess: invalidate,
  })
}

/** Admin creates a member of their team. Refreshes the team card + member list on success. */
export function useCreateMember() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateUserInput) => api.createUser(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team'] })
      queryClient.invalidateQueries({ queryKey: ['team-members'] })
    },
  })
}

// ---------- writes ----------
// After any write, lists, the ticket itself and the dashboard are refetched.

function useInvalidateTickets() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all(
      ['tickets', 'ticket', 'dashboard'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
    )
}

export function useCreateTicket() {
  const invalidate = useInvalidateTickets()
  return useMutation({
    mutationFn: (input: CreateTicketInput) => api.createTicket(input),
    onSuccess: invalidate,
  })
}

export function useUpdateTicket(id: string) {
  const invalidate = useInvalidateTickets()
  return useMutation({
    mutationFn: (input: UpdateTicketInput) => api.updateTicket(id, input),
    onSuccess: invalidate,
  })
}

export function useDeleteTicket(id: string) {
  const userId = useUserId()
  const queryClient = useQueryClient()
  const invalidate = useInvalidateTickets()
  return useMutation({
    mutationFn: () => api.deleteTicket(id),
    onSuccess: async () => {
      // The detail query would 404 if refetched: drop it instead.
      queryClient.removeQueries({ queryKey: ['ticket', userId, id] })
      await invalidate()
    },
  })
}
