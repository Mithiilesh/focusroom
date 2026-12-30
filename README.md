# FocusRoom — Your AI Study Companion

FocusRoom is a **production-ready, public-access, local-first AI study companion** built with **React**, **TypeScript**, **Vite**, **Tailwind CSS**, **Recharts**, **MediaPipe Tasks Vision**, and optional **Supabase Auth & Cloud Sync**.

All webcam frames are processed **100% locally in the user's browser** — video or images are never recorded, uploaded, or transmitted to any server.

## Key Capabilities

- **Real-Time AI Camera Monitoring (Lazy-Loaded MediaPipe)**
  - `FaceLandmarker` (face presence, iris gaze, head pitch/yaw/roll, eye aspect ratio for prolonged eye closure) + optional lightweight `PoseLandmarker` (shoulder posture).
  - **Digital Study Mode** (screen) and **Book Study Mode** (physical books & handwritten notes) with **personal baseline calibration**.
  - **Web Worker smoothing** (`src/workers/attention.worker.ts`) to ignore blinking and ordinary brief movements.
- **Performance Optimization (Low / Balanced / High)**
  - **Low:** ~3 FPS, CPU-only delegate, Pose model disabled (battery-friendly for older laptops).
  - **Balanced (default):** ~6 FPS, GPU with automatic CPU fallback, lightweight Pose model (~1 FPS).
  - **High:** ~10 FPS, full precision on GPU-capable desktops.
  - Adaptive frame-rate throttling automatically backs off if inference takes too long on the user's device.
  - Secondary views (`Planner`, `Analytics`, `Achievements`, `Settings`, `ZenMode`) and `@mediapipe/tasks-vision` are lazy-loaded via dynamic imports.
- **Cross-Browser Compatibility**
  - Supports modern **Chrome**, **Edge**, **Firefox**, and **Safari**.
  - Automatic capability detection (`src/lib/compatibility.ts`) for `getUserMedia`, WebAssembly, WebGL, Web Workers, IndexedDB, Notifications, and Speech Synthesis.
  - Timer, planner, notes, ambient audio, and analytics work completely even if camera monitoring is unavailable or denied.
- **Multi-User Architecture**
  - **Guest Mode** works immediately with zero registration and strict per-profile storage isolation.
  - Optional **Google Sign-In via Supabase Auth** syncs study history, subjects, tasks, schedule, notes, and settings across devices.
  - Row Level Security (`supabase/schema.sql`) ensures every user can only read/write their own data. Webcam footage is never sent to Supabase.
- **Smart Distraction & Break Reminders**
  - Visual alerts, Web Audio API soft chimes, optional voice reminders (TTS), browser notifications, tab-switch detection, adjustable sensitivity/delay/cooldown, and false-reminder dismissal.
- **Tab-Safe Study Timer & Zen Mode**
  - Pomodoro (25/5), Deep Focus (50/10), Custom, and Stopwatch anchored to `Date.now()`.
  - Minimal full-screen Zen Mode (`Esc` to exit) and locally synthesized ambient sounds (Rain, White Noise, Library).
- **Planner, Analytics & Reports**
  - Subjects, prioritized tasks, deadlines, daily goals, weekly schedule, real-data Recharts analytics, streaks, achievement badges, Markdown session reports, CSV export, and JSON backup.

## Local Development

```bash
npm install
npm run dev
```

*(On Windows PowerShell with script execution disabled, use `npm.cmd install` and `npm.cmd run dev`.)*

## Quality Assurance Commands

```bash
npm run typecheck   # TypeScript strict check
npm run lint        # ESLint across src/ and tests/
npm run test        # Vitest unit tests
npm run build       # Production TypeScript + Vite build
npm run test:e2e    # Playwright end-to-end tests (run `npx playwright install` first)
```

## Vercel Deployment (Public HTTPS URL)

FocusRoom includes a ready-to-use `vercel.json` with SPA routing, immutable asset caching, and `Permissions-Policy: camera=(self)` so webcam access works over HTTPS with zero extra server setup.

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Import the repository in [Vercel](https://vercel.com/new).
3. Verify settings (auto-detected from `vercel.json`):
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. *(Optional — Multi-User Cloud Sync)* Add environment variables in **Vercel Project Settings → Environment Variables**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Click **Deploy**. Your public HTTPS URL works on desktop and mobile with no local software required.

## Optional Supabase Google Sign-In Setup

1. Create a free project at [Supabase](https://supabase.com).
2. Open **SQL Editor** and run the contents of `supabase/schema.sql` to create `focusroom_user_state` with strict Row Level Security.
3. Go to **Authentication → Providers → Google**, enable it, and add your Google OAuth credentials.
4. Go to **Authentication → URL Configuration** and add your Vercel production URL (and `http://localhost:5173` for local dev) to Redirect URLs.
5. Copy `.env.example` to `.env.local` for local dev, or set the two variables in Vercel for production.

## Disclaimer

Camera-based attention metrics are **browser-local estimates**, not definitive proof of studying or comprehension. MediaPipe WASM/model files are fetched on-demand from jsDelivr/Google CDNs the first time a user turns on the camera.
