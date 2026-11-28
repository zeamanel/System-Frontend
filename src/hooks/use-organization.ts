import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getRepositories } from '../lib/repositories'
import type { OrganizationMember, OrganizationProfile, OrganizationRole } from '../lib/repositories'
import { queryKeys } from '../lib/query-keys'

export function useOrganization() {
  return useQuery({
    queryKey: queryKeys.organization.all,
    queryFn: () => getRepositories().organization.get(),
  })
}

export function useUpdateOrganization() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (profile: OrganizationProfile) =>
      getRepositories().organization.update(profile),
    onSuccess: (profile) => {
      queryClient.setQueryData(queryKeys.organization.all, profile)
      void queryClient.invalidateQueries({ queryKey: queryKeys.organization.members })
    },
  })
}

/** Members, or null where members are not available (demo mode / no organization). */
export function useOrganizationMembers(enabled = true) {
  return useQuery({
    queryKey: queryKeys.organization.members,
    queryFn: () => getRepositories().organization.listMembers(),
    enabled,
  })
}

/** Pending invitations the organization sent, or null where not available (demo mode). */
export function useOrganizationInvitations(enabled = true) {
  return useQuery({
    queryKey: queryKeys.organization.invitations,
    queryFn: () => getRepositories().organization.listInvitations(),
    enabled,
  })
}

/** Invitations to the signed-in person's own address. */
export function useMyInvitations(enabled = true) {
  return useQuery({
    queryKey: queryKeys.myInvitations,
    queryFn: () => getRepositories().organization.myInvitations(),
    enabled,
  })
}

/** Accepting joins the organization (and makes it the active one), so everything organization-shaped reloads. */
export function useAnswerInvitation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, answer }: { id: string; answer: 'accept' | 'decline' }) =>
      getRepositories().organization.answerInvitation(id, answer),
    // Accept resolves once the new organization has loaded, so the page shows it straight away.
    onSuccess: (_result, { answer }) =>
      answer === 'accept'
        ? queryClient.invalidateQueries()
        : queryClient.invalidateQueries({ queryKey: queryKeys.myInvitations }),
  })
}

type MemberAction =
  | { kind: 'add'; email: string; role: 'admin' | 'member' }
  | { kind: 'role'; userId: string; role: OrganizationRole }
  | { kind: 'remove'; userId: string }
  | { kind: 'revoke'; invitationId: string }

export function useOrganizationMemberAction() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (action: MemberAction): Promise<OrganizationMember[] | null> => {
      const repo = getRepositories().organization
      if (action.kind === 'add') return repo.addMember(action.email, action.role)
      if (action.kind === 'role') return repo.setMemberRole(action.userId, action.role)
      if (action.kind === 'revoke') {
        await repo.revokeInvitation(action.invitationId)
        return null
      }
      await repo.removeMember(action.userId)
      return null
    },
    onSuccess: (members, action) => {
      if (action.kind === 'add' || action.kind === 'revoke') {
        void queryClient.invalidateQueries({ queryKey: queryKeys.organization.invitations })
        if (action.kind === 'revoke') return
      }
      if (members) queryClient.setQueryData(queryKeys.organization.members, members)
      else void queryClient.invalidateQueries({ queryKey: queryKeys.organization.all })
      void queryClient.invalidateQueries({ queryKey: queryKeys.organization.members })
    },
  })
}
