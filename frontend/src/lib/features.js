// Site-wide feature switches. CommonJS so next.config.js can read it too.
//
// KANYADAN_ENABLED: the Kanyadan scheme for members — the public /kanyadan
// page, the dashboard's Kanyadan tab, and every link/card pointing at them.
// Off: those pages redirect away (next.config.js) and the links are hidden.
// The admin panel's Kanyadan screen stays, for existing applications. To
// reopen: set this to true, and set KANYADAN_OPEN=true in the backend's
// .env (backend/src/routes/kanyadan.routes.js refuses new applications
// without it).
//
// REGISTRATION_OPEN: new member sign-ups on /register. Off: the page shows a
// "registration is paused, back soon" notice instead of the form (links to
// /register stay, they land on that notice). To reopen: set this to true.
// REGISTRATION_REOPENS_AT: the countdown on that notice counts down to this
// (null hides it). Only a countdown — reaching it doesn't open the form.
module.exports = {
  KANYADAN_ENABLED: false,
  REGISTRATION_OPEN: false,
  REGISTRATION_REOPENS_AT: "2026-11-05T00:10:00+05:30"
};
