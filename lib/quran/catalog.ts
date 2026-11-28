export const quranTranslations = [
  { identifier: 'en.sahih', language: 'en', name: 'Saheeh International' },
  { identifier: 'fr.hamidullah', language: 'fr', name: 'Muhammad Hamidullah' },
  { identifier: 'de.bubenheim', language: 'de', name: 'Bubenheim & Elyas' },
  { identifier: 'es.cortes', language: 'es', name: 'Julio Cortes' },
  { identifier: 'it.piccardo', language: 'it', name: 'Hamza Roberto Piccardo' },
  { identifier: 'tr.diyanet', language: 'tr', name: 'Diyanet Isleri' },
  { identifier: 'ru.kuliev', language: 'ru', name: 'Elmir Kuliev' },
  { identifier: 'zh.jian', language: 'zh', name: 'Ma Jian' },
  { identifier: 'id.indonesian', language: 'id', name: 'Terjemahan Bahasa Indonesia' },
  { identifier: 'ur.jalandhry', language: 'ur', name: 'Fateh Muhammad Jalandhry' },
  { identifier: 'bn.bengali', language: 'bn', name: 'Muhiuddin Khan' },
  { identifier: 'ms.basmeih', language: 'ms', name: 'Abdullah Muhammad Basmeih' },
] as const

export const quranTafsirs = [
  { identifier: 'ar.muyassar', name: 'تفسير الميسر', source: 'King Fahad Quran Complex' },
  { identifier: 'ar.jalalayn', name: 'تفسير الجلالين', source: 'Jalal ad-Din al-Mahalli and Jalal ad-Din as-Suyuti' },
  { identifier: 'ar.qurtubi', name: 'تفسير القرطبي', source: 'Tafseer Al Qurtubi' },
  { identifier: 'ar.miqbas', name: 'تنوير المقباس من تفسير بن عباس', source: 'Tafseer Tanwir al-Miqbas' },
  { identifier: 'ar.waseet', name: 'التفسير الوسيط', source: 'Tafseer Al-Waseet' },
  { identifier: 'ar.baghawi', name: 'تفسير البغوي', source: 'Tafseer Al-Baghawi' },
] as const

export const quranReciters = [
  { identifier: 'ar.alafasy', name: 'مشاري راشد العفاسي', englishName: 'Mishary Rashid Alafasy' },
  { identifier: 'ar.abdurrahmaansudais', name: 'عبد الرحمن السديس', englishName: 'Abdurrahmaan As-Sudais' },
  { identifier: 'ar.abdullahbasfar', name: 'عبد الله بصفر', englishName: 'Abdullah Basfar' },
  { identifier: 'ar.shaatree', name: 'أبو بكر الشاطري', englishName: 'Abu Bakr Ash-Shaatree' },
  { identifier: 'ar.ahmedajamy', name: 'أحمد العجمي', englishName: 'Ahmed ibn Ali al-Ajamy' },
  { identifier: 'ar.hanirifai', name: 'هاني الرفاعي', englishName: 'Hani Rifai' },
  { identifier: 'ar.husary', name: 'محمود خليل الحصري', englishName: 'Mahmoud Khalil Al-Husary' },
  { identifier: 'ar.husarymujawwad', name: 'محمود خليل الحصري (المجود)', englishName: 'Al-Husary Mujawwad' },
  { identifier: 'ar.hudhaify', name: 'علي الحذيفي', englishName: 'Ali Al-Hudhaify' },
  { identifier: 'ar.ibrahimakhbar', name: 'إبراهيم الأخضر', englishName: 'Ibrahim Akhdar' },
  { identifier: 'ar.mahermuaiqly', name: 'ماهر المعيقلي', englishName: 'Maher Al Muaiqly' },
  { identifier: 'ar.muhammadayyoub', name: 'محمد أيوب', englishName: 'Muhammad Ayyoub' },
  { identifier: 'ar.muhammadjibreel', name: 'محمد جبريل', englishName: 'Muhammad Jibreel' },
  { identifier: 'ar.saoodshuraym', name: 'سعود الشريم', englishName: 'Saood bin Ibraaheem Ash-Shuraym' },
] as const

export const isQuranTranslation = (value: string) =>
  quranTranslations.some(edition => edition.identifier === value)

export const isQuranTafsir = (value: string) =>
  quranTafsirs.some(edition => edition.identifier === value)

export const isQuranReciter = (value: string) =>
  quranReciters.some(reciter => reciter.identifier === value)
