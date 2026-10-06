import { describe, expect, it } from "vitest";
import {
  criterionSchema,
  createStudentSchema,
  submitEvaluationSchema,
  updateFacultySchema,
} from "./schemas";

const facultyId = "b0b1b649-9c6e-4565-a2f4-2e6ae4703a6a";
const criterionId = "6f6220e1-3298-4cde-b3c8-0a12bfb5591d";

describe("evaluation input contracts", () => {
  it("accepts one rating per criterion", () => {
    const result = submitEvaluationSchema.safeParse({
      facultyId,
      periodId: facultyId,
      scores: [{ criteriaId: criterionId, rating: 4 }],
      overallComment: "Clear explanations and helpful feedback.",
    });

    expect(result.success).toBe(true);
  });

  it("rejects duplicate ratings for the same criterion", () => {
    const result = submitEvaluationSchema.safeParse({
      facultyId,
      periodId: facultyId,
      scores: [
        { criteriaId: criterionId, rating: 3 },
        { criteriaId: criterionId, rating: 4 },
      ],
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(
      "Each criterion may be rated only once"
    );
  });

  it("requires a meaningful faculty update", () => {
    expect(updateFacultySchema.safeParse({}).success).toBe(false);
    expect(updateFacultySchema.safeParse({ programs: [] }).success).toBe(true);
  });

  it("limits college students to Years 1 through 4", () => {
    const student = {
      fullName: "College Student",
      studentNumber: "S-100",
      course: "BS Computer Science",
      email: "student@example.com",
    };

    expect(
      createStudentSchema.safeParse({ ...student, yearLevel: 1 }).success
    ).toBe(true);
    expect(
      createStudentSchema.safeParse({ ...student, yearLevel: 4 }).success
    ).toBe(true);
    expect(
      createStudentSchema.safeParse({ ...student, yearLevel: 5 }).success
    ).toBe(false);
  });

  it("accepts only whole-number relative weights from 1 to 3", () => {
    const baseQuestion = {
      categoryId: facultyId,
      description: "Clear explanation",
    };

    expect(
      criterionSchema.safeParse({ ...baseQuestion, weight: 1 }).success
    ).toBe(true);
    expect(
      criterionSchema.safeParse({ ...baseQuestion, weight: 3 }).success
    ).toBe(true);
    expect(
      criterionSchema.safeParse({ ...baseQuestion, weight: 0 }).success
    ).toBe(false);
    expect(
      criterionSchema.safeParse({ ...baseQuestion, weight: 1.5 }).success
    ).toBe(false);
    expect(
      criterionSchema.safeParse({ ...baseQuestion, weight: 4 }).success
    ).toBe(false);
  });
});
