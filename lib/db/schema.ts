import { boolean, date, integer, pgTable, text, timestamp, unique } from 'drizzle-orm/pg-core'

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('emailVerified').notNull().default(false),
  image: text('image'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expiresAt').notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
  ipAddress: text('ipAddress'),
  userAgent: text('userAgent'),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
})

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('accountId').notNull(),
  providerId: text('providerId').notNull(),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('accessToken'),
  refreshToken: text('refreshToken'),
  idToken: text('idToken'),
  accessTokenExpiresAt: timestamp('accessTokenExpiresAt'),
  refreshTokenExpiresAt: timestamp('refreshTokenExpiresAt'),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expiresAt').notNull(),
  createdAt: timestamp('createdAt').defaultNow(),
  updatedAt: timestamp('updatedAt').defaultNow(),
})

export const favorites = pgTable('favorites', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull(),
  itemType: text('item_type').notNull(),
  itemKey: text('item_key').notNull(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
}, table => [unique().on(table.userId, table.itemType, table.itemKey)])

export const suggestions = pgTable('suggestions', {
  id: text('id').primaryKey(),
  category: text('category').notNull(),
  message: text('message').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const quranBookmarks = pgTable('quran_bookmarks', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull(),
  surahNumber: integer('surahNumber').notNull(),
  ayahNumber: integer('ayahNumber').notNull(),
  note: text('note'),
  collection: text('collection').notNull().default('المفضلة'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
}, table => [unique().on(table.userId, table.surahNumber, table.ayahNumber)])

export const quranReflections = pgTable('quran_reflections', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull(),
  surahNumber: integer('surahNumber').notNull(),
  ayahNumber: integer('ayahNumber'),
  title: text('title').notNull(),
  body: text('body').notNull(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const quranReadingProgress = pgTable('quran_reading_progress', {
  userId: text('userId').primaryKey(),
  surahNumber: integer('surahNumber').notNull(),
  ayahNumber: integer('ayahNumber').notNull(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const quranMemorization = pgTable('quran_memorization', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull(),
  surahNumber: integer('surahNumber').notNull(),
  startAyah: integer('startAyah').notNull(),
  endAyah: integer('endAyah').notNull(),
  mastery: integer('mastery').notNull().default(0),
  status: text('status').notNull().default('learning'),
  lastReviewedAt: timestamp('lastReviewedAt'),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
}, table => [unique().on(table.userId, table.surahNumber, table.startAyah, table.endAyah)])

export const quranKhatmas = pgTable('quran_khatmas', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull(),
  name: text('name').notNull(),
  startDate: date('startDate', { mode: 'string' }).notNull(),
  targetDate: date('targetDate', { mode: 'string' }).notNull(),
  currentPage: integer('currentPage').notNull().default(1),
  completedAt: timestamp('completedAt'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const quranKhatmaGroups = pgTable('quran_khatma_groups', {
  id: text('id').primaryKey(),
  ownerId: text('ownerId').notNull(),
  name: text('name').notNull(),
  inviteCode: text('inviteCode').notNull().unique(),
  startDate: date('startDate', { mode: 'string' }).notNull(),
  targetDate: date('targetDate', { mode: 'string' }).notNull(),
  currentPage: integer('currentPage').notNull().default(1),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const quranKhatmaGroupMembers = pgTable('quran_khatma_group_members', {
  id: text('id').primaryKey(),
  groupId: text('groupId').notNull(),
  userId: text('userId').notNull(),
  role: text('role').notNull().default('member'),
  joinedAt: timestamp('joinedAt').notNull().defaultNow(),
}, table => [unique().on(table.groupId, table.userId)])

export const quranActivity = pgTable('quran_activity', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull(),
  activityDate: date('activityDate', { mode: 'string' }).notNull(),
  pagesRead: integer('pagesRead').notNull().default(0),
  ayahsRead: integer('ayahsRead').notNull().default(0),
  listeningSeconds: integer('listeningSeconds').notNull().default(0),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
}, table => [unique().on(table.userId, table.activityDate)])

export const quranSettings = pgTable('quran_settings', {
  userId: text('userId').primaryKey(),
  translationEdition: text('translationEdition').notNull().default('en.sahih'),
  tafsirEdition: text('tafsirEdition').notNull().default('ar.muyassar'),
  reciter: text('reciter').notNull().default('ar.alafasy'),
  dailyPageGoal: integer('dailyPageGoal').notNull().default(20),
  fontScale: integer('fontScale').notNull().default(100),
  lineSpacing: integer('linespacing').notNull().default(200),
  fontFamily: text('fontfamily').notNull().default('amiri'),
  reminderEnabled: boolean('reminderEnabled').notNull().default(false),
  reminderTime: text('reminderTime'),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})
