'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import useSWR from 'swr'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft, ArrowRight, ArrowUp, Bookmark, BookOpen, Check, ChevronDown, Copy, Download, Globe2, Headphones,
  Heart, Languages, LogIn, Maximize2, Moon, Play, Search, Settings2, Share2, Sparkles, Sun, X,
} from 'lucide-react'
import { useSession } from '@/lib/auth-client'
import QuranActivityChart from '@/components/quran/activity-chart'
import QuranKhatmaGroups from '@/components/quran/quran-khatma-groups'
import QuranStudyLibrary from '@/components/quran/quran-study-library'
import { isQuranLocale, quranCopy, quranExtraCopy, quranLocales, type QuranLocale } from '@/lib/quran/i18n'
import { quranReciters, quranTafsirs, quranTranslations } from '@/lib/quran/catalog'
import { useQuranPlayer, type QuranTrack } from '@/components/quran/quran-player'

type SurahInfo = {
  number: number
  name: string
  englishName: string
  englishNameTranslation: string
  numberOfAyahs: number
  revelationType: string
}

type Ayah = {
  number: number
  numberInSurah: number
  text: string
  juz?: number
  page?: number
  sajda?: boolean | { id: number }
  hizbQuarter?: number
  audio?: string
  surah?: SurahInfo
}

type SurahData = SurahInfo & { ayahs: Ayah[]; edition?: { identifier: string; name: string; englishName: string; language?: string } }
type PageData = { number: number; ayahs: (Ayah & { surah: SurahInfo })[] }
type DailyAyah = Ayah & { surah: SurahInfo; translation: string; translationSource: string }
type SearchResult = { number: number; numberInSurah: number; text: string; surah: SurahInfo }
type QuranDivision = {
  number: number
  absoluteStart: number
  absoluteEnd: number
  start: { surah: number; ayah: number; surahName: string; englishName: string }
  end: { surah: number; ayah: number; surahName: string; englishName: string }
  startPage: number
  endPage: number
  pageCount: number
}
type QuranStructure = { juzs: QuranDivision[]; hizbs: QuranDivision[]; quarters: QuranDivision[]; totalPages: number; totalAyahs: number }
type QuranAccount = {
  bookmarks: { id: string; surahNumber: number; ayahNumber: number; note: string | null; collection: string; createdAt: string }[]
  reflections: { id: string; surahNumber: number; ayahNumber: number | null; title: string; body: string; createdAt: string; updatedAt: string }[]
  progress: { surahNumber: number; ayahNumber: number; updatedAt: string } | null
  memorization: { id: string; surahNumber: number; startAyah: number; endAyah: number; mastery: number; status: string; updatedAt: string }[]
  khatmas: { id: string; name: string; startDate: string; targetDate: string; currentPage: number; completedAt: string | null; createdAt: string }[]
  activity: { activityDate: string; pagesRead: number; ayahsRead: number; listeningSeconds: number }[]
  settings: { translationEdition: string; tafsirEdition: string; reciter: string; dailyPageGoal: number; fontScale: number; lineSpacing: number; fontFamily: string; reminderEnabled: boolean; reminderTime: string | null } | null
}

type QuranExperienceProps = {
  initialLocale: QuranLocale
  initialTheme: 'light' | 'dark'
  initialSurah: number
  initialAyah: number | null
}

const quranCacheName = 'basseera-quran-public-v1'

const fetcher = async (url: string) => {
  const cacheable = url.startsWith('/api/quran/') && !url.startsWith('/api/quran/account')
  const cacheKey = typeof window === 'undefined' ? null : new Request(new URL(url, window.location.origin))
  try {
    const response = await fetch(url)
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}))
      throw new Error(payload.error || 'Unable to load Quran data.')
    }
    if (cacheable && cacheKey && 'caches' in window) {
      try {
        const cache = await window.caches.open(quranCacheName)
        await cache.put(cacheKey, response.clone())
      } catch {
        // The public network response remains usable when browser offline storage is unavailable.
      }
    }
    return await response.json()
  } catch (error) {
    if (cacheable && cacheKey && typeof window !== 'undefined' && 'caches' in window) {
      try {
        const cached = await window.caches.match(cacheKey)
        if (cached) return cached.json()
      } catch {
        // Keep the original network error if cache lookup is unavailable.
      }
    }
    throw error
  }
}

const normalize = (value: string) => value.normalize('NFKD').replace(/[\u064B-\u065F\u0670\u0640]/g, '').toLocaleLowerCase()
const localDateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const toLocalDateInput = (date: Date) => localDateKey(date)

const topicReferences = [
  { title: 'الصبر', surah: 2, ayah: 153 }, { title: 'الشكر', surah: 14, ayah: 7 },
  { title: 'الرحمة والتوبة', surah: 39, ayah: 53 }, { title: 'الرزق', surah: 51, ayah: 58 },
  { title: 'الدعاء', surah: 2, ayah: 186 }, { title: 'الجنة', surah: 3, ayah: 133 },
  { title: 'يوم القيامة', surah: 99, ayah: 1 }, { title: 'الأخلاق', surah: 68, ayah: 4 },
  { title: 'بر الوالدين', surah: 17, ayah: 23 }, { title: 'الصلاة', surah: 2, ayah: 238 },
  { title: 'الصيام', surah: 2, ayah: 183 }, { title: 'الحج', surah: 3, ayah: 97 },
  { title: 'الصدقة', surah: 2, ayah: 261 }, { title: 'العلم', surah: 20, ayah: 114 },
  { title: 'التفكر', surah: 3, ayah: 190 }, { title: 'التوكل', surah: 3, ayah: 159 },
  { title: 'العدل', surah: 4, ayah: 135 }, { title: 'الأمانة', surah: 4, ayah: 58 },
  { title: 'الإيمان', surah: 2, ayah: 285 }, { title: 'التوحيد', surah: 112, ayah: 1 },
  { title: 'الأنبياء', surah: 21, ayah: 25 },
]

const quranStudies = [
  'نزول الوحي', 'جمع القرآن الكريم', 'المكي والمدني', 'أسباب النزول', 'أسماء السور',
  'الرسم العثماني', 'القراءات والروايات', 'علامات الوقف والابتداء', 'أحكام التجويد',
  'مخارج الحروف وصفاتها', 'المدود والقلقلة', 'مواضع سجود التلاوة',
]

export default function QuranExperience({ initialLocale, initialTheme, initialSurah, initialAyah }: QuranExperienceProps) {
  const router = useRouter()
  const { data: sessionData } = useSession()
  const user = sessionData?.user
  const { playQueue, currentTrack } = useQuranPlayer()
  const [locale, setLocale] = useState<QuranLocale>(initialLocale)
  const [theme, setTheme] = useState(initialTheme)
  const localeInfo = quranLocales.find(item => item.code === locale) ?? quranLocales[0]
  const copy = quranCopy[locale]
  const extraCopy = quranExtraCopy[locale]
  const direction = localeInfo.direction
  const numberFormat = useMemo(() => new Intl.NumberFormat(locale), [locale])
  const [surahNumber, setSurahNumber] = useState(initialSurah)
  const [pageMode, setPageMode] = useState(false)
  const [pageNumber, setPageNumber] = useState(1)
  const [translationEdition, setTranslationEdition] = useState<string>(localeInfo.translation)
  const [tafsirEdition, setTafsirEdition] = useState('ar.muyassar')
  const [reciter, setReciter] = useState('ar.alafasy')
  const [fontScale, setFontScale] = useState(100)
  const [lineSpacing, setLineSpacing] = useState(200)
  const [fontFamily, setFontFamily] = useState<'amiri' | 'naskh'>('amiri')
  const [dailyPageGoal, setDailyPageGoal] = useState(20)
  const [reminderEnabled, setReminderEnabled] = useState(false)
  const [reminderTime, setReminderTime] = useState('20:00')
  const [showTranslation, setShowTranslation] = useState(initialLocale !== 'ar')
  const [focusMode, setFocusMode] = useState(false)
  const [bookmarkNote, setBookmarkNote] = useState('')
  const [bookmarkCollection, setBookmarkCollection] = useState('المفضلة')
  const [bookmarkFilter, setBookmarkFilter] = useState('all')
  const [reflectionTitle, setReflectionTitle] = useState('')
  const [reflectionBody, setReflectionBody] = useState('')
  const [editingReflectionId, setEditingReflectionId] = useState<string | null>(null)
  const [searchText, setSearchText] = useState('')
  const [searchEdition, setSearchEdition] = useState('quran-uthmani')
  const [surahFilter, setSurahFilter] = useState('')
  const [surahSort, setSurahSort] = useState<'order' | 'name'>('order')
  const [divisionMode, setDivisionMode] = useState<'juzs' | 'hizbs' | 'quarters'>('juzs')
  const [selectedAyah, setSelectedAyah] = useState<Ayah | null>(null)
  const [pendingAyah, setPendingAyah] = useState<{ surahNumber: number; ayahNumber: number } | null>(initialAyah ? { surahNumber: initialSurah, ayahNumber: initialAyah } : null)
  const [audioRequest, setAudioRequest] = useState<{ surahNumber: number; ayahNumber: number } | null>(null)
  const [memoryStart, setMemoryStart] = useState(1)
  const [memoryEnd, setMemoryEnd] = useState(1)
  const [khatmaDays, setKhatmaDays] = useState(30)
  const [khatmaName, setKhatmaName] = useState('ختمتي الجديدة')
  const [isCreatingKhatma, setIsCreatingKhatma] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [toast, setToast] = useState('')
  const toastTimer = useRef<number | null>(null)
  const progressTimer = useRef<number | null>(null)
  const settingsApplied = useRef(false)
  const reminderTimer = useRef<number | null>(null)
  const reminderNotifiedDate = useRef('')

  const { data: surahs, error: surahsError } = useSWR<SurahInfo[]>('/api/quran/surahs', fetcher)
  const { data: structure } = useSWR<QuranStructure>('/api/quran/structure', fetcher)
  const { data: dailyAyah } = useSWR<DailyAyah>(`/api/quran/daily?edition=${translationEdition}`, fetcher)
  const { data: surah, error: surahError } = useSWR<SurahData>(`/api/quran/${surahNumber}`, fetcher)
  const { data: translation } = useSWR<SurahData>(showTranslation ? `/api/quran/${surahNumber}?edition=${translationEdition}` : null, fetcher)
  const pageKey = pageMode ? `/api/quran/page/${pageNumber}` : null
  const translatedPageKey = pageMode && showTranslation ? `/api/quran/page/${pageNumber}?edition=${translationEdition}` : null
  const { data: readerPage, error: readerPageError } = useSWR<PageData>(pageKey, fetcher)
  const { data: translatedPage } = useSWR<PageData>(translatedPageKey, fetcher)
  const audioKey = audioRequest ? `/api/quran/${audioRequest.surahNumber}?edition=${reciter}` : null
  const { data: audioSurah } = useSWR<SurahData>(audioKey, fetcher)
  const tafsirKey = selectedAyah ? `/api/tafsir/${selectedAyah.number}?edition=${tafsirEdition}` : null
  const { data: tafsir, isLoading: tafsirLoading } = useSWR<{ text: string; source: string; sourceUrl: string; isExcerpt?: boolean }>(tafsirKey, fetcher)
  const searchKey = searchText.trim().length >= 2 ? `/api/quran/search?q=${encodeURIComponent(searchText.trim())}&edition=${searchEdition}&surah=${surahNumber}` : null
  const { data: searchResults, error: searchError } = useSWR<SearchResult[]>(searchKey, fetcher)
  const { data: account, error: accountError, mutate: mutateAccount } = useSWR<QuranAccount>(user ? '/api/quran/account' : null, fetcher)
  const { data: favoritesData, mutate: mutateFavorites } = useSWR<{ items: { itemType: string; itemKey: string }[] }>(user ? '/api/favorites' : null, fetcher)
  const favoriteSurahs = favoritesData?.items.filter(item => item.itemType === 'surah') ?? []
  const isCurrentSurahFavorite = favoriteSurahs.some(item => item.itemKey === String(surahNumber))

  const notify = useCallback((message: string) => {
    setToast(message)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 2800)
  }, [])

  const saveReadingPosition = (targetSurah: number, targetAyah: number) => {
    document.cookie = `basseera-quran-position=${targetSurah}:${targetAyah}; Path=/; Max-Age=31536000; SameSite=Lax`
    if (!user) return
    if (progressTimer.current) window.clearTimeout(progressTimer.current)
    progressTimer.current = window.setTimeout(() => {
      void fetch('/api/quran/account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'progress', surahNumber: targetSurah, ayahNumber: targetAyah }),
      }).then(response => {
        if (response.ok) void mutateAccount()
      }).catch(() => undefined)
    }, 500)
  }

  const selectAyah = (ayah: Ayah, targetSurah = ayah.surah?.number ?? surahNumber) => {
    setSelectedAyah(ayah)
    setSurahNumber(targetSurah)
    if (ayah.page) setPageNumber(ayah.page)
    const saved = account?.bookmarks.find(item => item.surahNumber === targetSurah && item.ayahNumber === ayah.numberInSurah)
    setBookmarkNote(saved?.note ?? '')
    setBookmarkCollection(saved?.collection ?? 'المفضلة')
    saveReadingPosition(targetSurah, ayah.numberInSurah)
  }

  useEffect(() => {
    document.documentElement.lang = locale
    document.documentElement.dir = direction
    document.cookie = `basseera-quran-language=${locale}; Path=/; Max-Age=31536000; SameSite=Lax`
  }, [locale, direction])

  useEffect(() => {
    if (!account?.settings || settingsApplied.current) return
    const saved = account.settings
    setTranslationEdition(saved.translationEdition)
    setTafsirEdition(saved.tafsirEdition)
    setReciter(saved.reciter)
    setDailyPageGoal(saved.dailyPageGoal)
    setFontScale(saved.fontScale)
    setLineSpacing(saved.lineSpacing)
    setFontFamily(saved.fontFamily === 'naskh' ? 'naskh' : 'amiri')
    setReminderEnabled(saved.reminderEnabled ?? false)
    setReminderTime(saved.reminderTime ?? '20:00')
    settingsApplied.current = true
  }, [account?.settings])

  const userId = user?.id
  useEffect(() => {
    if (!reminderEnabled || !userId) return
    const checkReminder = () => {
      const now = new Date()
      const currentMinutes = now.getHours() * 60 + now.getMinutes()
      const [hours, minutes] = reminderTime.split(':').map(Number)
      const today = localDateKey(now)
      if (currentMinutes < hours * 60 + minutes || reminderNotifiedDate.current === today) return
      const message = locale === 'ar' ? 'حان موعد وردك اليومي من القرآن الكريم.' : 'It is time for your daily Quran reading.'
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(locale === 'ar' ? 'موعد وردك اليومي' : 'Daily Quran reminder', { body: message })
      } else {
        notify(message)
      }
      reminderNotifiedDate.current = today
    }
    checkReminder()
    reminderTimer.current = window.setInterval(checkReminder, 60_000)
    return () => {
      if (reminderTimer.current !== null) window.clearInterval(reminderTimer.current)
      reminderTimer.current = null
    }
  }, [reminderEnabled, reminderTime, userId, locale, notify])

  useEffect(() => {
    if (!pendingAyah || surah?.number !== pendingAyah.surahNumber) return
    const ayah = surah.ayahs.find(item => item.numberInSurah === pendingAyah.ayahNumber)
    if (ayah) selectAyah(ayah, pendingAyah.surahNumber)
    setPendingAyah(null)
    document.getElementById('quran-reader')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [pendingAyah, surah])

  useEffect(() => {
    if (!pageMode || !readerPage?.ayahs[0]) return
    const firstAyah = readerPage.ayahs[0]
    setPageNumber(readerPage.number)
    if (firstAyah.surah.number !== surahNumber) setSurahNumber(firstAyah.surah.number)
    saveReadingPosition(firstAyah.surah.number, firstAyah.numberInSurah)
  }, [pageMode, readerPage])

  useEffect(() => {
    if (!audioRequest || audioSurah?.number !== audioRequest.surahNumber) return
    const tracks: QuranTrack[] = audioSurah.ayahs.flatMap(ayah => typeof ayah.audio === 'string' ? [{
      url: ayah.audio,
      surahNumber: audioSurah.number,
      surahName: audioSurah.name,
      ayahNumber: ayah.numberInSurah,
      reciterName: quranReciters.find(item => item.identifier === reciter)?.name ?? reciter,
    }] : [])
    const startingIndex = tracks.findIndex(track => track.ayahNumber === audioRequest.ayahNumber)
    if (tracks.length) playQueue(tracks, Math.max(startingIndex, 0))
    else notify('Audio is unavailable for this reciter and surah.')
    setAudioRequest(null)
  }, [audioRequest, audioSurah, notify, playQueue, reciter])

  const filteredSurahs = useMemo(() => {
    const query = normalize(surahFilter.trim())
    const matches = (surahs ?? []).filter(item => !query || normalize(`${item.name} ${item.englishName} ${item.englishNameTranslation} ${item.number}`).includes(query))
    return [...matches].sort((a, b) => surahSort === 'order' ? a.number - b.number : localeInfo.direction === 'rtl' ? a.name.localeCompare(b.name, locale) : a.englishName.localeCompare(b.englishName, locale))
  }, [surahs, surahFilter, surahSort, locale])

  const divisionItems = structure?.[divisionMode] ?? []
  const readerAyahs = pageMode ? readerPage?.ayahs ?? [] : surah?.ayahs ?? []
  const readerTranslationAyahs = pageMode ? translatedPage?.ayahs : translation?.ayahs
  const bookmarkCollections = [...new Set(account?.bookmarks.map(item => item.collection) ?? ['المفضلة'])]
  const filteredBookmarks = account?.bookmarks.filter(item => bookmarkFilter === 'all' || item.collection === bookmarkFilter) ?? []
  const todayKey = localDateKey(new Date())
  const currentPosition = account?.progress
    ? (surahs?.filter(item => item.number < account.progress!.surahNumber).reduce((total, item) => total + item.numberOfAyahs, 0) ?? 0) + account.progress.ayahNumber
    : 0
  const todayActivity = account?.activity.find(item => item.activityDate === todayKey)
  const pagesToday = todayActivity?.pagesRead ?? 0
  const monthlyActivity = account?.activity.filter(item => item.activityDate.startsWith(todayKey.slice(0, 7))) ?? []
  const pagesThisMonth = monthlyActivity.reduce((sum, item) => sum + item.pagesRead, 0)
  const listeningThisMonth = monthlyActivity.reduce((sum, item) => sum + item.listeningSeconds, 0)
  const completedJuzCount = structure?.juzs.filter(item => currentPosition >= item.absoluteEnd).length ?? 0
  const activeKhatma = account?.khatmas.find(item => !item.completedAt) ?? null
  const journeyPages = account?.activity.reduce((sum, item) => sum + item.pagesRead, 0) ?? 0
  const journeyAyahs = account?.activity.reduce((sum, item) => sum + item.ayahsRead, 0) ?? 0
  const memorizedCount = account?.memorization.filter(item => item.status === 'memorized').length ?? 0
  const weekData = useMemo(() => {
    const entries = account?.activity ?? []
    const now = new Date()
    return Array.from({ length: 7 }, (_, index) => {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - index))
      const key = localDateKey(day)
      return {
        day: new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(day),
        pages: entries.find(item => item.activityDate === key)?.pagesRead ?? 0,
      }
    })
  }, [account?.activity, locale])

  const persist = async (body: Record<string, unknown>, method: 'POST' | 'DELETE' = 'POST') => {
    if (!user) {
      notify(copy.signIn)
      router.push('/sign-in?next=%2Fquran')
      return false
    }
    try {
      const response = await fetch('/api/quran/account', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error || 'Unable to save this update.')
      await mutateAccount()
      return true
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to save this update.')
      return false
    }
  }

  const openSurah = (number: number) => {
    setSurahNumber(number)
    setPageMode(false)
    setSelectedAyah(null)
    setPendingAyah(null)
    document.getElementById('quran-reader')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const openPage = (number: number) => {
    const nextPage = Math.min(604, Math.max(1, Math.round(number)))
    setPageNumber(nextPage)
    setPageMode(true)
    setSelectedAyah(null)
    setPendingAyah(null)
    document.getElementById('quran-reader')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const openReference = (number: number, ayahNumber: number) => {
    setSurahNumber(number)
    setPageMode(false)
    setPendingAyah({ surahNumber: number, ayahNumber })
    setSelectedAyah(null)
    saveReadingPosition(number, ayahNumber)
  }

  const handleLocaleChange = (nextValue: string) => {
    if (!isQuranLocale(nextValue)) return
    const nextLocale = quranLocales.find(item => item.code === nextValue)
    setLocale(nextValue)
    if (nextLocale) {
      setTranslationEdition(nextLocale.translation)
      setSearchEdition(nextLocale.translation)
      setShowTranslation(nextValue !== 'ar')
    }
  }

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    document.documentElement.dataset.theme = next
    document.cookie = `basseera-theme=${next}; Path=/; Max-Age=31536000; SameSite=Lax`
  }

  const copyAyah = async (ayah: Ayah, surahName: string, withoutDiacritics = false) => {
    try {
      const text = withoutDiacritics ? ayah.text.replace(/[\u064B-\u065F\u0670\u0640]/g, '') : ayah.text
      await navigator.clipboard.writeText(`${text} — ${surahName} ${ayah.numberInSurah}`)
      notify(copy.copy)
    } catch {
      notify('Clipboard access is unavailable in this browser.')
    }
  }

  const shareAyah = async (ayah: Ayah, surahName: string) => {
    const text = `${ayah.text} — ${surahName} ${ayah.numberInSurah}`
    try {
      if (navigator.share) await navigator.share({ title: copy.title, text })
      else await navigator.clipboard.writeText(text)
      notify(copy.share)
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return
      notify('Unable to share this ayah right now.')
    }
  }

  const toggleBookmark = async (ayah: Ayah, targetSurah = ayah.surah?.number ?? surahNumber) => {
    const existing = account?.bookmarks.find(item => item.surahNumber === targetSurah && item.ayahNumber === ayah.numberInSurah)
    if (existing) {
      const removed = await persist({ type: 'bookmark', id: existing.id }, 'DELETE')
      if (removed) notify(copy.removeBookmark)
      return
    }
    const saved = await persist({ type: 'bookmark', surahNumber: targetSurah, ayahNumber: ayah.numberInSurah })
    if (saved) notify(copy.bookmark)
  }

  const toggleSurahFavorite = async () => {
    if (!user) {
      notify(copy.signIn)
      router.push('/sign-in?next=%2Fquran')
      return
    }
    const method = isCurrentSurahFavorite ? 'DELETE' : 'POST'
    try {
      const response = await fetch('/api/favorites', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ itemType: 'surah', itemKey: String(surahNumber) }) })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error || 'Unable to update favorites.')
      await mutateFavorites()
      notify(method === 'DELETE' ? copy.removeBookmark : copy.bookmark)
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to update favorites.')
    }
  }

  const markRead = async (ayah: Ayah, targetSurah = ayah.surah?.number ?? surahNumber) => {
    const saved = await persist({
      type: 'read',
      surahNumber: targetSurah,
      ayahNumber: ayah.numberInSurah,
      pageNumber: ayah.page,
      activityDate: todayKey,
      khatmaId: activeKhatma?.id,
    })
    if (saved) notify(copy.markRead)
  }

  const markCurrentPage = async () => {
    const currentPage = pageMode ? pageNumber : selectedAyah?.page ?? surah?.ayahs[0]?.page
    if (!currentPage) return notify(copy.noResults)
    const saved = await persist({ type: 'page', pageNumber: currentPage, activityDate: todayKey, khatmaId: activeKhatma?.id })
    if (saved) notify(extraCopy.markPageRead)
  }

  const addMemorization = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const saved = await persist({ type: 'memorization', surahNumber, startAyah: memoryStart, endAyah: memoryEnd, mastery: 0, status: 'learning' })
    if (saved) notify(copy.memorization)
  }

  const updateMemorization = (item: QuranAccount['memorization'][number]) => {
    const mastery = Math.min(100, item.mastery + 25)
    const status = mastery === 100 ? 'memorized' : mastery >= 50 ? 'review' : 'learning'
    void persist({ type: 'memorization', surahNumber: item.surahNumber, startAyah: item.startAyah, endAyah: item.endAyah, mastery, status })
  }

  const createKhatma = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const start = new Date()
    const due = new Date(start)
    due.setDate(due.getDate() + khatmaDays)
    const saved = await persist({
      type: 'khatma',
      name: khatmaName.trim() || copy.khatma,
      startDate: toLocalDateInput(start),
      targetDate: toLocalDateInput(due),
    })
    if (saved) {
      setIsCreatingKhatma(false)
      notify(copy.khatma)
    }
  }

  const submitReflection = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const saved = await persist({
      type: 'reflection',
      id: editingReflectionId ?? undefined,
      surahNumber,
      ayahNumber: selectedAyah?.numberInSurah ?? null,
      title: reflectionTitle,
      body: reflectionBody,
    })
    if (saved) {
      setEditingReflectionId(null)
      setReflectionTitle('')
      setReflectionBody('')
      notify('حُفظت وقفتك التدبرية.')
    }
  }

  const editReflection = (reflection: QuranAccount['reflections'][number]) => {
    setEditingReflectionId(reflection.id)
    setReflectionTitle(reflection.title)
    setReflectionBody(reflection.body)
    openReference(reflection.surahNumber, reflection.ayahNumber ?? 1)
  }

  const saveAyahNote = async () => {
    if (!selectedAyah) return
    const saved = await persist({
      type: 'bookmark',
      surahNumber: selectedAyah.surah?.number ?? surahNumber,
      ayahNumber: selectedAyah.numberInSurah,
      note: bookmarkNote,
      collection: bookmarkCollection,
    })
    if (saved) notify('حُفظت الملاحظة في مجموعتك.')
  }

  const downloadForOffline = async () => {
    if (!('caches' in window)) return notify('ميزة القراءة دون اتصال غير متاحة في هذا المتصفح.')
    const urls = pageMode
      ? [`/api/quran/page/${pageNumber}`, ...(showTranslation ? [`/api/quran/page/${pageNumber}?edition=${translationEdition}`] : [])]
      : [`/api/quran/${surahNumber}`, ...(showTranslation ? [`/api/quran/${surahNumber}?edition=${translationEdition}`] : [])]
    try {
      const cache = await window.caches.open(quranCacheName)
      await Promise.all(urls.map(async url => {
        const response = await fetch(url)
        if (!response.ok) throw new Error('تعذر تنزيل بيانات الصفحة.')
        await cache.put(new Request(new URL(url, window.location.origin)), response.clone())
      }))
      notify('أصبحت القراءة المحددة متاحة دون اتصال.')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'تعذر تجهيز القراءة دون اتصال.')
    }
  }

  const toggleFullscreen = async () => {
    const reader = document.getElementById('quran-reader')
    if (document.fullscreenElement) await document.exitFullscreen()
    else if (reader?.requestFullscreen) await reader.requestFullscreen()
  }

  const saveSettings = async () => {
    if (reminderEnabled && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission().catch(() => 'denied' as NotificationPermission)
    }
    const saved = await persist({ type: 'settings', translationEdition, tafsirEdition, reciter, dailyPageGoal, fontScale, lineSpacing, fontFamily, reminderEnabled, reminderTime })
    if (saved) notify(copy.save)
  }

  const requestAudio = (ayahNumber = 1, targetSurah = surahNumber) => setAudioRequest({ surahNumber: targetSurah, ayahNumber })
  const dailySurahName = dailyAyah?.surah.name ?? ''
  const todayProgress = Math.min(100, Math.round((pagesToday / Math.max(dailyPageGoal, 1)) * 100))
  const activeKhatmaProgress = activeKhatma ? Math.min(100, Math.round((activeKhatma.currentPage / 604) * 100)) : 0
  const currentSurahName = selectedAyah?.surah?.name ?? (pageMode ? readerPage?.ayahs[0]?.surah.name : surah?.name) ?? `Surah ${surahNumber}`
  const localeFormatter = (value: number) => numberFormat.format(value)

  return (
    <main className={`quran-platform${focusMode ? ' is-focus-mode' : ''}`} dir={direction} lang={locale}>
      <header className="quran-topbar">
        <a className="quran-brand" href="/" aria-label="Basseera home"><span className="quran-brand-mark">ب</span><span>بصيرة</span></a>
        <nav className="quran-nav" aria-label="Quran sections">
          <a href="#quran-index">{copy.index}</a>
          <a href="#quran-reader">{copy.reader}</a>
          <a href="#quran-journey">{copy.stats}</a>
        </nav>
        <div className="quran-top-actions">
          <label className="quran-language-select" aria-label="Choose interface language">
            <Globe2 size={17} />
            <select value={locale} onChange={event => handleLocaleChange(event.target.value)}>
              {quranLocales.map(item => <option value={item.code} key={item.code}>{item.name}</option>)}
            </select>
          </label>
          <button className="quran-icon-button" type="button" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          {user ? <span className="quran-user-pill" aria-label={user.name}><Heart size={15} /><span className="quran-top-user-name">{user.name}</span></span> : <a className="quran-login-link" href="/sign-in?next=%2Fquran" aria-label={copy.signIn}><LogIn size={14} /><span>{copy.signIn}</span></a>}
        </div>
      </header>

      <section className="quran-hero" aria-labelledby="quran-title">
        <div className="quran-hero-copy">
          <span className="quran-eyebrow"><Sparkles size={15} /> {copy.title}</span>
          <h1 id="quran-title">{copy.title}</h1>
          <p>{copy.subtitle}</p>
          <div className="quran-hero-actions">
            <button className="quran-primary-button" type="button" onClick={() => account?.progress ? openReference(account.progress.surahNumber, account.progress.ayahNumber) : openSurah(surahNumber)}><BookOpen size={17} />{account?.progress ? copy.continue : copy.start}</button>
            <button className="quran-secondary-button" type="button" onClick={() => requestAudio()}><Headphones size={17} />{copy.listen}</button>
          </div>
        </div>
        <div className="quran-hero-stats" aria-label="Quran facts">
          <StatItem value={114} label={copy.index} locale={locale} />
          <StatItem value={6236} label={copy.verses} locale={locale} />
          <StatItem value={30} label={copy.parts} locale={locale} />
          <StatItem value={60} label="أحزاب · Hizb" locale={locale} />
        </div>
        <div className="quran-ornament" aria-hidden="true">۞</div>
      </section>

      <div className="quran-page-content">
        <section className="quran-daily-grid" aria-label={copy.daily}>
          <article className="quran-daily-card">
            <div className="quran-section-kicker"><span className="quran-kicker-icon"><Sparkles size={15} /></span>{copy.daily}</div>
            {dailyAyah ? <>
              <p className="quran-daily-arabic" lang="ar" dir="rtl">{dailyAyah.text}</p>
              <p className="quran-daily-translation" lang={locale}>{dailyAyah.translation}</p>
              <div className="quran-daily-footer">
                <span>{dailySurahName} · {localeFormatter(dailyAyah.numberInSurah)}</span>
                <div className="quran-inline-actions">
                  <button type="button" onClick={() => openReference(dailyAyah.surah.number, dailyAyah.numberInSurah)}><BookOpen size={15} />{copy.start}</button>
                  <button type="button" onClick={() => void copyAyah(dailyAyah, dailySurahName)}><Copy size={15} />{copy.copy}</button>
                  <button type="button" onClick={() => void persist({ type: 'bookmark', surahNumber: dailyAyah.surah.number, ayahNumber: dailyAyah.numberInSurah })}><Bookmark size={15} />{copy.bookmark}</button>
                </div>
              </div>
            </> : <div className="quran-loading-line">{copy.loading}</div>}
          </article>

          <article className="quran-progress-card">
            <div className="quran-section-kicker"><BookOpen size={16} />{copy.continue}</div>
            {account?.progress ? <>
              <div className="quran-last-position"><strong>{surahs?.find(item => item.number === account.progress?.surahNumber)?.name ?? `Surah ${account.progress.surahNumber}`}</strong><span>{copy.verses} {localeFormatter(account.progress.ayahNumber)}</span></div>
              <div className="quran-progress-track" role="progressbar" aria-label={extraCopy.progress} aria-valuemin={0} aria-valuemax={6236} aria-valuenow={currentPosition}>
                <span style={{ width: `${Math.min(100, Math.round((currentPosition / 6236) * 100))}%` }} />
              </div>
              <button className="quran-text-button" type="button" onClick={() => openReference(account.progress!.surahNumber, account.progress!.ayahNumber)}>{copy.continue}<ArrowLeft size={15} /></button>
            </> : <>
              <p className="quran-muted-copy">{user ? copy.start : copy.signIn}</p>
              <button className="quran-text-button" type="button" onClick={() => openSurah(1)}>{copy.start}<ArrowLeft size={15} /></button>
            </>}
            <div className="quran-daily-goal">
              <div><span>{copy.goal}</span><strong>{localeFormatter(pagesToday)} / {localeFormatter(dailyPageGoal)}</strong></div>
              <div className="quran-progress-track"><span style={{ width: `${todayProgress}%` }} /></div>
            </div>
          </article>
        </section>

        <section className="quran-index-section" id="quran-index" aria-labelledby="quran-index-title">
          <SectionHeading id="quran-index-title" icon={<BookOpen size={20} />} title={copy.index} description={copy.search} />
          <div className="quran-directory-tools">
            <label className="quran-search-field">
              <Search size={18} />
              <span className="sr-only">{copy.search}</span>
              <input value={surahFilter} onChange={event => setSurahFilter(event.target.value)} placeholder={copy.search} />
            </label>
            <label className="quran-sort-select"><span className="sr-only">{copy.index}</span><select value={surahSort} onChange={event => setSurahSort(event.target.value as typeof surahSort)}><option value="order">{extraCopy.mushafOrder}</option><option value="name">{extraCopy.alphabetical}</option></select></label>
            <span className="quran-count-pill">{surahs ? localeFormatter(surahs.length) : '114'} / 114</span>
          </div>
          {surahsError && <p className="quran-error-message" role="status">{copy.noResults}</p>}
          <div className="quran-surah-grid">
            {filteredSurahs.map(item => (
              <button className={`quran-surah-card ${item.number === surahNumber ? 'is-active' : ''}`} key={item.number} type="button" onClick={() => openSurah(item.number)} aria-pressed={item.number === surahNumber}>
                <span className="quran-surah-number">{localeFormatter(item.number)}</span>
                <span className="quran-surah-names"><strong>{item.name}</strong><small>{item.englishName} · {localeFormatter(item.numberOfAyahs)} {copy.verses}</small></span>
                <span className="quran-surah-type">{item.revelationType === 'Meccan' ? 'مكية' : 'مدنية'}</span>
              </button>
            ))}
            {!filteredSurahs.length && <p className="quran-empty-state">{surahs ? copy.noResults : copy.loading}</p>}
          </div>
        </section>

        <section className="quran-division-section" id="quran-divisions" aria-labelledby="quran-divisions-title">
          <div className="quran-division-header">
            <SectionHeading id="quran-divisions-title" icon={<BookOpen size={20} />} title={copy.parts} description={copy.subtitle} />
            <label className="quran-division-select"><span className="sr-only">{copy.index}</span><select value={divisionMode} onChange={event => setDivisionMode(event.target.value as typeof divisionMode)}><option value="juzs">{copy.parts} · 30</option><option value="hizbs">Hizb · 60</option><option value="quarters">Quarter · 240</option></select></label>
          </div>
          {structure ? <div className="quran-division-grid">{divisionItems.map(item => {
            const progress = currentPosition < item.absoluteStart ? 0 : currentPosition >= item.absoluteEnd ? 100 : Math.round(((currentPosition - item.absoluteStart + 1) / (item.absoluteEnd - item.absoluteStart + 1)) * 100)
            const label = divisionMode === 'juzs' ? copy.parts : divisionMode === 'hizbs' ? 'Hizb' : 'Quarter'
            return <button className="quran-division-card" type="button" key={`${divisionMode}-${item.number}`} onClick={() => openReference(item.start.surah, item.start.ayah)}>
              <span className="quran-division-title"><strong>{label} {localeFormatter(item.number)}</strong><small>{item.pageCount} {copy.pages}</small></span>
              <span className="quran-division-range"><span>{item.start.surahName} · {localeFormatter(item.start.ayah)}</span><span aria-hidden="true">→</span><span>{item.end.surahName} · {localeFormatter(item.end.ayah)}</span></span>
              <span className="quran-division-pages">{localeFormatter(item.startPage)}–{localeFormatter(item.endPage)}</span>
              <span className="quran-progress-track" role="progressbar" aria-label={`${label} ${item.number}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><span style={{ width: `${progress}%` }} /></span>
            </button>
          })}</div> : <div className="quran-loading-panel">{copy.loading}</div>}
        </section>

        <section className="quran-reader-section" id="quran-reader" aria-labelledby="quran-reader-title">
          <SectionHeading id="quran-reader-title" icon={<Languages size={20} />} title={copy.reader} description={copy.subtitle} />
          <div className="quran-reader-toolbar">
            <label><span>{copy.index}</span><select value={surahNumber} onChange={event => openSurah(Number(event.target.value))}>{surahs?.map(item => <option value={item.number} key={item.number}>{item.number}. {item.name} — {item.englishName}</option>) ?? <option value={surahNumber}>{currentSurahName}</option>}</select></label>
            <label><span>{copy.translation}</span><select value={translationEdition} onChange={event => setTranslationEdition(event.target.value)}>{quranTranslations.map(item => <option value={item.identifier} key={item.identifier}>{item.language.toUpperCase()} · {item.name}</option>)}</select></label>
            <label><span>{copy.reciter}</span><select value={reciter} onChange={event => setReciter(event.target.value)}>{quranReciters.map(item => <option value={item.identifier} key={item.identifier}>{item.name}</option>)}</select></label>
            <button className={`quran-toggle-button ${showTranslation ? 'is-on' : ''}`} type="button" aria-pressed={showTranslation} onClick={() => setShowTranslation(value => !value)}><Languages size={16} />{copy.showTranslation}</button>
            <button className="quran-toggle-button" type="button" onClick={() => void markCurrentPage()}><Check size={15} />{extraCopy.markPageRead}</button>
            <button className="quran-play-surah" type="button" onClick={() => requestAudio()} disabled={Boolean(audioRequest)}><Play size={15} />{audioRequest ? copy.loading : copy.play}</button>
          </div>

          <div className="quran-page-controls" aria-label="التنقل بين صفحات المصحف">
            <button type="button" aria-label="الصفحة السابقة" disabled={!pageMode || pageNumber <= 1} onClick={() => openPage(pageNumber - 1)}><ArrowRight aria-hidden="true" />السابق</button>
            <button type="button" aria-label="الصفحة التالية" disabled={!pageMode || pageNumber >= 604} onClick={() => openPage(pageNumber + 1)}>التالي<ArrowLeft aria-hidden="true" /></button>
            <label><span>رقم الصفحة</span><input type="number" min="1" max="604" value={pageNumber} onChange={event => setPageNumber(Math.min(604, Math.max(1, Number(event.target.value) || 1)))} /></label>
            <button type="button" onClick={() => openPage(pageNumber)}>انتقال</button>
            <button type="button" className={pageMode ? 'is-on' : ''} aria-pressed={pageMode} onClick={() => pageMode ? setPageMode(false) : openPage(selectedAyah?.page ?? surah?.ayahs[0]?.page ?? 1)}>{pageMode ? 'عرض السورة' : 'عرض صفحة المصحف'}</button>
            <button type="button" className="quran-toggle-button" aria-pressed={focusMode} onClick={() => setFocusMode(value => !value)}>{focusMode ? 'إنهاء التركيز' : 'وضع التركيز'}</button>
            <button type="button" className="quran-toggle-button" onClick={() => void toggleFullscreen()}><Maximize2 aria-hidden="true" />ملء الشاشة</button>
            <button type="button" className="quran-toggle-button" onClick={() => void downloadForOffline()}><Download aria-hidden="true" />دون اتصال</button>
          </div>

          <div className="quran-surah-heading">
            <div><span className="quran-small-label">{pageMode ? `الصفحة ${localeFormatter(pageNumber)} · ` : ''}{(pageMode ? readerPage?.ayahs[0]?.surah.revelationType : surah?.revelationType) === 'Meccan' ? 'مكية' : 'مدنية'} · {pageMode ? readerPage?.ayahs.length ?? '—' : surah?.numberOfAyahs ?? '—'} {copy.verses}</span><h3>{currentSurahName}</h3><span className="quran-surah-english">{pageMode ? readerPage?.ayahs[0]?.surah.englishName : surah?.englishName} · {pageMode ? readerPage?.ayahs[0]?.surah.englishNameTranslation : surah?.englishNameTranslation}</span></div>
            <div className="quran-surah-heading-actions"><button className={`quran-text-button ${isCurrentSurahFavorite ? 'is-favorite' : ''}`} type="button" aria-pressed={isCurrentSurahFavorite} onClick={() => void toggleSurahFavorite()}><Heart size={16} fill={isCurrentSurahFavorite ? 'currentColor' : 'none'} />{copy.bookmark}</button><button className="quran-text-button" type="button" onClick={() => setSettingsOpen(value => !value)}><Settings2 size={16} />{copy.settings}</button></div>
          </div>

          {settingsOpen && <div className="quran-settings-panel">
            <label><span>{copy.goal}</span><input type="number" min="1" max="604" value={dailyPageGoal} onChange={event => setDailyPageGoal(Math.min(604, Math.max(1, Number(event.target.value) || 1)))} /></label>
            <label><span>{copy.reader} · {extraCopy.fontSize}</span><input type="range" min="75" max="200" step="5" value={fontScale} onChange={event => setFontScale(Number(event.target.value))} /></label>
            <label><span>المسافة بين السطور</span><input type="range" min="150" max="260" step="5" value={lineSpacing} onChange={event => setLineSpacing(Number(event.target.value))} /></label>
            <label><span>نوع الخط</span><select value={fontFamily} onChange={event => setFontFamily(event.target.value as 'amiri' | 'naskh')}><option value="amiri">أميري</option><option value="naskh">خط بصيرة</option></select></label>
            <label><span>{copy.tafsir}</span><select value={tafsirEdition} onChange={event => setTafsirEdition(event.target.value)}>{quranTafsirs.map(item => <option key={item.identifier} value={item.identifier}>{item.name} · {item.source}</option>)}</select></label>
            <div className="quran-reminder-control">
              <label className="quran-reminder-toggle"><input type="checkbox" checked={reminderEnabled} onChange={event => setReminderEnabled(event.target.checked)} /><span>تذكير يومي اختياري بموعد الورد</span></label>
              <label className="quran-reminder-time"><span>وقت التذكير حسب توقيت جهازك</span><input type="time" value={reminderTime} disabled={!reminderEnabled} onChange={event => setReminderTime(event.target.value)} /></label>
              <span className="quran-reminder-note">تصل الإشعارات أثناء بقاء بصيرة مفتوحة، وبعد السماح بإشعارات المتصفح.</span>
            </div>
            <button className="quran-primary-button" type="button" onClick={() => void saveSettings()}>{copy.save}</button>
          </div>}

          {pageMode && readerPageError ? <p className="quran-error-message" role="alert">{copy.noResults}</p> : pageMode && !readerPage ? <div className="quran-loading-panel">{copy.loading}</div> : !pageMode && surahError ? <p className="quran-error-message" role="alert">{copy.noResults}</p> : !pageMode && !surah ? <div className="quran-loading-panel">{copy.loading}</div> : <div className={`quran-mushaf-sheet${pageMode ? ' is-page' : ''}`}>
            {pageMode && <div className="quran-mushaf-page-number">۞ {localeFormatter(pageNumber)} ۞</div>}
            <div className="quran-mushaf-text" lang="ar" dir="rtl" style={{ fontSize: `${Math.min(48, Math.max(20, 29 * fontScale / 100))}px`, lineHeight: lineSpacing / 100, fontFamily: fontFamily === 'amiri' ? "'Amiri', serif" : "'Noto Sans Arabic', sans-serif" }}>
              {readerAyahs.map((ayah, index) => {
                const ayahSurahNumber = ayah.surah?.number ?? surahNumber
                const ayahSurahName = ayah.surah?.name ?? currentSurahName
                const translationAyah = readerTranslationAyahs?.[index]
                const isBookmarked = account?.bookmarks.some(item => item.surahNumber === ayahSurahNumber && item.ayahNumber === ayah.numberInSurah) ?? false
                const isPlaying = currentTrack?.surahNumber === ayahSurahNumber && currentTrack.ayahNumber === ayah.numberInSurah
                const isSelected = selectedAyah?.number === ayah.number
                const previousAyah = readerAyahs[index - 1]
                return (
                  <span className={`quran-verse-unit${isSelected ? ' is-selected' : ''}${isPlaying ? ' is-playing' : ''}`} key={ayah.number}>
                    {pageMode && index > 0 && ayah.surah && previousAyah?.surah?.number !== ayah.surah.number && <span className="quran-page-surah-break">سورة {ayah.surah.name}</span>}
                    <span className="quran-mushaf-verse" role="button" tabIndex={0} onClick={() => selectAyah(ayah, ayahSurahNumber)} onKeyDown={event => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        selectAyah(ayah, ayahSurahNumber)
                      }
                    }} aria-pressed={isSelected} aria-label={`${ayahSurahName}، ${copy.verses} ${localeFormatter(ayah.numberInSurah)} — ${copy.tafsir}`}>
                      <span className="quran-arabic-text">{ayah.text}</span>
                      <span className="quran-ornamental-ayah" aria-hidden="true">۞ {localeFormatter(ayah.numberInSurah)}</span>
                    </span>
                    <button className="quran-verse-tafsir" type="button" onClick={() => selectAyah(ayah, ayahSurahNumber)} aria-label={`${copy.tafsir}: ${ayahSurahName} ${localeFormatter(ayah.numberInSurah)}`} title={copy.tafsir}><BookOpen size={13} /><span>{copy.tafsir}</span></button>
                    {showTranslation && <span className="quran-translation-text" lang={locale}>{translationAyah?.text ?? (readerTranslationAyahs ? '' : copy.loading)}</span>}
                    {isSelected && <span className="quran-ayah-actions">
                      <button type="button" onClick={() => selectAyah(ayah, ayahSurahNumber)}><BookOpen size={14} />{copy.tafsir}</button>
                      <button type="button" onClick={() => requestAudio(ayah.numberInSurah, ayahSurahNumber)}><Play size={14} />{copy.listen}</button>
                      <button type="button" onClick={() => void toggleBookmark(ayah, ayahSurahNumber)} aria-pressed={isBookmarked}><Bookmark size={14} fill={isBookmarked ? 'currentColor' : 'none'} />{isBookmarked ? copy.removeBookmark : copy.bookmark}</button>
                      <button type="button" onClick={() => void copyAyah(ayah, ayahSurahName)}><Copy size={14} />{copy.copy}</button>
                      <button type="button" onClick={() => void copyAyah(ayah, ayahSurahName, true)}><Copy size={14} />نسخ دون تشكيل</button>
                      <button type="button" onClick={() => void shareAyah(ayah, ayahSurahName)}><Share2 size={14} />{copy.share}</button>
                      <button type="button" onClick={() => void markRead(ayah, ayahSurahNumber)}><Check size={14} />{copy.markRead}</button>
                    </span>}
                  </span>
                )
              })}
            </div>
          </div>}

          {selectedAyah && <aside className="quran-tafsir-panel" aria-live="polite">
            <div className="quran-tafsir-heading"><div><span className="quran-small-label">{tafsir?.source ?? quranTafsirs.find(item => item.identifier === tafsirEdition)?.name}</span><h3>{selectedAyah.surah?.name ?? currentSurahName} · {copy.verses} {localeFormatter(selectedAyah.numberInSurah)}</h3></div><button className="quran-icon-button" type="button" onClick={() => setSelectedAyah(null)} aria-label="Close tafsir"><X size={17} /></button></div>
            <p className="quran-tafsir-ayah" lang="ar" dir="rtl">{selectedAyah.text}</p>
            <p className="quran-tafsir-text">{tafsirLoading ? copy.loading : tafsir?.text ?? copy.noResults}</p>
            {tafsir?.isExcerpt && <p className="quran-source-note">عرض مقتطف من النص؛ تابع التفسير كاملاً في المصدر.</p>}
            {tafsir?.sourceUrl && <a className="quran-source-link" href={tafsir.sourceUrl} target="_blank" rel="noopener noreferrer">المصدر الأصلي: Quran.com</a>}
            <div className="quran-tafsir-actions"><button type="button" onClick={() => void copyAyah(selectedAyah, selectedAyah.surah?.name ?? currentSurahName)}><Copy size={15} />{copy.copy}</button><button type="button" onClick={() => void toggleBookmark(selectedAyah, selectedAyah.surah?.number ?? surahNumber)}><Bookmark size={15} />{copy.bookmark}</button></div>
            <div className="quran-ayah-note-form">
              <label><span>مجموعة العلامة</span><input value={bookmarkCollection} maxLength={60} onChange={event => setBookmarkCollection(event.target.value)} /></label>
              <label><span>ملاحظتي على الآية</span><textarea value={bookmarkNote} maxLength={1000} rows={3} onChange={event => setBookmarkNote(event.target.value)} placeholder="أضف فائدة أو ملاحظة شخصية" /></label>
              <button className="quran-primary-button" type="button" onClick={() => void saveAyahNote()}>حفظ العلامة والملاحظة</button>
            </div>
          </aside>}
        </section>

        <section className="quran-tools-grid" aria-label="Quran search and saved library">
          <article className="quran-tool-card quran-search-card">
            <SectionHeading icon={<Search size={19} />} title={copy.search} description={copy.search} compact />
            <div className="quran-search-row">
              <label className="quran-search-edition"><span>{copy.translation}</span><select value={searchEdition} onChange={event => setSearchEdition(event.target.value)}><option value="quran-uthmani">العربية · Uthmani</option>{quranTranslations.map(item => <option value={item.identifier} key={item.identifier}>{item.language.toUpperCase()} · {item.name}</option>)}</select></label>
              <label className="quran-search-field"><Search size={18} /><span className="sr-only">{copy.search}</span><input value={searchText} onChange={event => setSearchText(event.target.value)} placeholder={copy.search} /></label>
            </div>
            {searchKey && <div className="quran-search-results" aria-live="polite">
              {searchError && <p className="quran-error-message">{copy.noResults}</p>}
              {searchResults?.slice(0, 8).map(result => <button type="button" key={result.number} onClick={() => openReference(result.surah.number, result.numberInSurah)}><span className="quran-result-ref">{result.surah.name} · {localeFormatter(result.numberInSurah)}</span><span>{result.text}</span></button>)}
              {searchResults?.length === 0 && <p className="quran-empty-state">{copy.noResults}</p>}
            </div>}
          </article>
          <article className="quran-tool-card quran-bookmark-card">
            <SectionHeading icon={<Bookmark size={19} />} title={copy.bookmark} description={user ? `${account?.bookmarks.length ?? 0} · ${copy.stats}` : copy.signIn} compact />
            {!user ? <a className="quran-secondary-button" href="/sign-in?next=%2Fquran">{copy.signIn}</a> : account?.bookmarks.length ? <>
              <label className="quran-collection-filter"><span>مجموعة العلامات</span><select value={bookmarkFilter} onChange={event => setBookmarkFilter(event.target.value)}><option value="all">كل المجموعات</option>{bookmarkCollections.map(collection => <option value={collection} key={collection}>{collection}</option>)}</select></label>
              <div className="quran-saved-list">{filteredBookmarks.slice(0, 8).map(item => {
                const savedSurah = surahs?.find(entry => entry.number === item.surahNumber)
                return <div className="quran-saved-row" key={item.id}><button type="button" onClick={() => openReference(item.surahNumber, item.ayahNumber)}><span>{savedSurah?.name ?? `Surah ${item.surahNumber}`}</span><small>{copy.verses} {localeFormatter(item.ayahNumber)} · {item.collection}</small>{item.note && <p>{item.note}</p>}</button><button type="button" aria-label={copy.removeBookmark} onClick={() => void persist({ type: 'bookmark', id: item.id }, 'DELETE')}><X size={15} /></button></div>
              })}{!filteredBookmarks.length && <p className="quran-muted-copy">لا توجد آيات في هذه المجموعة.</p>}</div>
            </> : <p className="quran-muted-copy">{copy.bookmark}</p>}
            {favoriteSurahs.length > 0 && <div className="quran-favorite-surahs"><span className="quran-small-label">{copy.index}</span>{favoriteSurahs.map(item => {
              const number = Number(item.itemKey)
              const info = surahs?.find(entry => entry.number === number)
              return <button type="button" key={item.itemKey} onClick={() => openSurah(number)}>{info?.name ?? `Surah ${number}`}<Heart size={13} fill="currentColor" /></button>
            })}</div>}
          </article>
        </section>

        <section className="quran-learning-grid">
          <article className="quran-learning-card">
            <SectionHeading icon={<Sparkles size={20} />} title={copy.topics} description={copy.subtitle} compact />
            <div className="quran-topic-grid">{topicReferences.map(topic => <button type="button" key={`${topic.surah}-${topic.ayah}`} onClick={() => openReference(topic.surah, topic.ayah)}><span>{topic.title}</span><small>{topic.surah}:{topic.ayah}</small></button>)}</div>
          </article>
          <article className="quran-learning-card">
            <SectionHeading icon={<BookOpen size={20} />} title={copy.sciences} description={copy.subtitle} compact />
            <div className="quran-science-list">{quranStudies.map((study, index) => <div key={study}><span>{String(index + 1).padStart(2, '0')}</span><strong>{study}</strong></div>)}</div>
          </article>
        </section>
        <QuranStudyLibrary />

        <section className="quran-reflections-section" id="quran-reflections">
          <SectionHeading icon={<Sparkles size={20} />} title="دفتر التدبر" description="دوّن ما تفتحه لك الآيات من معانٍ وفوائد شخصية." compact />
          {!user ? <a className="quran-secondary-button" href="/sign-in?next=%2Fquran">سجّل الدخول لحفظ تدبرك ومزامنته</a> : <div className="quran-reflections-layout">
            <form className="quran-reflection-form" onSubmit={submitReflection}>
              <label><span>عنوان الوقفة</span><input value={reflectionTitle} maxLength={120} onChange={event => setReflectionTitle(event.target.value)} required placeholder="ما الذي لفت انتباهك؟" /></label>
              <span className="quran-small-label">{selectedAyah ? `${selectedAyah.surah?.name ?? currentSurahName} · ${selectedAyah.numberInSurah}` : 'ستُربط الوقفة بالسورة الحالية'}</span>
              <label><span>تأملاتك</span><textarea value={reflectionBody} maxLength={5000} rows={5} onChange={event => setReflectionBody(event.target.value)} required placeholder="اكتب الفائدة أو السؤال الذي تريد الرجوع إليه…" /></label>
              <div className="quran-reflection-actions"><button className="quran-primary-button" type="submit">{editingReflectionId ? 'تحديث الوقفة' : 'حفظ الوقفة'}</button>{editingReflectionId && <button className="quran-secondary-button" type="button" onClick={() => { setEditingReflectionId(null); setReflectionTitle(''); setReflectionBody('') }}>إلغاء التعديل</button>}</div>
            </form>
            <div className="quran-reflection-list" aria-label="التدبرات المحفوظة">
              {(account?.reflections ?? []).slice(0, 8).map(reflection => <article className="quran-reflection-entry" key={reflection.id}>
                <button className="quran-reflection-reference" type="button" onClick={() => openReference(reflection.surahNumber, reflection.ayahNumber ?? 1)}>{surahs?.find(item => item.number === reflection.surahNumber)?.name ?? `Surah ${reflection.surahNumber}`}{reflection.ayahNumber ? ` · ${reflection.ayahNumber}` : ''}</button>
                <h3>{reflection.title}</h3><p>{reflection.body}</p>
                <div className="quran-reflection-actions"><button type="button" onClick={() => editReflection(reflection)}>تعديل</button><button type="button" onClick={() => void persist({ type: 'reflection', id: reflection.id }, 'DELETE')}>حذف</button></div>
              </article>)}
              {!account?.reflections.length && <p className="quran-muted-copy">لم تحفظ وقفات بعد. ابدأ بتدوين أول فائدة.</p>}
            </div>
          </div>}
        </section>

        <section className="quran-personal-grid" id="quran-journey">
          <article className="quran-personal-card quran-journey-card">
            <SectionHeading icon={<Heart size={20} />} title={copy.stats} description={accountError ? copy.signIn : extraCopy.weekly} compact />
            <div className="quran-stat-grid">
              <StatItem value={journeyPages} label={copy.pages} locale={locale} />
              <StatItem value={journeyAyahs} label={copy.verses} locale={locale} />
              <StatItem value={completedJuzCount} label={`${copy.parts} · ${extraCopy.completed}`} locale={locale} />
              <StatItem value={memorizedCount} label={copy.memorization} locale={locale} />
              <StatItem value={account?.khatmas.filter(item => item.completedAt).length ?? 0} label={copy.khatma} locale={locale} />
            </div>
            {user ? <>
              <QuranActivityChart data={weekData} />
              <div className="quran-monthly-metrics"><div><span>{copy.pages} · {new Intl.DateTimeFormat(locale, { month: 'long' }).format(new Date())}</span><strong>{localeFormatter(pagesThisMonth)}</strong></div><div><span>{copy.listen} · {new Intl.DateTimeFormat(locale, { month: 'long' }).format(new Date())}</span><strong>{localeFormatter(Math.round(listeningThisMonth / 60))} min</strong></div></div>
            </> : <a className="quran-secondary-button" href="/sign-in?next=%2Fquran">{copy.signIn}</a>}
          </article>

          <article className="quran-personal-card quran-memorization-card">
            <SectionHeading icon={<BookOpen size={20} />} title={copy.memorization} description={copy.memorization} compact />
            <form className="quran-memory-form" onSubmit={addMemorization}>
              <label><span>{copy.index}</span><select value={surahNumber} onChange={event => setSurahNumber(Number(event.target.value))}>{surahs?.map(item => <option value={item.number} key={item.number}>{item.name}</option>)}</select></label>
              <div className="quran-range-fields"><label><span>من آية</span><input type="number" min="1" max="286" value={memoryStart} onChange={event => setMemoryStart(Number(event.target.value))} required /></label><label><span>إلى آية</span><input type="number" min={memoryStart} max="286" value={memoryEnd} onChange={event => setMemoryEnd(Number(event.target.value))} required /></label></div>
              <button className="quran-primary-button" type="submit">{copy.save}</button>
            </form>
            <div className="quran-memorization-list">{account?.memorization.slice(0, 5).map(item => <div className="quran-memory-row" key={item.id}><div><strong>{surahs?.find(entry => entry.number === item.surahNumber)?.name ?? `Surah ${item.surahNumber}`}</strong><span>{item.startAyah}–{item.endAyah} · {item.mastery}%</span><div className="quran-progress-track"><span style={{ width: `${item.mastery}%` }} /></div></div><button type="button" onClick={() => updateMemorization(item)}><Check size={15} />+25%</button></div>)}</div>
          </article>

          <article className="quran-personal-card quran-khatma-card">
            <SectionHeading icon={<Sparkles size={20} />} title={copy.khatma} description={copy.khatma} compact />
            {activeKhatma ? <div className="quran-active-khatma"><strong>{activeKhatma.name}</strong><span>{localeFormatter(activeKhatma.currentPage)} / 604 {copy.pages}</span><div className="quran-progress-track"><span style={{ width: `${activeKhatmaProgress}%` }} /></div><small>{Math.max(0, Math.ceil((new Date(`${activeKhatma.targetDate}T23:59:59`).getTime() - Date.now()) / 86_400_000))} {extraCopy.days}</small></div> : <button className="quran-secondary-button" type="button" onClick={() => setIsCreatingKhatma(value => !value)}>{copy.newKhatma}<ChevronDown size={15} /></button>}
            {isCreatingKhatma && <form className="quran-khatma-form" onSubmit={createKhatma}><label><span>{copy.khatma}</span><input value={khatmaName} maxLength={100} onChange={event => setKhatmaName(event.target.value)} required /></label><label><span>{copy.goal}</span><select value={khatmaDays} onChange={event => setKhatmaDays(Number(event.target.value))}><option value={30}>30 {extraCopy.days}</option><option value={60}>60 {extraCopy.days}</option><option value={90}>90 {extraCopy.days}</option></select></label><button className="quran-primary-button" type="submit">{copy.newKhatma}</button></form>}
            {account?.khatmas.filter(item => item.completedAt).length ? <div className="quran-completed-khatmas"><span>{extraCopy.completed}</span><strong>{account.khatmas.filter(item => item.completedAt).length}</strong></div> : null}
          </article>
        </section>

        <QuranKhatmaGroups locale={locale} signedIn={Boolean(user)} />

        <footer className="quran-footer"><a href="/">بصيرة</a><span>النص والروايات الصوتية من <a href="https://alquran.cloud" target="_blank" rel="noopener noreferrer">Al Quran Cloud</a>، والتفاسير من <a href="https://quran.com" target="_blank" rel="noopener noreferrer">Quran.com</a>.</span></footer>
      </div>

      <a className="quran-back-top" href="#quran-title" aria-label="Back to top"><ArrowUp size={19} /></a>
      {toast && <div className="quran-toast" role="status"><Check size={16} />{toast}</div>}
    </main>
  )
}

function SectionHeading({ icon, title, description, compact = false, id }: { icon: React.ReactNode; title: string; description: string; compact?: boolean; id?: string }) {
  return <div className={`quran-section-heading${compact ? ' is-compact' : ''}`}><span className="quran-heading-icon">{icon}</span><div><h2 id={id}>{title}</h2><p>{description}</p></div></div>
}

function StatItem({ value, label, locale }: { value: number; label: string; locale?: string }) {
  return <div className="quran-stat-item"><strong>{new Intl.NumberFormat(locale).format(value)}</strong><span>{label}</span></div>
}
