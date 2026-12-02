# ScoreTrack — free Firebase Spark version
Keep your existing Firebase project and config.js. This is a prototype; use fictional data until security and live functionality are tested.

## GitHub Pages deployment
Source code is committed to the main branch. Before enabling GitHub Pages, publish firestore.rules to the matching Firebase project, test permissions using fictional records, and add the GitHub Pages hostname to Firebase Authentication Authorized domains. The source repository alone does not deploy Firestore rules. No paid Cloud Functions are used.

## Upgrade
1. Back up your current project folder. Copy index.html, app.js and firestore.rules from this ZIP into it. This ZIP already includes your existing Firebase configuration. Open the extracted folder directly.
2. In Firebase Console > Firestore Database > Rules, replace the rules with the contents of firestore.rules and Publish. No Cloud Functions, CLI or billing required.
3. Open index.html with Live Server and sign in as administrator. Re-save every existing teacher assignment to create the teacherSections index used by the new rules. If removing assignments manually, remove obsolete teacherSections entries when no assignments remain.
4. Open Assign class adviser, choose a teacher and section, and save. Each teacher can have one advisory section and multiple teaching assignments.
5. Sign in as that teacher, open My Advisory Class, enter a fictional student's name, unique email and temporary password (12+ characters), and create the account. A secondary Firebase app creates the login without signing out the adviser. The adviser then writes the student profile for their assigned section only.
6. If the login is created but profile saving fails, an administrator must register the reported UID in the dashboard or remove the unused Authentication account in Firebase Console. Auth and Firestore writes are not atomic. Students should change temporary passwords via a password reset email sent by the administrator.
7. Test teacher score entry, student login, CSV export, and negative access tests (another student's scores, unrelated section, unauthorized profile creation). Existing records stay in Firestore. JavaScript syntax checked only; live tests and rules emulator tests are still required.
8. Upload index.html, app.js and your configured config.js to your GitHub Pages repository. Never upload passwords, actual student records or service account keys. Add your github.io hostname to Authentication authorized domains if needed.

## Free-version limitations
Email/password self-signup is enabled at Firebase Auth level: outsiders may create unassigned Auth accounts, but cannot grant themselves a profile or access scores under these rules. Advisers can create student profiles only in their advisory section, but the rules cannot verify that a newly supplied UID belongs to an actual newly created Auth account. No privileged backend is used. Review these limitations and test rules before real school deployment. Spark quotas apply; no paid Cloud Functions are needed. Existing teacher access index must be kept in sync with assignments. No final grades are calculated.

## Administrator management update
Edit names without changing document IDs. Linked display names in assignments and score records are updated in one batch (maximum 450 writes). Edit or delete teaching assignments only if no scores are linked. Delete profiles, subjects or sections only if no linked records are found. These dependency checks are dashboard checks, not transactional referential integrity; avoid concurrent administrative changes. Deactivate/reactivate non-admin profiles to block/restore database access while preserving records. Deactivation does not disable Firebase Authentication itself, and already displayed data cannot be remotely erased. Profile deletion does not delete the Auth login; remove that separately in Firebase Console. Admins can read score records for dependency checks and name corrections. Test using fictional accounts, including deactivated accounts and assignment removal. Rules have not been emulator-tested or deployed.

## Beginner-friendly class masterlist update
Teachers can search only assigned sections and subjects, see the section masterlist, enter scores beside students, save an entire class at once, review records by category, correct mistakes, and export CSV. Teachers may register a student in an assigned section using a temporary login. Student accounts must not be duplicated by multiple teachers. This remains a prototype: Firestore rules must be republished and access tested with fake students before storing real records. Registration through Firebase Email/Password is not an atomic Auth+Firestore operation, so failed profiles require manual admin cleanup. Only use the free Spark plan quotas.

## December 2026 interface redesign
The teacher dashboard now shows clickable class cards. Open a class to see a spreadsheet-style student masterlist, save scores in a batch, review existing scores by category, correct/delete records, register students in the assigned section, or export CSV. Student view groups scores by subject and category. No grades are computed. The code was syntax checked, but security rules and live access have not been tested end-to-end; use fictional information until they pass.
