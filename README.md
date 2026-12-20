# JEEFlow

Daily JEE study planner with subject filters, a focus timer, weekly progress and calendar export.

## Run locally

Run `python -m http.server 8000 --directory dist` and open http://localhost:8000. No build step or API key is required. Serve the contents of `dist` over HTTPS for deployment.

Tasks and progress are saved in the browser. Keep the planner open for timed reminders or export reminders to your calendar. Clear sample tasks and change the display name in Profile settings.

## Tests

Run `node --test test/planner.mjs` with Node.js 24.

