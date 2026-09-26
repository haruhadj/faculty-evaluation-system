import "dotenv/config";
import assert from "node:assert/strict";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

type PurgeScope = {
  userIds: string[];
  periodIds: string[];
};

const requiredEnvironment = (name: string) => {
  const value = process.env[name]?.trim();
  assert(value, `${name} is required`);
  return value;
};

const commaSeparatedEnvironment = (name: string) => {
  const values = requiredEnvironment(name)
    .split(",")
    .map(value => value.trim())
    .filter(Boolean);
  assert(values.length > 0, `${name} must include at least one value`);
  assert.equal(
    new Set(values).size,
    values.length,
    `${name} contains duplicates`
  );
  return values;
};

const supabase = createClient(
  requiredEnvironment("NEXT_PUBLIC_SUPABASE_URL"),
  requiredEnvironment("SUPABASE_SERVICE_ROLE_KEY"),
  { auth: { persistSession: false, autoRefreshToken: false } }
);

const targetEmails = commaSeparatedEnvironment("PILOT_PURGE_USER_EMAILS").map(
  email => email.toLowerCase()
);
const periodIds = commaSeparatedEnvironment("PILOT_PURGE_PERIOD_IDS");
const preservedAdminEmail = requiredEnvironment(
  "PILOT_PURGE_ADMIN_EMAIL"
).toLowerCase();
const isDestructiveRun = process.env.CONFIRM_PILOT_PURGE === "yes";

async function listUsers(client: SupabaseClient) {
  const users = [];
  for (let page = 1; ; page += 1) {
    const result = await client.auth.admin.listUsers({ page, perPage: 1000 });
    if (result.error) throw result.error;
    users.push(...result.data.users);
    if (result.data.users.length < 1000) return users;
  }
}

async function countRows(table: string, query: any) {
  const result = await query;
  if (result.error) throw result.error;
  return { table, count: result.count ?? 0 };
}

async function resolveScope(): Promise<PurgeScope> {
  assert(
    !targetEmails.includes(preservedAdminEmail),
    "PILOT_PURGE_USER_EMAILS must not include PILOT_PURGE_ADMIN_EMAIL"
  );
  const users = await listUsers(supabase);
  const targetUsers = targetEmails.map(email => {
    const user = users.find(
      candidate => candidate.email?.toLowerCase() === email
    );
    assert(user, `No Auth user exists for ${email}`);
    return user;
  });
  const profiles = await supabase
    .from("profiles")
    .select("id,role")
    .in(
      "id",
      targetUsers.map(user => user.id)
    );
  if (profiles.error) throw profiles.error;
  assert.equal(
    profiles.data.length,
    targetUsers.length,
    "Every target Auth user must have a profile"
  );
  assert(
    profiles.data.every(profile => profile.role !== "admin"),
    "Pilot purge refuses to remove administrator accounts"
  );

  const userIds = targetUsers.map(user => user.id);
  const [forms, assignments] = await Promise.all([
    supabase
      .from("evaluation_forms")
      .select("student_id,faculty_id,period_id")
      .in("period_id", periodIds),
    supabase
      .from("faculty_assignments")
      .select("student_id,faculty_id,period_id")
      .in("period_id", periodIds),
  ]);
  if (forms.error) throw forms.error;
  if (assignments.error) throw assignments.error;

  const hasUnlistedPerson = [...forms.data, ...assignments.data].some(
    record =>
      !userIds.includes(record.student_id) ||
      !userIds.includes(record.faculty_id)
  );
  assert(
    !hasUnlistedPerson,
    "Every student and faculty account in PILOT_PURGE_PERIOD_IDS must be listed in PILOT_PURGE_USER_EMAILS"
  );

  const targetForms = await supabase
    .from("evaluation_forms")
    .select("period_id")
    .or(
      `student_id.in.(${userIds.join(",")}),faculty_id.in.(${userIds.join(",")})`
    );
  if (targetForms.error) throw targetForms.error;
  assert(
    targetForms.data.every(form => periodIds.includes(form.period_id)),
    "Every evaluation response for a targeted account must be in PILOT_PURGE_PERIOD_IDS"
  );

  return { userIds, periodIds };
}

async function reportCounts(scope: PurgeScope) {
  const formFilter = `student_id.in.(${scope.userIds.join(",")}),faculty_id.in.(${scope.userIds.join(",")}),period_id.in.(${scope.periodIds.join(",")})`;
  const counts = await Promise.all([
    countRows(
      "auth users",
      Promise.resolve({ data: null, error: null, count: scope.userIds.length })
    ),
    countRows(
      "profiles",
      supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .in("id", scope.userIds)
    ),
    countRows(
      "students",
      supabase
        .from("students")
        .select("id", { count: "exact", head: true })
        .in("id", scope.userIds)
    ),
    countRows(
      "faculty",
      supabase
        .from("faculty")
        .select("id", { count: "exact", head: true })
        .in("id", scope.userIds)
    ),
    countRows(
      "evaluation forms",
      supabase
        .from("evaluation_forms")
        .select("id", { count: "exact", head: true })
        .or(formFilter)
    ),
    countRows(
      "faculty assignments",
      supabase
        .from("faculty_assignments")
        .select("faculty_id", { count: "exact", head: true })
        .or(
          `student_id.in.(${scope.userIds.join(",")}),faculty_id.in.(${scope.userIds.join(",")}),period_id.in.(${scope.periodIds.join(",")})`
        )
    ),
    countRows(
      "assignment rules",
      supabase
        .from("evaluation_assignment_rules")
        .select("id", { count: "exact", head: true })
        .or(
          `faculty_id.in.(${scope.userIds.join(",")}),period_id.in.(${scope.periodIds.join(",")})`
        )
    ),
    countRows(
      "period questions",
      supabase
        .from("period_questions")
        .select("period_id", { count: "exact", head: true })
        .in("period_id", scope.periodIds)
    ),
    countRows(
      "evaluation periods",
      supabase
        .from("evaluation_periods")
        .select("id", { count: "exact", head: true })
        .in("id", scope.periodIds)
    ),
    countRows(
      "pilot audit events",
      supabase
        .from("admin_activity")
        .select("id", { count: "exact", head: true })
        .or(
          `actor_id.in.(${scope.userIds.join(",")}),target_id.in.(${scope.userIds.join(",")})`
        )
    ),
  ]);
  for (const { table, count } of counts) console.log(`${table}: ${count}`);
}

async function deleteRows(table: string, query: any) {
  const result = await query;
  if (result.error) throw result.error;
  console.log(`Deleted ${table}.`);
}

async function purge(scope: PurgeScope) {
  const scopedForms = `student_id.in.(${scope.userIds.join(",")}),faculty_id.in.(${scope.userIds.join(",")}),period_id.in.(${scope.periodIds.join(",")})`;
  await deleteRows(
    "pilot audit events",
    supabase
      .from("admin_activity")
      .delete()
      .or(
        `actor_id.in.(${scope.userIds.join(",")}),target_id.in.(${scope.userIds.join(",")})`
      )
  );
  await deleteRows(
    "evaluation forms",
    supabase.from("evaluation_forms").delete().or(scopedForms)
  );
  await deleteRows(
    "assignment rules",
    supabase
      .from("evaluation_assignment_rules")
      .delete()
      .or(
        `faculty_id.in.(${scope.userIds.join(",")}),period_id.in.(${scope.periodIds.join(",")})`
      )
  );
  await deleteRows(
    "faculty assignments",
    supabase
      .from("faculty_assignments")
      .delete()
      .or(
        `student_id.in.(${scope.userIds.join(",")}),faculty_id.in.(${scope.userIds.join(",")}),period_id.in.(${scope.periodIds.join(",")})`
      )
  );
  await deleteRows(
    "period questions",
    supabase.from("period_questions").delete().in("period_id", scope.periodIds)
  );
  await deleteRows(
    "evaluation periods",
    supabase.from("evaluation_periods").delete().in("id", scope.periodIds)
  );
  await deleteRows(
    "students",
    supabase.from("students").delete().in("id", scope.userIds)
  );
  await deleteRows(
    "faculty",
    supabase.from("faculty").delete().in("id", scope.userIds)
  );
  await deleteRows(
    "profiles",
    supabase.from("profiles").delete().in("id", scope.userIds)
  );
  for (const userId of scope.userIds) {
    const result = await supabase.auth.admin.deleteUser(userId);
    if (result.error) throw result.error;
  }
  console.log("Deleted scoped Auth users.");
}

const scope = await resolveScope();
console.log(
  isDestructiveRun ? "Pilot purge counts:" : "Pilot purge dry-run counts:"
);
await reportCounts(scope);

if (!isDestructiveRun) {
  console.log(
    "Dry run only. Set CONFIRM_PILOT_PURGE=yes to execute this exact scope."
  );
} else {
  await purge(scope);
  console.log(
    "Pilot purge completed. Managed backups remain subject to their configured retention window."
  );
}
