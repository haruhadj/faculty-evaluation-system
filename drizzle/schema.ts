import {
  boolean,
  check,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const profileRole = pgEnum("profile_role", [
  "student",
  "faculty",
  "admin",
]);

export const profiles = pgTable("profiles", {
  id: uuid("id").primaryKey(),
  fullName: text("full_name").notNull(),
  role: profileRole("role").notNull(),
  mustChangePassword: boolean("must_change_password").default(false).notNull(),
  rosterManaged: boolean("roster_managed").default(false).notNull(),
  firstIdLoginRequired: boolean("first_id_login_required")
    .default(false)
    .notNull(),
  activationPending: boolean("activation_pending").default(false).notNull(),
  sessionVersion: integer("session_version").default(0).notNull(),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const rosterProvisioning = pgTable("roster_provisioning", {
  loginId: text("login_id").primaryKey(),
  token: uuid("token").defaultRandom().unique().notNull(),
}).enableRLS();

export const rosterCredentials = pgTable(
  "roster_credentials",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => profiles.id, { onDelete: "cascade" }),
    loginId: text("login_id").notNull(),
    codeHash: text("code_hash"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    recoveryCodeHash: text("recovery_code_hash"),
    attempts: integer("attempts").notNull().default(0),
  },
  table => [uniqueIndex("roster_login_unique").on(sql`lower(${table.loginId})`)]
).enableRLS();

export const loginAttempts = pgTable(
  "login_attempts",
  {
    bucket: text("bucket").primaryKey(),
    attempts: integer("attempts").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  table => [index("login_attempts_expiry").on(table.expiresAt)]
).enableRLS();

export const students = pgTable(
  "students",
  {
    id: uuid("id")
      .primaryKey()
      .references(() => profiles.id, { onDelete: "cascade" }),
    studentNumber: text("student_number").notNull(),
    course: text("course").notNull(),
    yearLevel: smallint("year_level").notNull(),
  },
  table => [uniqueIndex("students_student_number_key").on(table.studentNumber)]
);

export const faculty = pgTable(
  "faculty",
  {
    id: uuid("id")
      .primaryKey()
      .references(() => profiles.id, { onDelete: "cascade" }),
    employeeNumber: text("employee_number").notNull(),
    department: text("department").default("").notNull(),
    position: text("position").default("").notNull(),
    programs: text("programs")
      .array()
      .default(sql`'{}'::text[]`)
      .notNull(),
  },
  table => [
    uniqueIndex("faculty_employee_number_key").on(table.employeeNumber),
    index("faculty_department_idx").on(table.department),
  ]
);

export const criteriaCategories = pgTable("criteria_categories", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  orderIndex: smallint("order_index").notNull(),
});

export const criteria = pgTable(
  "criteria",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => criteriaCategories.id, { onDelete: "restrict" }),
    description: text("description").notNull(),
    weight: numeric("weight", { precision: 5, scale: 2 }).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
  },
  table => [
    index("criteria_category_idx").on(table.categoryId),
    check(
      "criteria_weight_range",
      sql`${table.weight} between 1 and 3 and ${table.weight} = trunc(${table.weight})`
    ),
  ]
);

export const evaluationPeriods = pgTable(
  "evaluation_periods",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    schoolYear: text("school_year").notNull(),
    semester: text("semester").notNull(),
    dueAt: timestamp("due_at", { withTimezone: true }),
    openedAt: timestamp("opened_at", { withTimezone: true }),
    state: text("state").default("draft").notNull(),
    isActive: boolean("is_active").default(true).notNull(),
  },
  table => [
    uniqueIndex("one_operational_evaluation_period")
      .on(sql`true`)
      .where(sql`${table.state} in ('open', 'frozen')`),
  ]
);

export const facultyAssignments = pgTable(
  "faculty_assignments",
  {
    facultyId: uuid("faculty_id")
      .notNull()
      .references(() => faculty.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    periodId: uuid("period_id")
      .notNull()
      .references(() => evaluationPeriods.id, { onDelete: "cascade" }),
    courseCode: text("course_code"),
  },
  table => [
    primaryKey({ columns: [table.facultyId, table.studentId, table.periodId] }),
  ]
);

export const evaluationAssignmentRules = pgTable(
  "evaluation_assignment_rules",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    facultyId: uuid("faculty_id")
      .notNull()
      .references(() => faculty.id, { onDelete: "cascade" }),
    periodId: uuid("period_id")
      .notNull()
      .references(() => evaluationPeriods.id, { onDelete: "cascade" }),
    studentCourse: text("student_course"),
    yearLevel: smallint("year_level"),
    courseCode: text("course_code"),
    ruleKey: text("rule_key")
      .notNull()
      .generatedAlwaysAs(
        sql`coalesce("student_course", '') || '|' || coalesce("year_level"::text, '') || '|' || coalesce("course_code", '')`
      ),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  table => [
    index("assignment_rules_period_faculty_idx").on(
      table.periodId,
      table.facultyId
    ),
    check(
      "assignment_rules_year_level_range",
      sql`${table.yearLevel} is null or ${table.yearLevel} between 1 and 4`
    ),
    uniqueIndex("assignment_rules_unique_key").on(
      table.facultyId,
      table.periodId,
      table.ruleKey
    ),
  ]
);

export const evaluationForms = pgTable(
  "evaluation_forms",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    facultyId: uuid("faculty_id")
      .notNull()
      .references(() => faculty.id, { onDelete: "restrict" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    periodId: uuid("period_id")
      .notNull()
      .references(() => evaluationPeriods.id, { onDelete: "restrict" }),
    overallComment: text("overall_comment"),
    submittedAt: timestamp("submitted_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  table => [
    uniqueIndex("evaluation_once_per_period_key").on(
      table.facultyId,
      table.studentId,
      table.periodId
    ),
  ]
);

export const evaluationScores = pgTable(
  "evaluation_scores",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    formId: uuid("form_id")
      .notNull()
      .references(() => evaluationForms.id, { onDelete: "cascade" }),
    criteriaId: uuid("criteria_id")
      .notNull()
      .references(() => criteria.id, { onDelete: "restrict" }),
    rating: smallint("rating").notNull(),
  },
  table => [
    uniqueIndex("evaluation_score_criterion_key").on(
      table.formId,
      table.criteriaId
    ),
    check("rating_between_one_and_four", sql`${table.rating} between 1 and 4`),
  ]
);

export type Profile = typeof profiles.$inferSelect;
export const periodQuestions = pgTable(
  "period_questions",
  {
    periodId: uuid("period_id")
      .notNull()
      .references(() => evaluationPeriods.id),
    criteriaId: uuid("criteria_id")
      .notNull()
      .references(() => criteria.id),
    categoryId: uuid("category_id").notNull(),
    categoryName: text("category_name").notNull(),
    categoryOrder: smallint("category_order").notNull(),
    description: text("description").notNull(),
    weight: numeric("weight", { precision: 5, scale: 2 }).notNull(),
  },
  table => [primaryKey({ columns: [table.periodId, table.criteriaId] })]
);
export const adminActivity = pgTable("admin_activity", {
  id: uuid("id").defaultRandom().primaryKey(),
  actorId: uuid("actor_id"),
  entity: text("entity").notNull(),
  action: text("action").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
export type Faculty = typeof faculty.$inferSelect;
export type Student = typeof students.$inferSelect;
export type Criterion = typeof criteria.$inferSelect;
