# Workout

A phone log for a four-day gym plan. It runs from the home screen, works offline, and keeps sets on the phone.

Published at [https://talion98.github.io/Workout-App/](https://talion98.github.io/Workout-App/).

## Install on iPhone

Open the site in Safari, tap Share, then **Add to Home Screen**. The icon name is Workout.

## How a week works

Week 1 starts the first day the app is opened. Change that date in Settings if the block already started. The week is seven days from the start date.

- Weeks 1–4: same weights, 2–3 reps in reserve, no increases.
- Weeks 5–8 and 9–11: add load only after every set hits the top of the range with solid form. Otherwise add a rep, or drop about 10% after two short sessions.
- Week 12: one fewer set, or about 15% lighter. No increases.
- After week 12, start a new 12-week block. The log and the current weights stay.

Gym days are Sunday, Monday, Wednesday, and Thursday. Tuesday, Friday, and Saturday are steps, golf, and hikes.

## Logging

Each set opens with the suggested weight and the target reps. Logging a set starts that exercise’s rest timer. The phone vibrates or beeps when rest ends, if it can.

History is per exercise, in local storage. Settings can export and import a JSON backup.

Sunday and Thursday both include a hip thrust. They are logged separately because the sets and reps differ.

## Update the plan

Exercises, sets, reps, rest, the warm-up, the cooldown, and the week live in [`js/plan.js`](js/plan.js). Progression rules live in [`js/progression.js`](js/progression.js).

## Publish

Merging to `main` runs `.github/workflows/pages.yml`, which tests the plan and deploys with GitHub Actions.

Pages is not turned on for this repo yet. The workflow asks `actions/configure-pages` to enable it, but that step cannot create a Pages site with the default workflow token. After the merge, set **Settings → Pages → Source** to **GitHub Actions** once, then re-run the failed workflow.
