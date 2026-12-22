import { useEffect } from 'react'
import { useLocaleStore } from '@/shared/lib/i18n/store'
import { pageMeta, type PageKey } from './pageMeta'

function show(page: PageKey, lang: 'ru' | 'en') {
  const { title, description } = pageMeta[page][lang]
  document.title = title
  document.querySelector('meta[name="description"]')?.setAttribute('content', description)
}

/** The title and description of a page, in the language of the interface (English unless it is Russian). */
export function useDocumentMeta(page: PageKey) {
  const lang = useLocaleStore(state => state.locale) === 'ru' ? 'ru' : 'en'
  useEffect(() => {
    show(page, lang)
    // A practice and its results have no title of their own.
    return () => show('home', lang)
  }, [page, lang])
}
