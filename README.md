# EduFlow 2

[עברית](#עברית) · [English](#english)

**אפליקציה:** https://michaelw3.github.io/eduflow2/ · **גרסת בדיקה:** https://michaelw3.github.io/eduflow2/test/ · **רישיון:** [MIT](LICENSE)

---

## עברית

EduFlow 2 היא אפליקציית למידה משחקית בעברית לילדים בני 6-14 שמתקשים להתרכז (הפרעת קשב, קשיי למידה). היא פועלת בטלפון ובטאבלט, גם בלי אינטרנט, והילדים לומדים בה עם חיית מחמד שמלווה אותם.

**מה יש בה**

- **למידה מותאמת אישית:** חימום קצר פעם אחת בכל מקצוע, ואז הלימוד מתאים את עצמו לרמה של הילד. כל נושא נלמד בשלושה שלבים: מראים, פותרים יחד, ומנסים לבד, עם בועת עזרה כשנתקעים.
- **חשבון לכיתות א׳-ו׳:** תשעה נושאים לפי תוכנית הלימודים של משרד החינוך, וכל מיומנות מייצרת מאות שאלות שונות.
- **לוח פתרון:** תרגילי טור, כפל ארוך ובעיות מילוליות נפתרים על המסך, בלי מחברת.
- **אזור הורים:** סיסמה, בחירת נושאי מיקוד, זמן משימה, ומעקב התקדמות. (משימות להורים, חנות ומשחקים נבנים בשלבים הבאים.)
- **אין גלילה במסכי הילדים:** כל מסך מתאים את עצמו לגודל המכשיר.

**איך מתקינים**

1. פותחים בכרום באנדרואיד את https://michaelw3.github.io/eduflow2/
2. בתפריט בוחרים "הוספה למסך הבית" (או "התקנת אפליקציה").
3. בהמשך תהיה גם גרסת APK בעמוד ה-Releases.

**מצב הפרויקט:** הגרסה הנוכחית היא 0.x. גרסה 1.0 תכלול גם משימות הורים, חנות, משחקים, קישור הורים ומקצועות נוספים. [תוכנית הבנייה](https://claude.ai/artifact/EUKcLAPuYTrjn3o3b6J1fc)

**רישיון:** MIT. מותר להשתמש ולהפיץ, בתנאי שמשאירים את הודעת הזכויות.

---

## English

EduFlow 2 is a Hebrew, right-to-left learning-game app for kids aged 6-14 who find it hard to focus (ADHD and learning difficulties). It runs on phones and tablets, works offline, and is built around a companion pet.

**What it does**

- **Adaptive learning:** a short one-time warm-up per subject sets the starting level, then every topic goes show, solve together, try alone, with a help bubble when the child is stuck. Guessing is detected and doesn't count as knowing.
- **Math for grades 1-6:** nine topics following the Israeli Ministry of Education curriculum; every skill generates hundreds of different questions (a test checks that).
- **Solving board:** column arithmetic, long multiplication and word problems are solved on screen, no notebook needed.
- **Parent area:** password, focus topics, mission length and progress. Tasks, store and games come in the next phases.
- **No scrolling on kid screens:** every screen fits the device (an automated layout check enforces it on four screen sizes).

**Install:** open the app link in Chrome on Android and choose "Add to Home screen". An APK will be attached to each release.

**Status:** pre-1.0. v1.0 adds parent tasks, the store room, games, parent linking and more subjects.

**License:** [MIT](LICENSE).

---

## How it is built

Preact + TypeScript + Vite, IndexedDB (Dexie), Capacitor for Android.

| Folder | What lives there |
| --- | --- |
| `src/core` | Storage (IndexedDB + event log, sync-ready ids), pack loader, registries, sound and voice, parent password |
| `src/app` | App state and actions, routing, the shell and its section registry, the list of built-in features |
| `src/world` | The `world` pack kind: creatures (later clothes, food, furniture) |
| `src/companion` | Companion renderers (vector today, Rive later), body parts, anchors for wardrobe slots |
| `src/screens` | Onboarding, home, parent area, and each section's screens |
| `packs/` | Content as JSON. Every `pack.json` under it is bundled automatically |

Rules the code follows:

- **Modular and data-driven.** Creatures, subjects, skills, games, store items and reward numbers come from packs or registries. Adding one never needs a rewrite.
- **Offline first, sync ready.** Every record has a sortable unique id, timestamps and a device id, and every change is written to an event log, so a sync backend can be added later.
- **Fresh code.** Nothing is copied from the old EduFlow app.

## Commands

```sh
npm install
npm run dev        # local dev server
npm run check      # type check + tests (what CI runs on every push)
npm run build      # production web build in dist/
npm run layout     # layout check on four screen sizes (needs a build and Playwright; CI runs it)
npm run icons      # re-render icons from public/icons/icon.svg (needs Playwright)
```

### GitHub Actions (kept light)

- `ci.yml`: on pull requests and pushes to `main`: type check, tests (including the "200+ different questions per skill" check), the layout check, and the build. Pushes to `main` publish the live app; pull requests publish the test copy at `/test/`. If the layout check fails, its screenshots are published at `/test/shots/` instead of being stored as artifacts.
- `android.yml`: builds the APK **only** when started by hand (Actions → Android APK → Run workflow) or when a release is published. The APK is attached to the release; no build artifacts are kept.

One-time setup in the repository settings:

1. Settings → Pages → Source: **Deploy from a branch** → `gh-pages` / root.
2. Settings → Actions → General → Artifact and log retention: **1 day**.
3. Before the first real release: secrets `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Without them the APK is a test (debug-signed) build.

## Adding content

**A creature:** add it to a world pack (or a new `packs/world/<name>/pack.json` with `"kind": "world"`). It needs a name, species, `pronoun` (`m`/`f`), a `rig` (shape, four colors, parts) and lines. Lines can use `{name}`, `{me}`, `{g:boy|girl}` and `{c:male|female}`. A pack with a higher `order` can override fields of an existing creature by id.
