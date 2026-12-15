import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
export const studentRecords = sqliteTable('student_records', {
 id: text('id').primaryKey(), ownerId: text('owner_id').notNull(), name: text('name').notNull(),
 subjectId: text('subject_id'), recordDate: text('record_date'), deletedAt: text('deleted_at'), data: text('data').notNull(), version: integer('version').notNull().default(1),
 createdAt: text('created_at').notNull(), updatedAt: text('updated_at').notNull(),
}, table => [index('student_records_owner_updated').on(table.ownerId, table.updatedAt)]);
export const weeklyPlans = sqliteTable('weekly_plans', {
 id: text('id').primaryKey(), ownerId: text('owner_id').notNull(), name: text('name').notNull(),
 subjectId: text('subject_id'), recordDate: text('record_date'), deletedAt: text('deleted_at'), data: text('data').notNull(), version: integer('version').notNull().default(1),
 createdAt: text('created_at').notNull(), updatedAt: text('updated_at').notNull(),
}, table => [index('weekly_plans_owner_updated').on(table.ownerId, table.updatedAt)]);
export const errorNotes = sqliteTable('error_notes', {
 id: text('id').primaryKey(), ownerId: text('owner_id').notNull(), name: text('name').notNull(),
 subjectId: text('subject_id'), recordDate: text('record_date'), deletedAt: text('deleted_at'), data: text('data').notNull(), version: integer('version').notNull().default(1),
 createdAt: text('created_at').notNull(), updatedAt: text('updated_at').notNull(),
}, table => [index('error_notes_owner_updated').on(table.ownerId, table.updatedAt)]);
export const monthlyReports = sqliteTable('monthly_reports', {
 id: text('id').primaryKey(), ownerId: text('owner_id').notNull(), name: text('name').notNull(),
 subjectId: text('subject_id'), recordDate: text('record_date'), deletedAt: text('deleted_at'), data: text('data').notNull(), version: integer('version').notNull().default(1),
 createdAt: text('created_at').notNull(), updatedAt: text('updated_at').notNull(),
}, table => [index('monthly_reports_owner_updated').on(table.ownerId, table.updatedAt)]);
export const academyForms = sqliteTable('academy_forms', {
 id: text('id').primaryKey(), ownerId: text('owner_id').notNull(), formType: text('form_type').notNull(),
 title: text('title').notNull(), subjectId: text('subject_id'), recordDate: text('record_date'), deletedAt: text('deleted_at'), data: text('data').notNull(), version: integer('version').notNull().default(1),
 createdAt: text('created_at').notNull(), updatedAt: text('updated_at').notNull(),
}, table => [index('academy_forms_owner_type_updated').on(table.ownerId, table.formType, table.updatedAt)]);
export const members=sqliteTable('members',{
 id:text('id').primaryKey(),username:text('username').unique(),passwordHash:text('password_hash'),salt:text('salt'),name:text('name').notNull(),email:text('email'),phone:text('phone'),role:text('role').notNull(),requestedRole:text('requested_role').notNull(),status:text('status').notNull(),studentIds:text('student_ids').notNull().default('[]'),info:text('info').notNull().default('{}'),mustChange:integer('must_change').notNull().default(0),passwordExpires:text('password_expires'),createdAt:text('created_at').notNull(),updatedAt:text('updated_at').notNull()
});
export const memberSessions=sqliteTable('member_sessions',{tokenHash:text('token_hash').primaryKey(),memberId:text('member_id').notNull(),expiresAt:text('expires_at').notNull()});
export const opsRecords=sqliteTable('ops_records',{id:text('id').primaryKey(),kind:text('kind').notNull(),authorId:text('author_id').notNull(),audience:text('audience').notNull(),targets:text('targets').notNull().default('[]'),data:text('data').notNull(),version:integer('version').notNull().default(1),deletedAt:text('deleted_at'),createdAt:text('created_at').notNull(),updatedAt:text('updated_at').notNull()},t=>[index('ops_records_kind_updated').on(t.kind,t.updatedAt)]);
export const opsFiles=sqliteTable('ops_files',{id:text('id').primaryKey(),ownerId:text('owner_id').notNull(),recordId:text('record_id'),objectKey:text('object_key').notNull(),name:text('name').notNull(),mime:text('mime').notNull(),size:integer('size').notNull(),createdAt:text('created_at').notNull()});
export const appNotifications=sqliteTable('app_notifications',{id:text('id').primaryKey(),recipient:text('recipient').notNull(),title:text('title').notNull(),path:text('path').notNull(),readAt:text('read_at'),createdAt:text('created_at').notNull()},t=>[index('notifications_recipient').on(t.recipient,t.createdAt)]);
export const securityLimits=sqliteTable('security_limits',{key:text('key').primaryKey(),hits:integer('hits').notNull(),expires:integer('expires').notNull()});
export const opsAudit=sqliteTable('ops_audit',{id:text('id').primaryKey(),actor:text('actor').notNull(),action:text('action').notNull(),subject:text('subject').notNull(),createdAt:text('created_at').notNull()});
export const appSettings=sqliteTable('app_settings',{key:text('key').primaryKey(),value:text('value').notNull()});
export const vocabProgress=sqliteTable('vocab_progress',{id:text('id').primaryKey(),memberId:text('member_id').notNull(),wordId:integer('word_id').notNull(),state:text('state').notNull(),updatedAt:text('updated_at').notNull()},t=>[index('vocab_progress_member').on(t.memberId)]);
export const vocabAttempts=sqliteTable('vocab_attempts',{id:text('id').primaryKey(),memberId:text('member_id').notNull(),setId:integer('set_id').notNull(),mode:text('mode').notNull(),state:text('state').notNull(),questions:text('questions').notNull(),answers:text('answers').notNull().default('{}'),results:text('results'),version:integer('version').notNull().default(1),createdAt:text('created_at').notNull(),updatedAt:text('updated_at').notNull()},t=>[index('vocab_attempts_member').on(t.memberId,t.updatedAt)]);
export const vocabKeys=sqliteTable('vocab_keys',{wordId:integer('word_id').primaryKey(),meaning:text('meaning').notNull(),aliases:text('aliases').notNull().default('[]'),version:integer('version').notNull().default(1)});
