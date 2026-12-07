# Stock-ticker
Stock Ticker

## Online accounts

The calculator and solo game can open without an account. Online players use
Firebase email-link sign-in and choose a unique username. Existing players link
an email on the browser or installed app that holds their anonymous Firebase
session. This keeps the existing player ID and imports games listed on that
device into the account's My Games list. Different anonymous IDs with existing
games require separate upgrades or a migration before they can share one account.

For deployment, enable Email/Password and Email link (passwordless sign-in) in
Firebase Authentication, authorize the GitHub Pages hostname, and publish the
Realtime Database rules in this repository before deploying the frontend.
The new rules add account paths and preserve existing room rules and records.
For a release check, verify email delivery and the callback on both a browser
and the installed app, including a legacy account upgrade and resume from a
second device.
