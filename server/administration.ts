import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { HTTPException } from "hono/http-exception";
import {
  archiveSchema,
  assignmentSchema,
  passwordSchema,
  periodSchema,
  resourceIdSchema,
} from "@shared/schemas";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AuthProfile } from "./supabase";
import { adminClientOrThrow } from "./http";
import { deleteAccount } from "./account-deletion";

export const administration = new Hono<{
  Variables: { profile: AuthProfile; supabase: SupabaseClient };
}>();
administration.use("*", async (c, next) => {
  if (c.get("profile").role !== "admin")
    throw new HTTPException(403, { message: "Administrator access required" });
  await next();
});
function checked<T>(result: { data: T; error: { message: string } | null }) {
  if (result.error)
    throw new HTTPException(400, { message: result.error.message });
  return result.data;
}
administration.get("/accounts", async c =>
  c.json({
    data: checked(
      await c
        .get("supabase")
        .from("profiles")
        .select("id,full_name,role,archived_at")
        .order("full_name")
    ),
  })
);
administration.patch(
  "/accounts/:id",
  zValidator("param", resourceIdSchema),
  zValidator("json", archiveSchema),
  async c => {
    checked(
      await c.get("supabase").rpc("archive_account", {
        p_id: c.req.valid("param").id,
        p_archive: c.req.valid("json").archived,
      })
    );
    return c.json({ success: true });
  }
);
administration.delete(
  "/accounts/:id",
  zValidator("param", resourceIdSchema),
  async c => {
    await deleteAccount(
      c.get("supabase"),
      adminClientOrThrow(),
      c.req.valid("param").id
    );
    return c.json({ success: true });
  }
);
administration.patch(
  "/accounts/:id/password",
  zValidator("param", resourceIdSchema),
  zValidator("json", passwordSchema),
  async c => {
    const result = await adminClientOrThrow().auth.admin.updateUserById(
      c.req.valid("param").id,
      { password: c.req.valid("json").password }
    );
    if (result.error)
      throw new HTTPException(400, { message: result.error.message });
    return c.json({ success: true });
  }
);
administration.get("/activity", async c =>
  c.json({
    data: checked(
      await c
        .get("supabase")
        .from("admin_activity")
        .select("id,entity,action,created_at")
        .order("created_at", { ascending: false })
        .limit(20)
    ),
  })
);
administration.post("/periods", zValidator("json", periodSchema), async c => {
  const p = c.req.valid("json");
  return c.json(
    {
      data: checked(
        await c
          .get("supabase")
          .from("evaluation_periods")
          .insert({
            school_year: p.schoolYear,
            semester: p.semester,
            is_active: p.isActive,
            due_at: p.dueAt,
          })
          .select()
          .single()
      ),
    },
    201
  );
});
administration.patch(
  "/periods/:id",
  zValidator("param", resourceIdSchema),
  zValidator("json", periodSchema),
  async c => {
    const p = c.req.valid("json");
    return c.json({
      data: checked(
        await c
          .get("supabase")
          .from("evaluation_periods")
          .update({
            school_year: p.schoolYear,
            semester: p.semester,
            is_active: p.isActive,
            due_at: p.dueAt,
          })
          .eq("id", c.req.valid("param").id)
          .select()
          .single()
      ),
    });
  }
);
administration.post(
  "/assignments",
  zValidator("json", assignmentSchema),
  async c => {
    const a = c.req.valid("json");
    return c.json(
      {
        data: checked(
          await c
            .get("supabase")
            .from("faculty_assignments")
            .insert({
              faculty_id: a.facultyId,
              student_id: a.studentId,
              period_id: a.periodId,
              course_code: a.courseCode,
            })
            .select()
            .single()
        ),
      },
      201
    );
  }
);
administration.patch(
  "/assignments",
  zValidator("json", assignmentSchema),
  async c => {
    const a = c.req.valid("json");
    return c.json({
      data: checked(
        await c
          .get("supabase")
          .from("faculty_assignments")
          .update({ course_code: a.courseCode ?? null })
          .eq("faculty_id", a.facultyId)
          .eq("student_id", a.studentId)
          .eq("period_id", a.periodId)
          .select()
          .single()
      ),
    });
  }
);
administration.delete(
  "/assignments",
  zValidator("json", assignmentSchema),
  async c => {
    const a = c.req.valid("json");
    checked(
      await c
        .get("supabase")
        .from("faculty_assignments")
        .delete()
        .eq("faculty_id", a.facultyId)
        .eq("student_id", a.studentId)
        .eq("period_id", a.periodId)
    );
    return c.body(null, 204);
  }
);
