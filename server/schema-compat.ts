type SupabaseSchemaError = {
  code?: string;
  message?: string;
};

const missingSchemaCodes = new Set([
  "42703",
  "PGRST200",
  "PGRST202",
  "PGRST204",
]);

export function isLegacySchemaError(error: SupabaseSchemaError | null) {
  if (!error || process.env.NODE_ENV !== "development") return false;
  if (error.code && missingSchemaCodes.has(error.code)) return true;
  return /column .* does not exist|schema cache|could not find the function/i.test(
    error.message ?? ""
  );
}
