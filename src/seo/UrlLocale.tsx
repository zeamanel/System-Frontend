import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useI18n } from '../i18n'
import { DEFAULT_LOCALE } from '../i18n/locales'
import { localizedPath, splitLocale } from './site'

/**
 * On public pages the address says the language (/am/faq is Amharic). When the
 * reader's language differs (they chose another one, or came to /faq with
 * Amharic set), the page moves to that language's address, so what is shown
 * and the address always agree.
 */
export function UrlLocale({ children }: { children: ReactNode }) {
  const { locale } = useI18n()
  const { pathname, search, hash } = useLocation()
  const navigate = useNavigate()
  const { locale: urlLocale, path } = splitLocale(pathname)
  const addressLocale = urlLocale ?? DEFAULT_LOCALE

  useEffect(() => {
    if (locale !== addressLocale) navigate(`${localizedPath(path, locale)}${search}${hash}`, { replace: true })
  }, [locale, addressLocale, path, search, hash, navigate])

  return <>{children}</>
}
