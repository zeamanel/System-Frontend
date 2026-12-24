import { useRenewDocument } from '../../hooks/use-reminders'
import { useI18n } from '../../i18n'
import { useToast } from '../ui'

/** Copies a document for its renewal and hands the copy to `onOpen`, saying what to change in it. */
export function useRenew(onOpen: (documentId: string) => void): {
  renew: (document: { id: string; title: string }) => Promise<void>
  pending: boolean
} {
  const { t } = useI18n()
  const toast = useToast()
  const mutation = useRenewDocument()
  const renew = async (document: { id: string; title: string }): Promise<void> => {
    try {
      const copy = await mutation.mutateAsync(document)
      toast.push(t('reminder.renewed'), { variant: 'success' })
      onOpen(copy.id)
    } catch {
      toast.push(t('reminder.renewFailed'), { variant: 'error' })
    }
  }
  return { renew, pending: mutation.isPending }
}
