# Ever After planner deployment

## What to ship

All editions use the same existing HTML, CSS, forms and calculations. The root index.html is the original standalone download. Serve the generated folder for a PWA. Opening a file directly cannot install a service worker.

| Edition | Build command | Publish directory | Vercel config |
| --- | --- | --- | --- |
| Free Demo | `npm run build:demo` | dist/demo | vercel.demo.json |
| Buyer | `npm run build:buyer` | dist/buyer | vercel.buyer.json |
| Online | `npm run build:online` | dist/online | vercel.online.json |

The demo starts with sample data. Edits use tab session storage, which browsers can restore. Documents, inspiration, seating charts, backup, restore and guest CSV export are restricted. These are demonstration controls only. A public static app cannot enforce paid entitlements.

The buyer edition keeps all tools, local storage and the existing sample wedding. Use Settings → Delete all data to clear samples before starting. No identity provider or server storage is used. Anyone who receives the buyer URL can use it. Distribute privately if required.

The online edition starts with a blank plan after login. It uses Firebase email/password authentication and Cloud Firestore, with no Supabase integration. Online API requests are excluded from service worker caching.

## Build and verify

Use Node.js 24.12 or later in the 24.x line and npm. From the source folder run

```sh
npm ci
npm run build
npm test
```

The test script needs Microsoft Edge installed, or set BROWSER_CHANNEL to chrome for an installed Chrome browser. It uses ephemeral localhost servers, disposable profiles and a separate .test-online build with simulated Firebase responses. No real credentials are needed. It checks install help, manifest icons, service worker control, offline edits and reloads, edition restrictions, sign-in, sync, sign-out, cloud retrieval and a conflict. The simulation does not test the deployed security rules.

For a local browser preview, run `npx serve dist/buyer` and open the localhost URL. Preview one edition per port to isolate browser storage and service workers. The build outputs include the exact static files, licenses, manifest, service worker, icons and a static Vercel config. Do not publish the source directory.

## Configure the online edition

1. Use a dedicated Firebase project. Register a web app, enable Email/Password under Authentication, and create the default Firestore database in production mode. Choose a region appropriate for the people using it.
2. Review firestore.rules and firestore.indexes.json. Use a dedicated empty database because the included rules deny access outside this planner. With the Firebase CLI authenticated to the correct project, run `firebase deploy --only firestore:rules,firestore:indexes --project YOUR_PROJECT_ID` from the source directory. Do not deploy these rules over unrelated applications.
3. In the online Vercel project only, set the four variables below using the Firebase web app configuration. Use a separate development project for previews. Add the exact deployment host to Firebase Authentication authorized domains. Configure password reset emails, password policy, quotas and budget alerts.
4. Rebuild the online app. The web configuration is public client metadata. Never supply a service account, admin credential or private key. Firestore rules are the access boundary. For local builds export the same variables in the terminal before building. The script reads process environment variables directly.
5. Without all four variables, local builds with no configuration show a setup message. Partial configuration or missing configuration on Vercel fails the build. Set REQUIRE_CLOUD=1 for the same strict check in other release pipelines. Never publish the unconfigured preview as a working online service.

| Environment variable | Firebase web field |
| --- | --- |
| FIREBASE_API_KEY | apiKey |
| FIREBASE_AUTH_DOMAIN | authDomain |
| FIREBASE_PROJECT_ID | projectId |
| FIREBASE_APP_ID | appId |

## Three independent Vercel deployments

Create three separate Vercel projects, each with its own HTTPS host and project ID. Use a stable production host per edition. Each app owns its origin root and service worker scope. Do not combine the builds under one origin.

For Git deployments use three independent checkouts or deployment branches of the same source revision. Copy the matching vercel.EDITION.json to vercel.json at the project root in each checkout before importing. Use the Other framework preset and Node 24.x. The selected config supplies the build command, publish directory and HTTP headers. Keep the configurations separate when promoting another revision.

Alternatively use the Vercel CLI from the same source folder with three existing project IDs. Authenticate first and set VERCEL_ORG_ID to your team ID. Set the three project identifiers in your shell. These examples use POSIX shell syntax.

```sh
VERCEL_PROJECT_ID="$DEMO_PROJECT_ID" vercel deploy --local-config vercel.demo.json
VERCEL_PROJECT_ID="$BUYER_PROJECT_ID" vercel deploy --local-config vercel.buyer.json
VERCEL_PROJECT_ID="$ONLINE_PROJECT_ID" vercel deploy --local-config vercel.online.json
```

Check the project names and preview URLs. Repeat with --prod for each approved release. For PowerShell set `$env:VERCEL_PROJECT_ID` separately before each CLI command. Use a separate CI job per project with assigned IDs. Keep credentials out of source and browser code. The CLI examples assume the Vercel projects already exist.

## Install and update

Open the HTTPS site once while connected, wait for installation of the service worker, then use Settings → Install planner. Chromium prompts when eligible. The fallback shows manual instructions.

- Android Chrome and Windows Edge or Chrome support installation from the browser menu.
- iOS and iPadOS Safari use Share → Add to Home Screen.
- macOS Safari uses File → Add to Dock on supported systems. Chrome also offers installation.

Use a regular browser outside an in-app preview. Install the online app and sign in before relying on offline mode. First sign-in, account creation, password reset and cloud transfer need connectivity. Test offline by reopening the installed app in airplane mode. Install UI and browser storage behavior vary by OS. Keep backups.

Every release derives the cache name from the files. The next service worker waits for the previous one to stop controlling open windows. Close all windows of that edition and reopen to activate the update. For rollback, redeploy the last verified artifact at the same origin. Never clear site storage to update an app that contains unsynced plans.

## Data handling and conflicts

Existing local plans are tied to the browser and origin. Before changing devices, opening the installed version or moving from the original HTML file, export a backup. Restore using Settings on the new device. A restore replaces the current plan. Backups and local browser data contain readable personal information. Use a trusted device, keep backups private and use one active tab per account.

Online changes first save locally under the Firebase project and user ID. A per-user revision at plans/{uid} points to numbered byte chunks under parts. Each write transaction checks the previous revision, writes the new snapshot and removes extra chunks. This is whole-plan sync. The app checks at sign-in, on changes, on reconnect, every minute while visible and via Settings → Sync now. It does not merge simultaneous edits. If two devices diverge, defer resolution, export a backup and choose which copy to keep. Reopen a stale tab before editing. Sign-out removes the synced local copy. Pending edits can remain locally after a sign-out warning. Delete all data resets the synced planner, leaving the login account intact.

Storage is bounded by browser quota and an online ceiling of 16 chunks of 512,000 bytes each. The original file attachment limit and local storage limit still apply. Keep attachments small. Full snapshots incur database reads and writes. Track usage and limit public account abuse before commercial launch. Browser storage is not end-to-end encrypted.

## Release checklist

- Verify both sample and real backups on a disposable profile before migrating. Check a wedding payment, guest rating, photo upload, theme change and calendar entry.
- Test the installed app on actual Android, iOS, Windows and macOS devices. Verify offline reopening, safe areas, install icons and updates.
- In an isolated Firebase staging project create two different users. In the Firestore rules simulator verify signed-out access, collection listing and user B reading or editing user A's head or parts are denied. Verify the owner can sync. Try changing the same plan on two devices offline and confirm the conflict prompt on reconnect.
- Check password reset links, sign-out, quota errors and the online status after fresh sign-in. Confirm no real customer data is in an artifact. A working staging test is required before treating online sync as verified.

## Maintenance

Edit the shared files page.txt, logic.txt, end.txt, custom.css, responsive.css, personal.js and photo.js. The Node build adds edition behavior, pwa.js and worker.js. Only the online edition bundles cloud.js, start-cloud.js and sync.mjs. Regenerate outputs with npm. The legacy PowerShell build only regenerates the original standalone file.

References include [Vercel project configuration](https://vercel.com/docs/project-configuration/vercel-json), [Firebase security rules](https://firebase.google.com/docs/firestore/security/rules-conditions), [Firestore transactions](https://firebase.google.com/docs/firestore/manage-data/transactions) and [PWA installation](https://web.dev/learn/pwa/installation).
The demo and buyer index.html files embed the original portrait, script font and icons. Extract to a permanent folder before entering data. Temporary ZIP preview paths can change and disconnect browser storage. PWA installation requires the whole hosted build.
