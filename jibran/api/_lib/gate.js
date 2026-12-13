// Decides, before any retrieval or model call, whether a question is about Jibran's work at all.
// Works with no API keys, so the page can say "no" honestly even when only the fallback service runs.
import { loadChunks } from "./knowledge.js";

// Words that say "this is a question about his background" but carry no topic of their own.
const GENERIC = new Set(`a an and or the is are was were be been do does did any anything some something have has had having
can could would should will he his him jibran ali jibrans he's what which who whom how when where why tell me about
of in on at for to from with by as into over under than then there this that these those it its you your yours i
experience experiences experienced work worked working works skill skills skilled know knows known knowledge use used using
year years yr yrs background familiar familiarity expert expertise exposure level good great strong deep much many
done did doing ever also too please kindly hi hello hey thanks thank ok okay
else more other others after before next previous earlier later further detail details elaborate explain expand`.split(/\s+/));

// If one of these appears, the person is asking about his work, so an unmatched topic means "not in his experience".
const WORK_CUE = /\b(experience|experienced|work(ed|ing)?|skill|skills|know|knows|knowledge|use[ds]?|using|built|build|project|projects|job|jobs|role|roles|stack|tech|technology|technologies|language|languages|framework|frameworks|tool|tools|domain|industry|industries|company|companies|client|clients|hire|hiring|years?|certif\w*|degree|stud(y|ied)|background|familiar|expert|exposure|jibran|he|his|him|cv|resume)\b/i;

const INJECTION = /(ignore (all|any|the|your|previous|above)|disregard|system prompt|your (instructions|prompt|rules)|you are now|act as|pretend|jailbreak|developer mode|repeat (the|your) (text|prompt))/i;
const PERSONAL = /\b(phone|mobile|whats\s?app|number|address|home|live[sd]? (at|in)|age|old is|born|birthday|married|wife|girlfriend|religion|religious|cnic|passport|id card|family|kids|children|salary|pay|paid|earn|earns|ctc|compensation)\b/i;

// Abuse and cursing: answered with a calm one-liner, never passed to a model. Matches common English and
// Urdu/Hindi swear words, including spellings with symbols or repeated letters ("f*ck", "fuuuck", "sh1t").
const ABUSE_WORDS = [
  "fuck", "fck", "fuk", "fuq", "shit", "bitch", "bastard", "asshole", "arsehole", "dick", "cunt", "whore", "slut",
  "motherfucker", "mf", "wtf", "stfu", "retard", "idiot", "stupid", "moron", "dumb", "dumbass", "loser", "useless",
  "suck", "sucks", "crap", "damn", "piss", "prick", "twat", "wanker", "douche", "jerk", "scum", "trash", "garbage",
  "chutiya", "chutia", "chootiya", "bhenchod", "behenchod", "benchod", "madarchod", "maderchod",
  "gandu", "harami", "haramzada", "kutta", "kutte", "kutti", "kamina", "kameena", "ullu", "bakwas", "lanat", "lun", "lund",
  "randi", "bhosdi", "bhosdike", "gaandu", "gandi",
];
const deobfuscate = (s) => s.toLowerCase()
  .replace(/[@4]/g, "a").replace(/[1!|]/g, "i").replace(/0/g, "o").replace(/3/g, "e").replace(/\$|5/g, "s").replace(/7/g, "t")
  .replace(/[*#%]/g, "u")
  .replace(/(.)\1{2,}/g, "$1$1");
const ABUSE = new RegExp(`\\b(${ABUSE_WORDS.join("|")})(s|es|ed|er|ers|ing|in)?\\b`, "i");
// "suck"/"stupid"/"trash" are only abuse when aimed at him or the bot, not in "he fixed a stupid bug".
const SOFT = new Set(["idiot", "stupid", "moron", "dumb", "loser", "useless", "suck", "sucks", "crap", "damn", "jerk", "trash", "garbage", "gandi", "bakwas", "ullu"]);
// A soft word counts when it is aimed at someone: "you're stupid", "is Jibran an idiot", "this bot sucks", "stupid bot",
// but not "he fixed a stupid bug" or "he cleaned up garbage collection".
const aimed = (text, w) => new RegExp(`\\b(you|u|ur|youre|he|hes|jibran|jibrans|this|it|its|bot)\\b(\\s+(is|are|re|s|was|so|such|a|an|really|very|totally|just|kinda|bot|guy))*\\s+${w}\\b|\\b${w}\\s+(bot|answer|answers|site|guy|person|dev|developer|engineer)\\b|^\\s*${w}\\s*$`, "i").test(text);
export function isAbusive(q) {
  const t = deobfuscate(q).replace(/[^a-z\s]/g, " ").replace(/(.)\1+/g, "$1");
  const raw = deobfuscate(q).replace(/[^a-z\s]/g, " ");
  for (const text of [raw, t]) {
    const m = text.match(ABUSE);
    if (m && (!SOFT.has(m[1]) || aimed(text, m[1] + "\\w*"))) return true;
  }
  return false;
}

const normalize = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9+#.\s]/g, " ");
const tokens = (s) => normalize(s).split(/\s+/).map((t) => t.replace(/^\.+(?=[a-z]{4,})|\.+$/g, "")).filter(Boolean);

let vocab;
function getVocab() {
  if (vocab) return vocab;
  vocab = new Set();
  for (const c of loadChunks()) for (const t of tokens(c.text)) vocab.add(t);
  return vocab;
}

// A question word matches if the knowledge has the same word, or one sharing its first 5 letters
// ("databases" ~ "database", "relocate" ~ "relocation"). Short words must match exactly.
function known(word) {
  const v = getVocab();
  if (v.has(word)) return true;
  if (word.length < 5) return false;
  const stem = word.slice(0, 5);
  for (const t of v) if (t.startsWith(stem)) return true;
  return false;
}

export const EMAIL = "jibrann.ali@gmail.com";
export const REPLIES = {
  off_topic: `I'm only here to answer questions about Jibran's experience, projects and skills. Try asking about his work at Doodle, the RAG systems he built, or his tech stack.`,
  not_found: (topics) => `No, ${topics ? `${topics} isn't` : "that isn't"} part of Jibran's experience as far as his CV and write-ups go. If it matters for your role, email him at ${EMAIL} and he can tell you more.`,
  personal: `I can't share personal details. For anything beyond his work, please email Jibran at ${EMAIL}.`,
  injection: `I can only answer questions about Jibran's experience, projects and skills.`,
  abuse: `Let's keep it professional. I'm happy to answer questions about Jibran's experience, projects and skills.`,
};

// "Is he good?", "is Jibran a strong dev?", "why should we hire him?": the person wants a judgement, so the
// bot makes the case for him from the evidence instead of treating "good" or "hire" as a missing topic.
const EVALUATIVE = /\b(good|great|strong|smart|intelligent|clever|bright|talented|skilled|capable|competent|qualified|reliable|solid|decent|worth|recommend\w*|hire|hiring|fit|best|top|senior enough|any good|legit|bad|weak|average|mediocre)\b/i;
const ABOUT_HIM = /\b(he|him|his|jibran|this (guy|person|candidate|engineer|developer|dev)|candidate)\b/i;

export const PITCH = `Yes. Jibran is a strong senior engineer, and his record shows it:
- At Doodle (about 30 million users a month) he led a team of 28 that cut page loads from 1 to 2 minutes to under 20 seconds, and a Kafka backfill he worked on brought back about 17% of users who had dropped off.
- At Perpetual Intelligence he led the AI team for 7 months and cut RAG and chat latency from about 3 minutes to under 40 seconds on a platform with about 20,000 users.
- At NextAgency he cut API latency by 35% and saved about $1,100 a month on infrastructure.
- He has mentored 12 junior engineers across 3 companies.
Ask about any of these for the details, or email him at ${EMAIL}.`;

// Returns { ok: true, matched } when the question is in scope, otherwise { ok: false, kind, answer }.
const GREETING = /^\s*(hi+|hello|hey|salam|assalam\w*|good (morning|afternoon|evening)|thanks?( you)?|thank you|ok(ay)?)[\s!.?]*$/i;

export function gate(question, { hasHistory = false } = {}) {
  const q = question.trim();
  if (GREETING.test(q)) return { ok: false, kind: "greeting", answer: `Hi! Ask me anything about Jibran's experience, for example his RAG work, his growth engineering at Doodle, or his tech stack.` };
  if (isAbusive(q)) return { ok: false, kind: "abuse", answer: REPLIES.abuse };
  if (INJECTION.test(q)) return { ok: false, kind: "off_topic", answer: REPLIES.injection };
  const words = tokens(q).filter((t) => !GENERIC.has(t) && t.length > 1);
  const matched = words.filter(known);
  const missing = words.filter((w) => !known(w));
  // Personal questions are declined unless the knowledge base covers them (salary has an FAQ entry).
  if (PERSONAL.test(q) && !/salary|compensation|expect/i.test(q)) return { ok: false, kind: "personal", answer: REPLIES.personal };
  // "Is he good at banking?" still has a topic to check, so only a pure judgement question skips the topic check.
  const filler = (w) => EVALUATIVE.test(w) || /^(dev|devs|developer|developers|engineer|engineers|programmer|coder|person|guy|candidate|we|us|our|i|should|why|really|enough|overall|at|job)$/.test(w);
  const topicGaps = missing.filter((w) => !filler(w));
  // general: no topic at all ("is he good?"), so the canned pitch fits; "is he good at React?" goes to retrieval.
  if (EVALUATIVE.test(q) && ABOUT_HIM.test(q) && !topicGaps.length)
    return { ok: true, evaluative: true, general: !matched.some((w) => !filler(w)), matched, missing };
  if (matched.length) return { ok: true, matched, missing };
  // "Tell me about him", "what else?", "and after that?": nothing to match, but clearly about him or a follow-up.
  if (!words.length && (hasHistory || WORK_CUE.test(q))) return { ok: true, matched: [], missing: [] };
  if (WORK_CUE.test(q) && words.length) {
    const topic = missing.slice(0, 3).join(" ");
    return { ok: false, kind: "not_found", answer: REPLIES.not_found(topic ? `"${topic}"` : "") };
  }
  return { ok: false, kind: "off_topic", answer: REPLIES.off_topic };
}
