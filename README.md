# EduFlow 2

A learning game app for kids aged 6-14 who find it hard to focus (ADHD and learning difficulties). Hebrew, right-to-left, Android phone and tablet first.

- **Web:** GitHub Pages (installable as an app from Chrome, works offline).
- **Android:** the same web app wrapped with Capacitor into an APK.

## How it is built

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
npm run icons      # re-render icons from public/icons/icon.svg (needs Playwright)
```

## GitHub Actions (kept light)

- `ci.yml`: on pull requests and pushes to `main`: type check, tests, build (~1 min). Pushes to `main` also publish to GitHub Pages.
- `android.yml`: builds the APK **only** when started by hand (Actions → Android APK → Run workflow) or when a release is published. The APK is attached to the release; no build artifacts are kept.

One-time setup in the repository settings:

1. Settings → Pages → Source: **GitHub Actions**.
2. Settings → Actions → General → Artifact and log retention: **1 day**.
3. Before the first real release: secrets `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Without them the APK is a test (debug-signed) build.

## Adding content

**A creature:** add it to a world pack (or a new `packs/world/<name>/pack.json` with `"kind": "world"`). It needs a name, species, `pronoun` (`m`/`f`), a `rig` (shape, four colors, parts) and lines. Lines can use `{name}`, `{me}`, `{g:boy|girl}` and `{c:male|female}`. A pack with a higher `order` can override fields of an existing creature by id.
