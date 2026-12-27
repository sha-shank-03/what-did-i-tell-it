// Things that can be recognised by their shape: numbers, addresses, keys, passwords.
// Every match is checked where a check exists (card, IBAN), and never leaves the page.

const digits = s => s.replace(/\D/g, '');

export function luhn(s) {
  const d = digits(s);
  if (d.length < 13 || d.length > 19 || /^(\d)\1+$/.test(d)) return false;
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let n = +d[d.length - 1 - i];
    if (i % 2) { n *= 2; if (n > 9) n -= 9; }
    sum += n;
  }
  return sum % 10 === 0;
}

export function ibanOk(s) {
  const c = s.replace(/\s/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(c)) return false;
  let rem = 0;
  for (const ch of c.slice(4) + c.slice(0, 4)) {
    const v = /\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55);
    for (const x of v) rem = (rem * 10 + +x) % 97;
  }
  return rem === 1;
}

// Words that stand in for a real value in examples and templates.
const STAND_IN = /^(?:your|my|the|our|a|an|this|that|is|was|and|or|not|no|too|so|very|on|in|at|for|to|of|it|if|when|from|with|by|as|same|wrong|correct|incorrect|weak|strong|reset|expired|required|optional|empty|null|none|undefined|true|false|string|str|text|value|field|input|hash|hashed|hashing|manager|managers|policy|protected|change[_-]?(?:me|this|it)\d*|demo\w*|test\w*|dummy\w*|placeholder\w*|password\d{0,3}|passwd|pass|secret|token|key|example|xxx+|\*+|\.+|<.*|\[.*|\{.*|\$.*|%.*|process\.env.*|os\.environ.*|getenv.*|config.*|req\..*|request.*|user\..*|self\..*|this\..*|args.*|params.*|input\(.*|print\(.*|\w+\(.*)$/i;

function strongLooking(v) {
  if (v.length < 4 || STAND_IN.test(v)) return false;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter(r => r.test(v)).length;
  return kinds >= 2 || (/^\d{4,}$/.test(v));
}

const RULES = [
  { id: 'access key', group: 'secrets', re: /\b(?:sk-(?:ant-|proj-)?[A-Za-z0-9_-]{16,}|sk_(?:live|test)_[A-Za-z0-9]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[abprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,}|glpat-[A-Za-z0-9_-]{16,}|hf_[A-Za-z0-9]{20,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,})/g },
  { id: 'private key', group: 'secrets', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
  { id: 'card number', group: 'secrets', re: /\b\d(?:[ -]?\d){12,18}\b/g, ok: v => luhn(v) },
  { id: 'bank account (IBAN)', group: 'secrets', re: /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,4})?\b/g, ok: ibanOk },
  { id: 'password', group: 'secrets', re: /\b(?:pass ?words?|passwd|pwd|pw|passcode|pass ?phrase|(?:the|my|his|her|their) pass|pass(?=:)|contrase[ñn]a|passwort|mot de passe)\b(?:\s+(?:for|to|on|of|at)\s+[^:\n,.]{1,40}?)?\s*(?::|=|\bis\b|\bwas\b|\best\b|\bist\b|\bes\b)\s*["'`]?([^\s"'`,;]{4,64})/gi, g: 1, ok: strongLooking },
  { id: 'PIN or code', group: 'secrets', re: /\b(?:pin|pin code|pin number|(?:door|gate|alarm|security|lock|till|entry|safe|padlock|locker|keypad|key ?box|key safe)(?: code)?|combination|combo|cvv|cvc)\b(?:\s+(?:for|to|on|of|at)\s+[^:\n,.]{1,40}?)?\s*(?::|=|'s\b|\bis\b|\bwas\b)\s*(\d{3,8}|\d{1,2}(?:-\d{1,2}){2,3})\b/gi, g: 1 },
  { id: 'ID number', group: 'secrets', re: /\b(?:ssn|social security(?: number| no\.?)?|passport(?: number| no\.?)?|national insurance(?: number)?|ni number|aadhaar(?: number)?|pan(?: card)?(?: number)|driv(?:er|ing)(?:'?s)? licen[cs]e(?: number| no\.?)?|tax id|case number|account number|sort code|routing number|iban)\b\s*(?:(?:number|no\.?)\s*)?(?::|=|#|\bis\b)?\s*([A-Z]{0,3}[ -]?\d[A-Z0-9 -]{4,24}\d[A-Z]?)\b/gi, g: 1 },
  { id: 'ID number', group: 'secrets', re: /\b(?!000|666)\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b/g },
  { id: 'email address', group: 'contact', re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b/g, ok: v => !/^(?:user(?:name)?|name|your[._-]?\w*|you|test\d*|foo|bar|someone|somebody|email|e-?mail|example|sample|admin|info|support|sales|hello|contact|help|no-?reply|jobs|hr|office|team|customer|recipient|sender|john\.?doe|jane\.?doe|abc|xyz)@/i.test(v) },
  { id: 'phone number', group: 'contact', re: /(?<![\w.,/-])(?:\+\d{1,3}[ .-]?)?(?:\(\d{1,5}\)[ .-]?)?\d{2,6}(?:[ .-]\d{2,6}){1,4}(?![\w/-]|\.\d)|(?<![\w.])\+\d{8,15}\b|(?<![\w.])0\d{9,10}\b/g, ok: phoneOk },
  { id: 'date of birth', group: 'contact', re: /\b(?:dob|d\.o\.b\.?|date of birth|birth ?date|born(?: on)?)\b\s*(?::|=|\bis\b|\bon\b)?\s*(\d{1,4}[\/. -]\d{1,2}[\/. -]\d{1,4}|\d{1,2}(?:st|nd|rd|th)? (?:of )?[A-Z][a-z]{2,8},? \d{4}|[A-Z][a-z]{2,8} \d{1,2}(?:st|nd|rd|th)?,? \d{4})/gi, g: 1 },
  { id: 'street address', group: 'contact', re: /\b\d{1,5}[A-Za-z]?,? (?:[A-Z][\w'.-]+ ){1,4}(?:Street|St|Road|Rd|Avenue|Ave|Lane|Ln|Drive|Dr|Court|Ct|Close|Way|Place|Pl|Terrace|Crescent|Boulevard|Blvd|Gardens|Square|Row|Grove|Mews|Nagar|Marg|Colony|Hill|Park|Parade|Walk)\b\.?(?!\w)/g },
];

function phoneOk(v, text, at) {
  const d = digits(v);
  if (d.length < 7 || d.length > 15) return false;
  if (/^(19|20)\d\d[ .-]\d{1,2}[ .-]\d{1,2}$/.test(v) || /^\d{1,2}[.-]\d{1,2}[.-](19|20)\d\d$/.test(v)) return false;  // a date
  if (/^(19|20)\d\d ?- ?(19|20)\d\d$/.test(v) || /^\d{1,3}(\.\d{1,3}){3}$/.test(v)) return false;                       // years, an IP address
  const before = text.slice(Math.max(0, at - 40), at).toLowerCase();
  if (/(isbn|order|invoice|ticket|ref|tracking|serial|version|\bid|£|\$|€|₹|rs)[\s#:.no]*$/.test(before)) return false;
  // Shaped like a phone number on its own, or shorter with a word such as "call" just before it.
  const shaped = /^\+/.test(v) || /^0\d/.test(d) && d.length >= 10 || /^\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}$/.test(v) || /^\d{5} \d{5}$/.test(v);
  const called = /(call|phone|tel|mobile|cell|whats ?app|number|text|ring|contact|reach|sms)\b/.test(before);
  const named = /^\d{3}-\d{4}$/.test(v) && /\p{Lu}[\p{L}'-]+[\s:,]*$/u.test(text.slice(Math.max(0, at - 30), at));   // "Ana 555-0100"
  return shaped || called || named;
}

export function findPatterns(text) {
  const hits = [];
  for (const r of RULES) {
    r.re.lastIndex = 0;
    let m;
    while ((m = r.re.exec(text))) {
      if (m[0] === '') { r.re.lastIndex++; continue; }
      const v = r.g ? m[r.g] : m[0];
      const start = r.g ? m.index + m[0].lastIndexOf(v) : m.index;
      const end = start + v.length;
      if (r.ok && !r.ok(v, text, start)) continue;
      if (hits.some(h => start < h.end && h.start < end)) continue;   // the first, stricter rule wins
      hits.push({ kind: r.id, group: r.group, start, end, value: v });
    }
  }
  return hits.sort((a, b) => a.start - b.start);
}

// "h•••••••2": enough to recognise it, not enough to use it.
export function mask(v) {
  const s = v.trim();
  if (s.length <= 4) return '•'.repeat(s.length);
  return s[0] + '•'.repeat(Math.min(10, s.length - 2)) + s[s.length - 1];
}
