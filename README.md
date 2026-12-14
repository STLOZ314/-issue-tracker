# Issue Tracker

A RESTful API issue tracker built with Node.js, Express, TypeScript, and React.

The public IssueForge welcome page is available at `/welcome`; new users can register at `/sign-up`.
New accounts can view issues; a Technical Manager must assign a role before they can make changes.
The signed-in workspace brings issues, search, the board, dashboard, and workload together in the navigation.
The welcome page describes the roles and their permissions. Search's Clear filters button resets the
query, filters, sort, and page. Technical Managers can use `/roles` to assign or remove another
account's team role; they cannot change their own role. Some actions on existing issues also depend
on ownership or assignment. The API protects both the
paginated user list (`GET /users?page=1`) and role changes (`PATCH /users/:id/role`).

## Live Deployment

- **Cloud Run Service URL**: https://issue-tracker-517911843323.us-central1.run.app
- **Health Check**: https://issue-tracker-517911843323.us-central1.run.app/health
- **Issues Endpoint**: https://issue-tracker-517911843323.us-central1.run.app/issues

Live: https://issue-tracker-517911843323.us-central1.run.app (sign-in, roles and ownership, Lab 05-04)

The live service is backed by the MongoDB Atlas `issueTracker.issues` collection.

## Sign-in

### Story points and workload

The protected Workload page totals estimated points for open and in-progress issues by assignee,
with unassigned work shown separately. Any signed-in user can view the totals; Technical Managers
can set or clear whole-number estimates from 0 to 100. Estimates are saved on issues and survive refresh.
The API exposes `GET /api/workload`, `GET /api/workload/issues?page=1`, and
`PUT` or `DELETE /api/workload/issues/:id/estimate`; the PUT body is `{"storyPoints": 3}`.

### AI title suggestions

Signed-in users with one of the five roles can request a title suggestion while editing an issue.
The helper uses the saved issue text; Accept only fills the form, and Save changes is still required.
Configure `GROQ_API_KEY` privately in the server environment (and on Cloud Run for deployment).
The authenticated `POST /issues/:id/title-suggestion` endpoint accepts an empty JSON object,
requires `ai:rewriteTitle`, and returns a validated title and reason without saving the issue.

Email/password authentication is provided by Better Auth 1.7.7 and stored in the
same MongoDB database (`issueTracker`). Configure these environment variables
before starting the server:

- `BETTER_AUTH_SECRET`: a private random value at least 32 characters long.
  Generate one with
  `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
- `BETTER_AUTH_URL`: the API's base URL, such as `http://localhost:3000`.
- `CLIENT_ORIGIN`: the allowed front-end origin, such as
  `http://localhost:5173`. Do not include a path.

The API exposes Better Auth's email/password endpoints:

- `POST /api/auth/sign-up/email` creates an account and starts a session.
- `POST /api/auth/sign-in/email` signs in and starts a session.
- `GET /api/auth/get-session` returns the current session, or `null`.
- `POST /api/auth/sign-out` ends the current session.

Send `{"name":"Alex Example","email":"alex@example.com","password":"a-long-password"}`
to sign up, or `{"email":"alex@example.com","password":"a-long-password"}` to
sign in. Retain the returned cookie for subsequent requests. The landing page
remains public. Authentication does not yet define roles or permissions.

### Protected issue routes

All `/issues` endpoints require a valid Better Auth session and return
`401 {"error":"Please sign in first"}` when the request has no valid session.
The authenticated user's id and name populate `req.user` and are used for
issue authorship and activity attribution. `/`, `/health`, and `/api/auth/*`
remain public so visitors can reach the application and sign in.

## Module 4 Deployment — 2026-10-07

Deployed current `main` source to revision `issue-tracker-00006-s5z`. Cloud Build `68a78faf-1dbc-4da6-ad75-01d6e22551bd` completed with `SUCCESS`.

Live checks passed: status and combined filters returned matching issues; mixed-case `?q=oRcHiD` matched words in both titles and descriptions; `?sort=-createdOn` was newest-first; page 1 and page 2 returned distinct batches; invalid sort and `limit=51` each returned 400 `ValidationFailed`. Temporary verification issues were deleted after testing.
