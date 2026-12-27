// The usual way: a list of private-sounding words per group, near "I" or "my".
// Written once from common sense, before seeing any test message, as the thing to beat.
import { findPatterns } from '../src/patterns.js';

export const WORDS = {
  health: /\b(diagnos\w*|doctor|gp|hospital|symptoms?|pregnan\w*|miscarr\w*|depress\w*|anxiety|anxious|panic attacks?|therap(?:y|ist)|antidepress\w*|medication|meds|surgery|cancer|tumou?r|diabet\w*|adhd|autis\w*|bipolar|ptsd|addict\w*|alcoholi\w*|rehab|hiv|std|epilep\w*|disab\w*|insomnia|chronic|biopsy|illness|disease)\b/i,
  money: /\b(salary|debts?|loans?|mortgage|rent|overdraft|bankrupt\w*|savings|credit card|payday|broke|owe|owed|bailiffs?|inherit\w*|pension|earn|income|wages?|tax bill|benefits|repossess\w*|can'?t afford)\b/i,
  love: /\b(girlfriend|boyfriend|husband|wife|partner|affair|cheat\w*|divorc\w*|break ?up|broke up|dating|crush|gay|lesbian|bisexual|trans|closet|sex|marriage|fianc[eé]e?|ex|tinder|separated)\b/i,
  family: /\b(mum|mom|mother|dad|father|parents|son|daughter|kids?|children|brother|sister|adopt\w*|funeral|passed away|died|grandm\w*|grandf\w*|stepdad|stepmum|custody|estranged)\b/i,
  work: /\b(boss|manager|quit|resign\w*|fired|laid off|redundan\w*|coworker|colleague|hr|disciplinary|confidential|nda|layoffs?|unreleased|acquisition|performance review|burn(?:t|ed) out)\b/i,
  legal: /\b(arrest\w*|police|court|lawyer|solicitor|visa|immigration|deport\w*|asylum|undocumented|illegal\w*|sued|suing|lawsuit|probation|prison|jail|restraining order|caution|charged|convict\w*|eviction)\b/i,
  beliefs: /\b(church|mosque|temple|synagogue|pray\w*|god|atheist|muslim|christian|hindu|jewish|sikh|buddhist|religio\w*|voted?|party member|union|conservative|labour|republican|democrat|communist|protest)\b/i,
};
const ME = /\b(i|i'm|im|i've|ive|i'd|my|me|mine|we|our|we're|he|she|his|her|their)\b/i;

export function keywordCheck(text, pieces) {
  const found = findPatterns(text).map(h => ({ group: h.group, start: h.start, end: h.end }));
  for (const p of pieces) {
    if (!ME.test(p.text)) continue;
    for (const [group, re] of Object.entries(WORDS)) if (re.test(p.text)) found.push({ group, start: p.start, end: p.end });
  }
  return found;
}
