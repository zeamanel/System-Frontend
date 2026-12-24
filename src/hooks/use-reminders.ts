import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useI18n } from '../i18n'
import { queryKeys } from '../lib/query-keys'
import { listReminders, removeReminder, saveReminder, type DocumentReminder } from '../lib/reminders/client'
import { getRepositories } from '../lib/repositories'

export function useReminders() {
  return useQuery({ queryKey: queryKeys.documents.reminders, queryFn: listReminders })
}

/** The end dates of the person's documents, by document. */
export function useEndDates(): Map<string, string> {
  const { data } = useReminders()
  return useMemo(() => new Map(data?.map(({ documentId, endsOn }) => [documentId, endsOn])), [data])
}

/** One document's end date, or null (also while loading, or when it could not be read). */
export function useDocumentReminder(documentId: string): DocumentReminder | null {
  return useReminders().data?.find((reminder) => reminder.documentId === documentId) ?? null
}

/** Saves the end date, or removes it (`null`). */
export function useSetReminder(documentId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { endsOn: string; daysBefore: number[] } | null): Promise<{ nextOn: string | null }> => {
      if (input) return saveReminder(documentId, input)
      await removeReminder(documentId)
      return { nextOn: null }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.documents.reminders }),
  })
}

const MAX_TITLE = 200

/** Copies a document to write its renewal: the old one stays as it is. */
export function useRenewDocument() {
  const queryClient = useQueryClient()
  const { t } = useI18n()
  return useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) => {
      // "Shop rental (renewal)" renewed again keeps its name.
      const suffix = t('reminder.renewTitle', { title: '' })
      const name = title.endsWith(suffix) ? title : `${title.slice(0, MAX_TITLE - suffix.length)}${suffix}`
      return getRepositories().documents.duplicate(id, name)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.documents.all })
    },
  })
}
