# Vietnamese UI copy review — 02/12/2026

Reviewed the QA application at localhost:3100 as the Manager using the in-app browser: workspace navigation, invitations, teams, my skills, capacity, task list, task details and task creation. Inspected screenshots in light/dark themes, form required-field errors and source strings. No missing Vietnamese diacritics or mojibake observed in the reviewed UI. English QA36 task titles are fixture data, not encoding defects. Native datetime placeholders follow browser locale; application labels already use Vietnamese and GMT+7.

Changes are UI text only:
- Shortened the UUID search placeholder so it fits the header.
- Replaced raw ACTIVE and the IANA timezone identifier in task form guidance with readable Vietnamese.
- Shortened the RACI help, preserving active Manager/team requirements and reason requirements in both deadline-type directions.
- Replaced the technical phrase "tập rỗng" in skill guidance with plain Vietnamese.
- Removed API/backend troubleshooting language from the general protected-route error page.

Verification after these text edits: ESLint PASS; production build/TypeScript PASS; git diff --check PASS. Updated task creation and skills pages visibly verified on the rebuilt QA app. Business logic unchanged; earlier 47 unit tests and 33+6 browser/API/DB checks apply to the logic revision before these copy edits. No new functional test run was required for text-only changes.

The repository now has 10 frontend files to include in the future commit (8 modified tracked files and 2 new files). No commit or push performed. Original user untracked file k UI… remains untouched. Current UI-copy hashes are in logs/frontend-ui-hashes.json; prior manifests identify earlier tested revisions and are retained.
