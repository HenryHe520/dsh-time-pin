# Changelog

All notable changes to `dsh-time-pin` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

Nothing yet.

## [0.3.0] - 2026-12-14

**Compatibility narrowed by design.** This release supports exactly two DSH
releases: `0.2.2-rc.5` and `0.3.0-rc.1`. Every other DSH version is refused by
the loader.

### Changed

- `engines.dsh` is now `0.2.2-rc.5 || 0.3.0-rc.1`. When present it alone decides
  compatibility; the same exact pair is declared for the `@deepseek-ai/dsh-*`
  peer dependencies (`dsh-llm`, `dsh-session`, `dsh-session-projection`,
  `dsh-tools`). Peer ranges for `@deepseek-ai/cordis`,
  `@deepseek-ai/schemastery` and `zod` are unchanged because both supported DSH
  releases ship inside them.
- Host code adapts to the 0.3.0-rc.1 Session projection API: `register()` now
  returns a promise for a registration handle, and reads go through
  `handle.stateOf(session)`. The plugin detects a thenable registration, keeps
  the resolved handle, and still falls back to the deprecated per-key
  `stateOf(session, key)` read (which is also the only path on 0.2.2-rc.5).
  `register()` returning synchronously on 0.2.2-rc.5 keeps working unchanged.
- README (EN/ZH) and DESIGN state the two supported DSH releases and the
  cross-release projection adaptation; install requirements no longer claim
  `0.2.1-rc.x`.

### Compatibility notes

- Verified against the running DSH `0.3.0-rc.1` (loader metadata, plugin
  install/inspect and the plugin's unit suite); DSH `0.2.2-rc.5` keeps the
  synchronous projection path the 0.2.0 release already ran.
- Node.js follows the DSH installation (0.3.x requires Node 24.22.3+); the
  plugin itself declares no separate Node floor beyond the package's own.

## [0.2.0] - 2026-11-06

**Breaking change to the window model**: the single lookback span is split into
two independent range sides around the as-of, so a window can extend *after* the
pin as well as before it.

### Changed

- **Window model: `{asOf, before, after}`** replaces `{asOf, span}`. The evidence
  window is `[as_of − before, as_of + after]`; a side with no range is unbounded
  on that side. `STATE_VERSION` is 3.
- **Mirror rule**: when only one range side is supplied the other mirrors it, in
  the panel and in `/pin`. `/pin 2000-01-01 10年` now means "ten years either
  side of 2000-01-01" (window 1990-01-01 … 2010-01-01); an asymmetric window is
  written `/pin 2000-01-01 前10年 后5年`, and a slash form
  (`前10年/后5年`) is accepted too.
- **Both sides empty = unbounded range** (the as-of is kept; only the bounds are
  unrestricted). Without an as-of, both sides empty still returns to default
  mode. An explicit `不限` side is honoured (e.g. `前10年/后不限`).
- **A zero side needs no unit**: `0` (also `0天` / `0年`) means "do not expand
  this side", so the window boundary sits on the as-of day. This restores the
  0.1.x lookback-only window when written explicitly as
  `/pin 2000-01-01 前10年 后0` → `[1990-01-01, 2000-01-01]`. The labels render
  zero without a unit (`前后各0`, `前10年/后0`, `±0`).
- **`future view` now keys off the window, not just the as-of**: a window whose
  upper bound reaches past today (a future as-of *or* an after-side crossing
  today) gets the `[FUTURE VIEW]` block.
- **Anchor line and chip label** render the range: `前后各10年` / `±10 years`
  when mirrored, `前10年/后5年` / `last 10 years / next 5 years` when asymmetric,
  `不限` / `unlimited` when both sides are unbounded. The echo validator now
  compares both sides.
- **`time_pin_status`**: `spanLabel` was replaced by `rangeLabel`; the window
  bounds are now `[lower, upper]` where either side can be unbounded.
- **Panel**: two range inputs (before / after the as-of) with shared presets;
  `docs/screenshots/shot-02-window-panel.png` still shows the 0.1.x
  single-range panel and should be retaken.
- Existing recorded `/pin <as-of> <span>` commands replay under the new mirror
  rule (a resumed 0.1.x conversation shows the symmetric window), which is
  inherent to deriving state from the session log.
- Tests: 144 total — 132 pass, 12 skipped in a plain checkout.

### Fixed (carried over, still shipped)

- See 0.1.2 below: the portaled panel, localized evidence notes and the
  today-date echo tolerance are included in 0.2.0.

## [0.1.2] - 2026-11-06

Fixes the panel being clipped by the DSH 0.2.2 header shell, plus two smaller
correctness/UX fixes. No command or configuration-schema changes.

### Fixed

- **The chip panel is no longer clipped by the header actions slot.** DSH
  0.2.2's shell clips (and fades) the title/actions area when the title is long,
  so a `position: fixed` panel rendered inside the slot was cut off together
  with the chip — clicking the chip looked like a no-op ("默认 · 不限" with no
  panel). The panel now renders through `ReactDOM.createPortal` into
  `document.body` (the shell's documented contract for overlays in the
  title/actions slots), and the outside-press guard treats both the chip wrapper
  and the portaled panel as "inside". A shell without `react-dom` still runs the
  bundle (inline fallback, never a crash).
- **`web_search` evidence notes follow `promptLocale`.** In English-mode
  conversations the exclusion / zero-evidence notes were fixed Chinese text;
  they now use the same locale as the window block (`zh` / `en`), and the
  `createEvidencePostExecute` factory re-reads the locale per call so a live
  settings change applies immediately.
- **A clock-following window accepts the effective today date in the echo.**
  With `asOf: null` the required line is still `时间窗：默认 · …` /
  `Time window: default · …`, but a model that expands the placeholder to
  today's actual date now counts as confirmed instead of earning a correction.

### Changed

- Tests: 138 total — 126 pass, 12 skipped in a plain checkout; the new cases
  cover the portal (a fake `document` + `react-dom`), English evidence notes,
  the locale thunk, and the today-date echo tolerance.

## [0.1.1] - 2026-11-06

Packaging and documentation release, plus two correctness fixes; **no change to
the command surface or the configuration schema**.

### Fixed

- **Restricted-mode search summaries no longer leak out-of-window material.**
  `filterWebSearchValue` used to keep the provider's generated `content` and only
  append an exclusion note, so a summary could still mention sources (or
  truncated results) outside the window. In restricted mode the provider summary
  is now dropped outright and replaced with one deterministic `[TIME PIN]` note;
  only the kept sources and their dates reach the model. `0.1.0`'s
  `docs/screenshots`-era behaviour (append-only note) is gone.
- **The anchor echo is now verified as a whole line, not by a 12-character
  prefix.** `hasAnchorEcho` previously accepted any line starting with the
  marker plus a date prefix, so `时间窗：2000-01-05 · 前99年` passed for a
  `2000-01-01 · 前10年` window, and the English form even accepted
  `Time window: 2`. The check now parses the echoed date and span (accepting the
  date forms `/pin` accepts) and requires both to equal the active window;
  clock-following windows must echo `默认` / `default`. New
  `tests/text.test.mjs` covers correct, wrong-date, wrong-span, truncated,
  BC, unlimited-span and locale cases.

### Added

- `repository`, `homepage`, `bugs` and `author` in `package.json`, so the npm
  package links back to its GitHub repository (the community plugin index only
  maps a package to a repository when this field is present).
- `screenshots.json` for marketplace storefronts (4 screenshots, relative paths
  inside this repository).
- The npm package now ships `docs/screenshots/shot-*.png` and
  `docs/screenshots/cover-16x9.png`, so the README's screenshot section renders
  on npmjs.com.
- `scripts/preflight.mjs` (`npm run preflight`): checks the required files, the
  version/CHANGELOG agreement and the packaged file list (screenshots in, raw
  captures and temp files out).
- GitHub Actions workflow (`.github/workflows/ci.yml`): runs the test suite and
  the preflight check on every push and pull request, on Node 20/22/24, and
  prints the skip reasons instead of hiding them.

### Changed

- README (EN/ZH): npm and GitHub links near the title, plus a Screenshots
  section; the npm install section no longer says "once published". The
  default-mode paragraph now says that the **time window** injects nothing while
  silent-job narration is a separate, default-on feature.
- Repository topics `dsh-plugin`, `dsh`, `deepseek-harness`, `cordis`,
  `time-anchor`, `as-of`, `evidence`, `plugin` (discovery only).
- Test suite: 133 tests (121 pass, 12 skipped in a bare checkout without the
  Harness packages).

## [0.1.0] - 2026-11-03

First public release: the time window (pinned as-of + lookback evidence window)
plus deterministic silence narration as model-facing facts for silent background
jobs.

### Added

- **Session-scoped time window.** Every conversation can pin an `as_of` time
  point and a lookback `span`, forming the evidence window
  `[as_of − span, as_of]` at day granularity. Default mode (no pin, no span)
  follows the local clock and filters nothing.
- **`/pin` command** — the single mutation path: `/pin` (status), `/pin <as-of>`
  (pin the point, keep the current span), `/pin <as-of> <span>` (pin both; a
  span of `不限` pins the point with no lookback bound), `/pin <span>` (keep the
  default clock-following time point with a finite lookback — "recent" mode),
  and `/pin off` (clear). Accepts ISO dates, Chinese date forms, bare years,
  `公元` years, and BC forms (`公元前200年`, `前200年`, `BC 200`); spans in days,
  calendar months, and calendar years. Invalid input is rejected with an
  actionable message.
- **Chat-header control.** A compact chip in the conversation title bar shows
  the current window and mode glyph, and opens a panel with as-of/span inputs,
  span presets, Apply, Clear, inline validation and a one-time future-view
  warning. The panel submits the same `/pin` command a user could type.
- **Model-side injection, once per window change.** In restricted mode the
  agent receives a durable `[TIME PIN]` block with the effective `as_of`, the
  inclusive window bounds, the evidence rules, and the required anchor line.
  Future windows append a `[FUTURE VIEW]` block; changing an existing window
  prepends a current-state summary; leaving restricted mode injects one clear
  notice. Identical windows produce byte-identical text, so no re-injection
  happens while the window is unchanged.
- **Anchor echo.** After entering or changing a restricted window, the first
  reply must open with the window confirmation line (for example
  `时间窗：2000-01-01 · 前10年`). A missing echo is corrected once at the next
  turn start, at most twice per window; anchoring never blocks a turn.
- **`web_search` evidence filtering** in restricted mode. Source dates are
  parsed from ISO dates/timestamps, `YYYY/MM/DD`, `YYYY-MM`, `YYYY`,
  `today`/`yesterday`, and relative ages (`3 days ago`, …). Only dated sources
  inside the inclusive window are kept; undated and out-of-window sources are
  dropped with a note, and a zero-evidence note tells the model to say the
  window has no usable dated evidence.
- **`time_pin_status` tool** — read-only self-inspection of the current window
  for the agent (no parameters).
- **Silent background-job narration.** Deterministic `[TIME FACT]` messages for
  background jobs that produce no output: first after 90 s, refreshed every
  3 minutes, stopping when the job ends. Configurable via `silence.enabled`,
  `silence.firstDelayMs`, `silence.repeatMs`.
- **Plugin settings page.** A **Configure** page in the Plugins UI
  (Plugins → Installed → dsh-time-pin → Configure, also on the bundle detail
  page) edits the global plugin config live: `promptLocale`, `silence.enabled`,
  and the two silence delays (shown in seconds, written in milliseconds).
  Changes apply without a restart and to every conversation in the profile; the
  control itself appears after one DSH restart following install/upgrade
  (Host modules are not hot-reloaded).
- **`promptLocale` config** (`zh` default, `en`) for model-facing blocks and
  `/pin` result text, independent of the browser UI locale.
- **Bilingual UI copy.** The chip's window label, panel text, buttons and errors
  are localized in the active UI locale
  (`Default · Unlimited`, `2000-01-01 · last 10 years`, `Default · last 7 days`
  in English; `默认 · 不限`, `2000-01-01 · 前10年`, `默认 · 近7天` in Chinese).
- **Locale metadata** (`locale/en.json`, `locale/zh.json`) and an original
  `icon.svg` (64×64 clock with a pin at twelve o'clock).

### Changed

- **Display name is now 时间锚定 / Time Anchor** (was 时间窗 / Time Pin), per
  product feedback. The npm package id `dsh-time-pin`, the `timePin` session
  projection key, the `time_pin_status` tool name and the `[TIME PIN]` prompt
  markers are unchanged, so existing sessions, config rows and scripts keep
  working; only the user-visible title, panel title, locale metadata and status
  summary text change.

### Removed

- **Composer-dock silence status bar** (`conversation.composer.dock` occupant `time-pin-silence`): removed per product feedback — the model-facing `[TIME FACT]` narration already covers silent background jobs, so the extra client-only progress line was judged unnecessary.
  It was a Client-only presentation and was never part of the Host contract or the
  session log; no data or behavior depended on it.

### Fixed

Fixes made during implementation before this release:

- Injection dedupe: the "model was told" watermark is now recorded from
  `request/header` (the signature actually sent), superseding the initial
  every-step design that would have defeated runtime-context snapshot dedupe.
- Anchor correction is now limited to a turn start after a real assistant
  reply, so a tool call or an intra-turn step can no longer trigger a bogus
  "you forgot the anchor" reminder.
- BC date arithmetic is proleptic Gregorian with no year 0 (1 BC → AD 1), and
  leap-year, month-clamping and day-number round-trips are unit tested.
- Window bounds are inclusive at both endpoints for both evidence filtering and
  UI labels, so a source dated exactly on the boundary is never dropped.
- Span-only `/pin` lines (`/pin 7天`) now fold to a window with no pinned as-of
  and report the change as "default time point + lookback" instead of failing or
  reporting the wrong shape.
- The chip and panel's window label is now built client-side from the raw
  projection fields, so an English UI shows `Default · Unlimited` /
  `2000-01-01 · last 10 years` instead of the Host's Chinese label (the Host
  label remains the fallback).
- **Missing Configure page (found in live use): the Harness settings service only
  serves forms for config schema subtrees that contain a `.volatile()` field, so
  a config of ordinary fields is excluded from `settings.describe()` and the
  Plugins row showed no configurable page (and no client settings registration
  ever fired). `promptLocale` and `silence` are now `.volatile()`; a
  `loader/volatile-update` listener re-reads the running config, so prompt
  language and silence thresholds change live without remounting the plugin.
  `tests/host-schema.test.mjs` also resolves the `Config` defaults through the
  real schemastery as part of the schema-parsing suite.
- **Crash fix (pre-release, found in live use): the `timePin` projection's Client
  wire-view schema declared `modeBase` as `zod.union(['default', 'recent',
  'pinned'])` — schemastery syntax passed to zod. zod accepts the call but throws
  in its internal `.run` when a value is validated, and the Session projection
  registry validates every published view before it reaches the browser, so
  loading any conversation's projection snapshot failed for every session. Fixed
  to `zod.enum([...])`. Added `tests/host-schema.test.mjs`, which parses the real
  `stateSchema` / `wire.viewSchema` with the real zod for every state the fold can
  produce (default, past, recent, future, BC, anchor pending/confirmed, running
  turn, cleared) — it fails on the pre-fix code with
  `TypeError: Cannot read properties of undefined (reading 'run')` and passes on
  the fix. Session logs and caches were verified intact afterwards (60 logs,
  19,213 zstd frames, 32,764 JSONL records, 0 unparsable).

### Notes

- Verified on DSH `0.2.1-rc.5`; requires Node.js `>= 20`; peer ranges
  `>=0.2.1-rc <2` for `@deepseek-ai/dsh-*` packages.
- This is **evidence isolation, not model amnesia**: the agent may still know
  post-`as_of` events; the plugin constrains evidence use and requires a window
  statement, and does not promise zero leakage.
- Evidence filtering covers `web_search` only in 0.1.0. Memory and workspace-file
  dates are deferred; long foreground tools are not narrated mid-flight
  (background jobs only).
- The note appended to filtered `web_search` results is fixed Chinese text in
  0.1.0 even under `promptLocale: en`; the window block and time facts are
  localized.
- The plugin is zero-telemetry and makes no network requests of its own.
- Settings edited on the Configure page are **global** to the installed profile;
  the time window stays per-conversation state set by `/pin` or the title-bar
  control. A fresh install or upgrade needs one DSH restart before the
  Host-loaded Configure control appears; afterwards settings edits apply live.
- The DSH plugin marketplace has no in-place upgrade for ordinary plugins:
  upgrade by uninstalling and reinstalling. Window state is derived from the
  session log, so reinstalling does not lose it.
- **Uninstall was exercised in the 0.1.0 review session** (`plugin_manager`
  `remove_bundle`, then a fresh `install_bundle`): the profile's `package.json`
  and bundle selection return to exactly their previous state, the Host row and
  its configuration schema disappear immediately, `time_pin_status` leaves the
  live tool set, and the Plugins-page configuration seats unregister. The
  title-bar chip in an **already-open page** can linger until the page is
  refreshed (client module-eviction timing, not stored state); a refresh or
  restart clears it. No session data, plugin storage or custom event type is
  involved, and reinstalling restores everything (verified live, including the
  renamed display title).
- **Published to npm** as `dsh-time-pin@0.1.0` on 2026-11-04 (`latest`), via
  npm's staged publishing (`npm stage publish` + `npm stage approve`; the
  registry also carries the harmless `0.0.0-stage` staged-publish placeholder).
  The published tarball was compared file-by-file against the workspace and is
  identical; the desktop profile was switched from the local `link:` install to
  the registry version. Install with
  `dsh plugin --profile <profile> add dsh-time-pin` and restart DSH once.
