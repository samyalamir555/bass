'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play, Repeat, SkipBack, SkipForward, X } from 'lucide-react'
import { useSession } from '@/lib/auth-client'

export type QuranTrack = {
  url: string
  surahNumber: number
  surahName: string
  ayahNumber: number
  reciterName: string
}

type RepeatMode = 'off' | 'all' | 'one'

type QuranPlayerValue = {
  playQueue: (tracks: QuranTrack[], startAt?: number) => void
  isPlaying: boolean
  currentTrack: QuranTrack | null
  repeatMode: RepeatMode
  previousTrack: () => void
  nextTrack: () => void
  cycleRepeat: () => void
}

const QuranPlayerContext = createContext<QuranPlayerValue | null>(null)

export function useQuranPlayer() {
  const value = useContext(QuranPlayerContext)
  if (!value) throw new Error('useQuranPlayer must be used within QuranPlayerProvider')
  return value
}

export function QuranPlayerProvider({ children }: { children: React.ReactNode }) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const shouldAutoplay = useRef(false)
  const lastTime = useRef(0)
  const unreportedSeconds = useRef(0)
  const [tracks, setTracks] = useState<QuranTrack[]>([])
  const [index, setIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [playbackRate, setPlaybackRate] = useState(1)
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off')
  const { data: sessionData } = useSession()
  const currentTrack = tracks[index] ?? null

  useEffect(() => {
    const audio = audioRef.current
    if (!audio || !currentTrack || !shouldAutoplay.current) return
    shouldAutoplay.current = false
    audio.play().catch(() => setIsPlaying(false))
  }, [currentTrack])

  const playQueue = useCallback((nextTracks: QuranTrack[], startAt = 0) => {
    if (!nextTracks.length) return
    shouldAutoplay.current = true
    lastTime.current = 0
    setTracks(nextTracks)
    setIndex(Math.min(Math.max(startAt, 0), nextTracks.length - 1))
    setIsPlaying(true)
  }, [])

  const previousTrack = useCallback(() => {
    const audio = audioRef.current
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0
      return
    }
    if (index > 0) {
      shouldAutoplay.current = true
      lastTime.current = 0
      setIndex(value => value - 1)
    }
  }, [index])

  const nextTrack = useCallback(() => {
    if (index < tracks.length - 1) {
      shouldAutoplay.current = true
      lastTime.current = 0
      setIndex(value => value + 1)
    } else if (repeatMode === 'all' && tracks.length) {
      shouldAutoplay.current = true
      lastTime.current = 0
      setIndex(0)
    } else {
      setIsPlaying(false)
    }
  }, [index, repeatMode, tracks.length])

  const cycleRepeat = useCallback(() => {
    setRepeatMode(mode => mode === 'off' ? 'all' : mode === 'all' ? 'one' : 'off')
  }, [])

  const playerValue = useMemo(() => ({ playQueue, isPlaying, currentTrack, repeatMode, previousTrack, nextTrack, cycleRepeat }), [playQueue, isPlaying, currentTrack, repeatMode, previousTrack, nextTrack, cycleRepeat])

  const handleTimeUpdate = () => {
    const audio = audioRef.current
    if (!audio || !sessionData?.user) return
    const now = audio.currentTime
    const elapsed = now - lastTime.current
    lastTime.current = now
    if (elapsed <= 0 || elapsed > 3) return
    unreportedSeconds.current += elapsed
    if (unreportedSeconds.current >= 60) {
      const seconds = Math.floor(unreportedSeconds.current / 60) * 60
      unreportedSeconds.current -= seconds
      const date = new Date()
      const activityDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
      void fetch('/api/quran/account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'activity', listeningSeconds: seconds, activityDate }),
      })
    }
  }

  const handleEnded = () => {
    lastTime.current = 0
    if (repeatMode === 'one') {
      const audio = audioRef.current
      if (audio) {
        audio.currentTime = 0
        void audio.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false))
      }
      return
    }
    nextTrack()
  }

  return (
    <QuranPlayerContext.Provider value={playerValue}>
      {children}
      {currentTrack && (
        <aside className="quran-player-dock" aria-label="Quran audio player" aria-live="polite">
          <div className="quran-player-track">
            <span className="quran-player-mark"><span aria-hidden="true">۞</span></span>
            <div className="quran-player-labels">
              <strong>{currentTrack.surahName} · {currentTrack.ayahNumber}</strong>
              <span>{currentTrack.reciterName}</span>
            </div>
          </div>
          <button className="quran-player-toggle" type="button" aria-label="الآية السابقة" onClick={previousTrack}><SkipBack size={16} /></button>
          <audio
            ref={audioRef}
            controls
            preload="none"
            src={currentTrack.url}
            aria-label={`Recitation of ${currentTrack.surahName}, ayah ${currentTrack.ayahNumber}`}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onTimeUpdate={handleTimeUpdate}
            onEnded={handleEnded}
          />
          <label className="quran-player-speed">
            <span className="sr-only">Playback speed</span>
            <select value={playbackRate} onChange={event => {
              const rate = Number(event.target.value)
              setPlaybackRate(rate)
              if (audioRef.current) audioRef.current.playbackRate = rate
            }}>
              <option value={0.75}>0.75×</option>
              <option value={1}>1×</option>
              <option value={1.25}>1.25×</option>
              <option value={1.5}>1.5×</option>
            </select>
          </label>
          <button className="quran-player-toggle" type="button" aria-label={isPlaying ? 'Pause recitation' : 'Resume recitation'} onClick={() => {
            const audio = audioRef.current
            if (!audio) return
            if (audio.paused) void audio.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false))
            else audio.pause()
          }}>{isPlaying ? <Pause size={17} /> : <Play size={17} />}</button>
          <button className="quran-player-toggle" type="button" aria-label="الآية التالية" onClick={nextTrack}><SkipForward size={16} /></button>
          <button className={`quran-player-toggle ${repeatMode !== 'off' ? 'is-active' : ''}`} type="button" aria-label={`تكرار ${repeatMode === 'off' ? 'متوقف' : repeatMode === 'one' ? 'الآية الحالية' : 'السورة'}`} aria-pressed={repeatMode !== 'off'} onClick={cycleRepeat}><Repeat size={16} /><span className="sr-only">{repeatMode === 'one' ? '1' : repeatMode === 'all' ? 'الكل' : ''}</span></button>
          <button className="quran-player-close" type="button" aria-label="Close Quran player" onClick={() => {
            audioRef.current?.pause()
            setTracks([])
            setIndex(0)
            setIsPlaying(false)
          }}><X size={17} /></button>
        </aside>
      )}
    </QuranPlayerContext.Provider>
  )
}
