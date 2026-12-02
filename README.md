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

## Administrator-owned section masterlists (latest update)
1. Sign in as Administrator. Create sections and subjects, then assign teachers a subject and section.
2. Expand **Section Masterlists (Administrator)**. Choose a section and paste student names one per line. Select **Add to Masterlist**. A name here is a roster entry; it does not create a Firebase Authentication login yet.
3. Edit a misspelled name with **Edit**. You can remove an unlinked entry only before scores have been saved.
4. Sign in as an assigned teacher. Search the section name, choose the subject, and see the full masterlist automatically. The spreadsheet has student rows and four category columns: Activities, Quiz, Summative Test and Exam. Set record titles and maximum scores above each column and click **Save Class Records**. Existing score records remain.
5. To give a student access to their own scores, the administrator uses **Create login** next to that roster entry (unique email plus temporary password). The new account is linked to the existing roster entry and its scores, so teachers do not re-enter records. No final grades are calculated.
6. **Security caution:** GitHub updates do not deploy Firestore rules. Republish the repository's current firestore.rules under Firebase Console → Firestore Database → Rules. Test with fictional accounts, including students in other sections, before using real names or grades. The new Firestore rules have not been emulator-tested and the live Firebase deployment has not been verified. Spark plan quotas apply. Student login creation is a two-stage Auth/Firestore operation; if a profile write fails, administrator reconciliation is required.

## New simplified setup — Student IDs and scorebook
The administrator adds section masterlists using lines in the format `Student ID, Full Name`. Teacher accounts can be assigned an advisory section and multiple subject/section teaching assignments. The teacher searches an assigned section, selects the subject, enters category, activity/record name, highest possible score, and date above an Excel-like grid, then saves student scores beside the masterlist names. Student view continues to group score records by subject and category. No averages/final grades.

**Account protection:** Student IDs are NOT passwords. The final five digits are predictable and unsafe. The Create login action prompts for a real student email, generates a strong temporary password, and links the account to the existing masterlist so student scores stay attached. The administrator must share the password privately. The Auth/Firestore actions are not atomic; failure may require manual repair in Firebase. Test with fictional IDs first. Publishing GitHub code does not publish Firestore rules. This is a prototype, not a security-certified student information system.


## Temporary student passwords
When Administrator clicks Create login, the system generates an easier-to-recognize temporary password in the format `SURNAME-XXXXXXXX` (eight randomly generated uppercase letters/digits). For example `SANTOS-K7M2P9Q4`. It deliberately does **not** use the student's ID digits because those can be guessed. Administrator should share the password privately and have the student change it using Firebase password-reset procedures. Older accounts keep their existing passwords; this only applies to newly created logins.


## Latest student password process
Students do not need to remember a randomly generated password or use the predictable last digits of their student ID. The administrator enters a student email under Create login, and the website sends a Firebase password-setup/reset email so the student can choose a personal password. The student can also click Set or reset password on the login page. A randomly created credential is used internally but is never shown or shared. Existing accounts retain their current passwords until reset. This workflow requires Firebase Email/Password Auth and working email delivery; test with fictional accounts. The Auth and Firestore operations are not atomic, and security tests are still required.
