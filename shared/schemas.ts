import { z } from "zod";
import { FACULTY_PROGRAMS, MAX_COLLEGE_YEAR_LEVEL } from "./const";

export const roleSchema = z.enum(["student", "faculty", "admin"]);
export type Role = z.infer<typeof roleSchema>;

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
});

export const passwordSchema = z.object({
  password: z.string().min(8).max(128),
});

export const emailSchema = z
  .object({
    email: z.string().trim().pipe(z.email()),
    confirmEmail: z.string().trim().pipe(z.email()),
  })
  .refine(
    value => value.email.toLowerCase() === value.confirmEmail.toLowerCase(),
    {
      path: ["confirmEmail"],
      message: "Email addresses must match",
    }
  );

export const createFacultySchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  employeeNumber: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[^@]+$/, "Use an ID without @"),
  department: z.string().trim().min(1).max(120),
  position: z.string().trim().min(1).max(120),
  programs: z.array(z.enum(FACULTY_PROGRAMS)).default([]),
  email: z.email(),
  password: passwordSchema.shape.password.optional(),
});

export const updateFacultySchema = createFacultySchema
  .omit({ email: true, password: true })
  .partial()
  .extend({ programs: z.array(z.enum(FACULTY_PROGRAMS)).optional() })
  .refine(
    value => Object.keys(value).length > 0,
    "At least one field is required"
  );

const collegeYearLevelSchema = z.coerce
  .number()
  .int("Year level must be a whole number")
  .min(1, "Year level must be between 1 and 4")
  .max(MAX_COLLEGE_YEAR_LEVEL, "Year level must be between 1 and 4");

export const createStudentSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  studentNumber: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[^@]+$/, "Use an ID without @"),
  course: z.string().trim().min(1).max(120),
  yearLevel: collegeYearLevelSchema,
  email: z.email(),
  password: passwordSchema.shape.password.optional(),
});

export const rosterStudentSchema = createStudentSchema.omit({
  email: true,
  password: true,
});
export const rosterFacultySchema = createFacultySchema
  .omit({ email: true, password: true })
  .partial({
    employeeNumber: true,
    department: true,
    position: true,
  });

export const updateStudentSchema = createStudentSchema
  .omit({ email: true, password: true })
  .partial()
  .refine(
    value => Object.keys(value).length > 0,
    "At least one field is required"
  );

export const criterionSchema = z.object({
  categoryId: z.uuid(),
  description: z.string().trim().min(1).max(500),
  weight: z.coerce
    .number()
    .int("Weight must be a whole number")
    .min(1, "Weight must be between 1 and 3")
    .max(3, "Weight must be between 1 and 3"),
  isActive: z.boolean().optional(),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1).max(120),
  orderIndex: z.coerce.number().int().min(0).max(100),
});

export const resourceIdSchema = z.object({ id: z.uuid() });
export const resetSubmissionSchema = z.strictObject({
  reason_category: z.enum([
    "technical_issue",
    "accidental_submission",
    "student_requested_reset",
    "authorized_test_reset",
    "administrative_correction",
  ]),
});
export const archiveSchema = z.object({ archived: z.boolean() });
export const periodSchema = z.object({
  schoolYear: z.string().trim().min(4).max(30),
  semester: z.string().trim().min(1).max(80),
  state: z.enum(["draft", "open", "frozen", "closed"]),
  dueAt: z.iso.datetime({ offset: true }).nullable(),
});
export const assignmentSchema = z.object({
  facultyId: z.uuid(),
  studentId: z.uuid(),
  periodId: z.uuid(),
  courseCode: z.string().trim().max(80).optional(),
});
export const bulkAssignmentSchema = z.object({
  facultyId: z.uuid(),
  periodId: z.uuid(),
  studentCourse: z.string().trim().max(120).optional(),
  yearLevel: collegeYearLevelSchema.optional(),
  courseCode: z.string().trim().max(80).optional(),
});
export const updateCriterionSchema = criterionSchema
  .partial()
  .refine(
    value => Object.keys(value).length > 0,
    "At least one field is required"
  );

export const submitEvaluationSchema = z
  .object({
    facultyId: z.uuid(),
    periodId: z.uuid(),
    scores: z
      .array(
        z.object({
          criteriaId: z.uuid(),
          rating: z.union([
            z.literal(1),
            z.literal(2),
            z.literal(3),
            z.literal(4),
          ]),
        })
      )
      .min(1),
    overallComment: z.string().trim().max(2000).optional(),
  })
  .superRefine((value, ctx) => {
    if (
      new Set(value.scores.map(score => score.criteriaId)).size !==
      value.scores.length
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["scores"],
        message: "Each criterion may be rated only once",
      });
    }
  });

export const listQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  department: z.string().trim().max(120).optional(),
  periodId: z.uuid().optional(),
});

export const studentListQuerySchema = listQuerySchema.extend({
  course: z.string().trim().max(120).optional(),
  yearLevel: collegeYearLevelSchema.optional(),
  status: z.enum(["all", "active", "archived"]).default("all"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(10).max(100).default(25),
});

export const facultyListQuerySchema = listQuerySchema.extend({
  status: z.enum(["all", "active", "archived"]).default("all"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(10).max(100).default(25),
});

export type SubmitEvaluationInput = z.infer<typeof submitEvaluationSchema>;
