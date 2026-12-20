# StudySprint-2.5

StudySprint is a gamified study platform for planning, focusing and learning effectively. It includes focus timers, manual study-session logging, notes, spaced-repetition flashcards, Teach-Back, proof-based quests, a planner, achievements and a rewards shop.

## Current update
- Fixed the homepage entry point by adding the `script.js` file it already references.
- Added manual session logging for study completed without a timer.
- Introduced **Sparks (✦)** as the in-app reward currency, with automatic migration of existing coin balances.
- Added a dark/light appearance preference and light-theme styling.
- Existing study data remains in browser storage (`localStorage`); no account or cloud sync is provided.

## Run locally
Open `index.html` in a modern browser, or publish the repository with GitHub Pages.

## Privacy and prototype limits
StudySprint stores progress locally in the browser. Clearing browser storage or changing browsers/devices can remove or separate progress. Cloud sync, accounts and real peer verification require a backend.
