'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import useSWR from 'swr'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft, ArrowUp, Bookmark, BookOpen, Check, ChevronDown, Copy, Globe2, Headphones,
  Heart, Languages, LogIn, Moon, Play, Search, Settings2, Share2, Sparkles, Sun, X,
} from 'lucide-react'
import { useSession } from '@/lib/auth-client'
import QuranActivityChart from '@/components/quran/activity-chart'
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
  audio?: string
}

type SurahData = SurahInfo & { ayahs: Ayah[]; edition?: { identifier: string; name: string; englishName: string; language?: string } }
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
  bookmarks: { id: string; surahNumber: number; ayahNumber: number; note: string | null; createdAt: string }[]
  progress: { surahNumber: number; ayahNumber: number; updatedAt: string } | null
  memorization: { id: string; surahNumber: number; startAyah: number; endAyah: number; mastery: number; status: string; updatedAt: string }[]
  khatmas: { id: string; name: string; startDate: string; targetDate: string; currentPage: number; completedAt: string | null; createdAt: string }[]
  activity: { activityDate: string; pagesRead: number; ayahsRead: number; listeningSeconds: number }[]
  settings: { translationEdition: string; tafsirEdition: string; reciter: string; dailyPageGoal: number; fontScale: number } | null
}

type QuranExperienceProps = {
  initialLocale: QuranLocale
  initialTheme: 'light' | 'dark'
  initialSurah: number
}

const fetcher = async (url: string) => {
  const response = await fetch(url)
  const payload = await response.json()
  if (!response.ok) throw new Error(payload.error || 'Unable to load Quran data.')
  return payload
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

export default function QuranExperience({ initialLocale, initialTheme, initialSurah }: QuranExperienceProps) {
  const router = useRouter()
  const { data: sessionData } = useSession()
  const user = sessionData?.user
  const { playQueue } = useQuranPlayer()
  const [locale, setLocale] = useState<QuranLocale>(initialLocale)
  const [theme, setTheme] = useState(initialTheme)
  const localeInfo = quranLocales.find(item => item.code === locale) ?? quranLocales[0]
  const copy = quranCopy[locale]
  const extraCopy = quranExtraCopy[locale]
  const direction = localeInfo.direction
  const numberFormat = useMemo(() => new Intl.NumberFormat(locale), [locale])
  const [surahNumber, setSurahNumber] = useState(initialSurah)
  const [translationEdition, setTranslationEdition] = useState<string>(localeInfo.translation)
  const [tafsirEdition, setTafsirEdition] = useState('ar.muyassar')
  const [reciter, setReciter] = useState('ar.alafasy')
  const [fontScale, setFontScale] = useState(100)
  const [dailyPageGoal, setDailyPageGoal] = useState(20)
  const [showTranslation, setShowTranslation] = useState(initialLocale !== 'ar')
  const [searchText, setSearchText] = useState('')
  const [searchEdition, setSearchEdition] = useState('quran-uthmani')
  const [surahFilter, setSurahFilter] = useState('')
  const [surahSort, setSurahSort] = useState<'order' | 'name'>('order')
  const [divisionMode, setDivisionMode] = useState<'juzs' | 'hizbs' | 'quarters'>('juzs')
  const [selectedAyah, setSelectedAyah] = useState<Ayah | null>(null)
  const [visibleAyahCount, setVisibleAyahCount] = useState(30)
  const [pendingAyah, setPendingAyah] = useState<{ surahNumber: number; ayahNumber: number } | null>(null)
  const [audioRequest, setAudioRequest] = useState<{ surahNumber: number; ayahNumber: number } | null>(null)
  const [memoryStart, setMemoryStart] = useState(1)
  const [memoryEnd, setMemoryEnd] = useState(1)
  const [khatmaDays, setKhatmaDays] = useState(30)
  const [khatmaName, setKhatmaName] = useState('ختمتي الجديدة')
  const [isCreatingKhatma, setIsCreatingKhatma] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [toast, setToast] = useState('')
  const toastTimer = useRef<number | null>(null)
  const settingsApplied = useRef(false)

  const { data: surahs, error: surahsError } = useSWR<SurahInfo[]>('/api/quran/surahs', fetcher)
  const { data: structure } = useSWR<QuranStructure>('/api/quran/structure', fetcher)
  const { data: dailyAyah } = useSWR<DailyAyah>(`/api/quran/daily?edition=${translationEdition}`, fetcher)
  const { data: surah, error: surahError } = useSWR<SurahData>(`/api/quran/${surahNumber}`, fetcher)
  const { data: translation } = useSWR<SurahData>(showTranslation ? `/api/quran/${surahNumber}?edition=${translationEdition}` : null, fetcher)
  const audioKey = audioRequest ? `/api/quran/${audioRequest.surahNumber}?edition=${reciter}` : null
  const { data: audioSurah } = useSWR<SurahData>(audioKey, fetcher)
  const tafsirKey = selectedAyah ? `/api/tafsir/${selectedAyah.number}?edition=${tafsirEdition}` : null
  const { data: tafsir, isLoading: tafsirLoading } = useSWR<{ text: string; source: string }>(tafsirKey, fetcher)
  const searchKey = searchText.trim().length >= 2 ? `/api/quran/search?q=${encodeURIComponent(searchText.trim())}&edition=${searchEdition}` : null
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
    settingsApplied.current = true
  }, [account?.settings])

  useEffect(() => {
    if (!pendingAyah || surah?.number !== pendingAyah.surahNumber) return
    const ayah = surah.ayahs.find(item => item.numberInSurah === pendingAyah.ayahNumber)
    if (ayah) setSelectedAyah(ayah)
    setPendingAyah(null)
    document.getElementById('quran-reader')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [pendingAyah, surah])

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
    setVisibleAyahCount(30)
    setSelectedAyah(null)
    setPendingAyah(null)
    document.getElementById('quran-reader')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const openReference = (number: number, ayahNumber: number) => {
    setSurahNumber(number)
    setVisibleAyahCount(Math.max(30, ayahNumber))
    setPendingAyah({ surahNumber: number, ayahNumber })
    setSelectedAyah(null)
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

  const copyAyah = async (ayah: Ayah, surahName: string) => {
    try {
      await navigator.clipboard.writeText(`${ayah.text} — ${surahName} ${ayah.numberInSurah}`)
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

  const toggleBookmark = async (ayah: Ayah) => {
    const existing = account?.bookmarks.find(item => item.surahNumber === surahNumber && item.ayahNumber === ayah.numberInSurah)
    if (existing) {
      const removed = await persist({ type: 'bookmark', id: existing.id }, 'DELETE')
      if (removed) notify(copy.removeBookmark)
      return
    }
    const saved = await persist({ type: 'bookmark', surahNumber, ayahNumber: ayah.numberInSurah })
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

  const markRead = async (ayah: Ayah) => {
    const saved = await persist({
      type: 'read',
      surahNumber,
      ayahNumber: ayah.numberInSurah,
      pageNumber: ayah.page,
      activityDate: todayKey,
      khatmaId: activeKhatma?.id,
    })
    if (saved) notify(copy.markRead)
  }

  const markCurrentPage = async () => {
    const pageNumber = selectedAyah?.page ?? surah?.ayahs[0]?.page
    if (!pageNumber) return notify(copy.noResults)
    const saved = await persist({ type: 'page', pageNumber, activityDate: todayKey, khatmaId: activeKhatma?.id })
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

  const saveSettings = async () => {
    const saved = await persist({ type: 'settings', translationEdition, tafsirEdition, reciter, dailyPageGoal, fontScale })
    if (saved) notify(copy.save)
  }

  const requestAudio = (ayahNumber = 1) => setAudioRequest({ surahNumber, ayahNumber })
  const dailySurahName = dailyAyah?.surah.name ?? ''
  const todayProgress = Math.min(100, Math.round((pagesToday / Math.max(dailyPageGoal, 1)) * 100))
  const activeKhatmaProgress = activeKhatma ? Math.min(100, Math.round((activeKhatma.currentPage / 604) * 100)) : 0
  const currentSurahName = surah?.name ?? `Surah ${surahNumber}`
  const localeFormatter = (value: number) => numberFormat.format(value)

  return (
    <main className="quran-platform" dir={direction} lang={locale}>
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

          <div className="quran-surah-heading">
            <div><span className="quran-small-label">{surah?.revelationType === 'Meccan' ? 'مكية' : 'مدنية'} · {surah ? localeFormatter(surah.numberOfAyahs) : '—'} {copy.verses}</span><h3>{currentSurahName}</h3><span className="quran-surah-english">{surah?.englishName} · {surah?.englishNameTranslation}</span></div>
            <div className="quran-surah-heading-actions"><button className={`quran-text-button ${isCurrentSurahFavorite ? 'is-favorite' : ''}`} type="button" aria-pressed={isCurrentSurahFavorite} onClick={() => void toggleSurahFavorite()}><Heart size={16} fill={isCurrentSurahFavorite ? 'currentColor' : 'none'} />{copy.bookmark}</button><button className="quran-text-button" type="button" onClick={() => setSettingsOpen(value => !value)}><Settings2 size={16} />{copy.settings}</button></div>
          </div>

          {settingsOpen && <div className="quran-settings-panel">
            <label><span>{copy.goal}</span><input type="number" min="1" max="604" value={dailyPageGoal} onChange={event => setDailyPageGoal(Math.min(604, Math.max(1, Number(event.target.value) || 1)))} /></label>
            <label><span>{copy.reader} · {extraCopy.fontSize}</span><input type="range" min="75" max="200" step="5" value={fontScale} onChange={event => setFontScale(Number(event.target.value))} /></label>
            <label><span>{copy.tafsir}</span><select value={tafsirEdition} onChange={event => setTafsirEdition(event.target.value)}>{quranTafsirs.map(item => <option key={item.identifier} value={item.identifier}>{item.name} · {item.source}</option>)}</select></label>
            <button className="quran-primary-button" type="button" onClick={() => void saveSettings()}>{copy.save}</button>
          </div>}

          {surahError ? <p className="quran-error-message" role="alert">{copy.noResults}</p> : !surah ? <div className="quran-loading-panel">{copy.loading}</div> : <div className="quran-ayah-list">
            {surah.ayahs.slice(0, visibleAyahCount).map((ayah, index) => {
              const translationAyah = translation?.ayahs?.[index]
              const isBookmarked = account?.bookmarks.some(item => item.surahNumber === surahNumber && item.ayahNumber === ayah.numberInSurah) ?? false
              return (
                <article className={`quran-ayah-card ${selectedAyah?.number === ayah.number ? 'is-selected' : ''}`} key={ayah.number}>
                  <div className="quran-ayah-meta"><span>{localeFormatter(ayah.numberInSurah)}</span><span>{ayah.page ? `p. ${ayah.page}` : ''}{ayah.juz ? ` · Juz ${ayah.juz}` : ''}{ayah.sajda ? ' · سجدة' : ''}</span></div>
                  <button className="quran-ayah-text" type="button" onClick={() => setSelectedAyah(ayah)} aria-pressed={selectedAyah?.number === ayah.number}>
                    <span className="quran-arabic-text" lang="ar" dir="rtl" style={{ fontSize: `${Math.min(48, Math.max(20, 29 * fontScale / 100))}px` }}>{ayah.text}</span>
                    <span className="quran-ornamental-ayah" aria-label={`Ayah ${ayah.numberInSurah}`}>۞ {localeFormatter(ayah.numberInSurah)}</span>
                  </button>
                  {showTranslation && <p className="quran-translation-text" lang={translation?.edition?.language ?? locale}>{translationAyah?.text ?? (translation ? '' : copy.loading)}</p>}
                  <div className="quran-ayah-actions">
                    <button type="button" onClick={() => setSelectedAyah(ayah)}><BookOpen size={14} />{copy.tafsir}</button>
                    <button type="button" onClick={() => requestAudio(ayah.numberInSurah)}><Play size={14} />{copy.listen}</button>
                    <button type="button" onClick={() => void toggleBookmark(ayah)} aria-pressed={isBookmarked}><Bookmark size={14} fill={isBookmarked ? 'currentColor' : 'none'} />{isBookmarked ? copy.removeBookmark : copy.bookmark}</button>
                    <button type="button" onClick={() => void copyAyah(ayah, currentSurahName)}><Copy size={14} />{copy.copy}</button>
                    <button type="button" onClick={() => void shareAyah(ayah, currentSurahName)}><Share2 size={14} />{copy.share}</button>
                    <button type="button" onClick={() => void markRead(ayah)}><Check size={14} />{copy.markRead}</button>
                  </div>
                </article>
              )
            })}
            {visibleAyahCount < surah.ayahs.length && <button className="quran-load-more" type="button" onClick={() => setVisibleAyahCount(count => Math.min(count + 30, surah.ayahs.length))}>{extraCopy.loadMore}</button>}
          </div>}

          {selectedAyah && surah && <aside className="quran-tafsir-panel" aria-live="polite">
            <div className="quran-tafsir-heading"><div><span className="quran-small-label">{tafsir?.source ?? quranTafsirs.find(item => item.identifier === tafsirEdition)?.name}</span><h3>{surah.name} · {copy.verses} {localeFormatter(selectedAyah.numberInSurah)}</h3></div><button className="quran-icon-button" type="button" onClick={() => setSelectedAyah(null)} aria-label="Close tafsir"><X size={17} /></button></div>
            <p className="quran-tafsir-ayah" lang="ar" dir="rtl">{selectedAyah.text}</p>
            <p className="quran-tafsir-text">{tafsirLoading ? copy.loading : tafsir?.text ?? copy.noResults}</p>
            <div className="quran-tafsir-actions"><button type="button" onClick={() => void copyAyah(selectedAyah, currentSurahName)}><Copy size={15} />{copy.copy}</button><button type="button" onClick={() => void toggleBookmark(selectedAyah)}><Bookmark size={15} />{copy.bookmark}</button></div>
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
            {!user ? <a className="quran-secondary-button" href="/sign-in?next=%2Fquran">{copy.signIn}</a> : account?.bookmarks.length ? <div className="quran-saved-list">{account.bookmarks.slice(0, 6).map(item => {
              const savedSurah = surahs?.find(entry => entry.number === item.surahNumber)
              return <div className="quran-saved-row" key={item.id}><button type="button" onClick={() => openReference(item.surahNumber, item.ayahNumber)}><span>{savedSurah?.name ?? `Surah ${item.surahNumber}`}</span><small>{copy.verses} {localeFormatter(item.ayahNumber)}</small></button><button type="button" aria-label={copy.removeBookmark} onClick={() => void persist({ type: 'bookmark', id: item.id }, 'DELETE')}><X size={15} /></button></div>
            })}</div> : <p className="quran-muted-copy">{copy.bookmark}</p>}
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

        <footer className="quran-footer"><a href="/">بصيرة</a><span>Quran text, translations, tafsir, and audio via <a href="https://alquran.cloud" target="_blank" rel="noopener noreferrer">Al Quran Cloud</a>.</span></footer>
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
