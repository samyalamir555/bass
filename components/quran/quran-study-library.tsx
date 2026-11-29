'use client'

import { useState } from 'react'
import { BookOpen, Check, RotateCcw, Sparkles } from 'lucide-react'

const tajweedLessons = [
  {
    title: 'النون الساكنة والتنوين',
    summary: 'أربعة أحكام تُعرف من الحرف الذي يلي النون الساكنة أو التنوين.',
    detail: 'الإظهار مع حروف الحلق الستة: ء، هـ، ع، ح، غ، خ. والإدغام مع: ي، ر، م، ل، و، ن. والإقلاب عند الباء، والإخفاء مع بقية الحروف.',
    level: 'المستوى الأول',
  },
  {
    title: 'الميم الساكنة',
    summary: 'إخفاء شفوي عند الباء، وإدغام شفوي عند الميم، وإظهار شفوي مع بقية الحروف.',
    detail: 'تُراعى الغنة في الإخفاء والإدغام، ويُتلقى الأداء بالمشافهة على قارئ متقن.',
    level: 'المستوى الأول',
  },
  {
    title: 'المدود',
    summary: 'المد الطبيعي حركتان، وتتفرع عنه أنواع مرتبطة بسبب الهمز أو السكون.',
    detail: 'من أشهرها المد المتصل والمنفصل واللازم والعارض للسكون. مقدار بعض المدود يختلف باختلاف الرواية وطريق الأداء.',
    level: 'المستوى الثاني',
  },
  {
    title: 'المخارج والصفات',
    summary: 'تبدأ دراسة المخارج بالجوف والحلق واللسان والشفتين والخيشوم.',
    detail: 'التطبيق الصوتي ضروري لضبط صفات الحروف والتفخيم والترقيق؛ هذا الملخص لا يغني عن التلقي والمشافهة.',
    level: 'المستوى المتقدم',
  },
]

const quizQuestions = [
  { question: 'ما حكم النون الساكنة إذا جاء بعدها حرف الباء؟', options: ['إظهار حلقي', 'إقلاب', 'إدغام بغير غنة'], answer: 1 },
  { question: 'ما حكم الميم الساكنة إذا جاء بعدها حرف الباء؟', options: ['إخفاء شفوي', 'إدغام شفوي', 'إظهار شفوي'], answer: 0 },
  { question: 'كم مقدار المد الطبيعي؟', options: ['حركتان', 'أربع حركات دائماً', 'ست حركات دائماً'], answer: 0 },
]

export default function QuranStudyLibrary() {
  const [activeLesson, setActiveLesson] = useState(0)
  const [questionIndex, setQuestionIndex] = useState(0)
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null)
  const lesson = tajweedLessons[activeLesson]
  const question = quizQuestions[questionIndex]

  const answerQuestion = (answer: number) => {
    if (selectedAnswer !== null) return
    setSelectedAnswer(answer)
  }

  const nextQuestion = () => {
    setQuestionIndex(index => (index + 1) % quizQuestions.length)
    setSelectedAnswer(null)
  }

  return (
    <section className="quran-study-grid" aria-label="تعلم التجويد وفضائل القرآن">
      <article className="quran-learning-card quran-tajweed-card">
        <div className="quran-section-heading is-compact">
          <span className="quran-heading-icon"><BookOpen aria-hidden="true" /></span>
          <div><h2>تعلم التجويد</h2><p>دروس متدرجة ومراجعة تفاعلية مختصرة</p></div>
        </div>
        <div className="quran-lesson-tabs" role="group" aria-label="دروس التجويد">
          {tajweedLessons.map((item, index) => (
            <button key={item.title} type="button" aria-pressed={activeLesson === index} onClick={() => setActiveLesson(index)}>
              <span>{item.title}</span><small>{item.level}</small>
            </button>
          ))}
        </div>
        <div className="quran-lesson-detail" aria-live="polite">
          <span className="quran-small-label"><Sparkles aria-hidden="true" />{lesson.level}</span>
          <h3>{lesson.title}</h3>
          <p>{lesson.summary}</p>
          <p>{lesson.detail}</p>
          <small>لضبط الأداء العملي، يُنصح بالتلقي والمشافهة على معلم متقن.</small>
        </div>
        <div className="quran-quiz" aria-labelledby="quran-quiz-title">
          <div className="quran-quiz-heading"><strong id="quran-quiz-title">اختبر فهمك</strong><span>{questionIndex + 1} / {quizQuestions.length}</span></div>
          <p>{question.question}</p>
          <div className="quran-quiz-options">
            {question.options.map((option, index) => (
              <button key={option} type="button" onClick={() => answerQuestion(index)} disabled={selectedAnswer !== null} aria-pressed={selectedAnswer === index} className={selectedAnswer === index ? (index === question.answer ? 'is-correct' : 'is-incorrect') : ''}>
                {option}
              </button>
            ))}
          </div>
          {selectedAnswer !== null && <p className={selectedAnswer === question.answer ? 'quran-quiz-feedback is-correct' : 'quran-quiz-feedback is-incorrect'} role="status">
            {selectedAnswer === question.answer ? 'إجابة صحيحة' : `الإجابة الصحيحة: ${question.options[question.answer]}`}
          </p>}
          <button className="quran-text-button" type="button" onClick={selectedAnswer === null ? () => setSelectedAnswer(-1) : nextQuestion}>
            {selectedAnswer === null ? <><Check aria-hidden="true" />إظهار الإجابة</> : <><RotateCcw aria-hidden="true" />السؤال التالي</>}
          </button>
        </div>
      </article>

      <article className="quran-learning-card quran-virtues-card">
        <div className="quran-section-heading is-compact">
          <span className="quran-heading-icon"><Sparkles aria-hidden="true" /></span>
          <div><h2>فضائل القرآن</h2><p>أحاديث صحيحة مع إحالة إلى مصادرها</p></div>
        </div>
        <blockquote>
          <p>«خيركم من تعلم القرآن وعلمه»</p>
          <cite><a href="https://sunnah.com/bukhari:5027" target="_blank" rel="noopener noreferrer">صحيح البخاري، ٥٠٢٧</a></cite>
        </blockquote>
        <blockquote>
          <p>«اقرؤوا القرآن فإنه يأتي يوم القيامة شفيعاً لأصحابه»</p>
          <cite><a href="https://sunnah.com/muslim:804" target="_blank" rel="noopener noreferrer">صحيح مسلم، ٨٠٤</a></cite>
        </blockquote>
        <blockquote>
          <p>«الماهر بالقرآن مع السفرة الكرام البررة، والذي يقرأ القرآن ويتتعتع فيه وهو عليه شاق له أجران»</p>
          <cite><a href="https://sunnah.com/muslim:798" target="_blank" rel="noopener noreferrer">صحيح مسلم، ٧٩٨</a></cite>
        </blockquote>
        <p className="quran-source-note">قد تختلف أرقام الأحاديث باختلاف الطبعات؛ الروابط تحيل إلى مصدر التخريج.</p>
      </article>
    </section>
  )
}
