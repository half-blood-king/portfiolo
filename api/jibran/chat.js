// Root-level entry for Jibran's chat, for a Vercel project whose Root Directory
// is the repo root (the site is served at /jibran/). vercel.json rewrites
// /jibran/api/chat here. A project with Root Directory "jibran" uses
// jibran/api/chat.js directly instead.
export { GET, POST } from "../../jibran/api/chat.js";
