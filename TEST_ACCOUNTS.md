# Test accounts

These accounts are for local and staging testing only. Do not use them in a
production environment or for real student, faculty, or administrator access.

| Role          | Email                     | Password                  |
| ------------- | ------------------------- | ------------------------- |
| Administrator | `test.admin@olac.local`   | `OLAC-Test-Admin-2026!`   |
| Student       | `test.student@olac.local` | `OLAC-Test-Student-2026!` |
| Faculty       | `test.faculty@olac.local` | `OLAC-Test-Faculty-2026!` |

Run the following command to create or restore the accounts and their related
test records in Supabase:

```bash
bun run seed:test-accounts
```

The student account is assigned to evaluate the test faculty member for the
active evaluation period. The `.local` addresses cannot receive password-reset
emails; use a provisioned real email address when testing the Resend reset flow.
