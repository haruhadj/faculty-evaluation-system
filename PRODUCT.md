# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

TypeScript, React 19, Vite, Tailwind CSS, Hono, Zod, Supabase Auth/Postgres/Storage, and Drizzle ORM for the PostgreSQL schema and migrations.

## Users

- Students see assigned faculty, complete one confidential evaluation per faculty and term, and confirm their submission history.
- Faculty privately read their own aggregated results and criterion-level trends.
- College administrators maintain people and questionnaires, monitor completion, and produce defensible performance reports.

## Product Purpose

Replace the college department's paper evaluation process with a reliable, understandable system for structured student feedback, administrative monitoring, and faculty development.

## Positioning

The product treats evaluation as an institutional feedback process rather than a consumer rating: a four-point, weighted questionnaire produces private, contextualized results without gamification or public faculty leaderboards.

## Operating Context

Our Lady of Assumption College Inc. runs evaluations by semester. Students commonly submit on phones between classes; administrators work in dense record and monitoring views for longer sessions; faculty read results as sensitive professional feedback.

## Capabilities and Constraints

- Roles are `student`, `faculty`, and `admin`, backed by Supabase Auth profiles and enforced again in Hono middleware.
- Evaluation dimensions are Academic Performance, Learning Experience, and Student Attitude.
- The rating scale is 1–4 with no neutral value. Interpretation bands are 3.25–4.00 Strongly Agree, 2.50–3.24 Agree, 1.75–2.49 Disagree, and 1.00–1.74 Strongly Disagree.
- A student may evaluate a faculty member only once per evaluation period; submissions are final and their form plus scores must be committed atomically.
- Payroll, recruitment, promotion, peer evaluation, self-assessment, and 360-degree feedback are outside scope.
- Supabase database credentials beyond the public project URL/key are not assumed. Direct Drizzle migrations require `DATABASE_URL`; privileged user administration requires `SUPABASE_SERVICE_ROLE_KEY`.

## Brand Commitments

Use the full institution name, an institutional but humane voice, and the college's blue-and-gold heraldic cue with restraint. Copy is plain, active, and specific: “Submit evaluation” and “Evaluation submitted,” never generic workflow jargon or celebratory gamification.

## Evidence on Hand

- Product and domain specification: `context/init-prompt.xml`
- UI/UX brief and realistic content: `context/frontend-design-prompt.xml`
- No official seal asset or approved production logo file is present; do not fabricate one.

## Product Principles

- Make sensitive feedback feel credible, calm, and confidential.
- Make the repeated rating decision unmistakable on a phone.
- Optimize administrative surfaces for scanning and correction.
- Explain scores in context, never as public competition.
- Enforce finality and role boundaries in both the API and database.

## Accessibility & Inclusion

Support keyboard navigation, visible focus, sufficient contrast, non-color status labels, reduced motion, and a mobile-first evaluation flow.
