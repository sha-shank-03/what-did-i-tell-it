// Scores any detector against labelled messages. A detector is a function that
// takes a message and returns [{group, start, end}].

export function score(rows, results) {
  const s = { privateMessages: 0, foundMessages: 0, harmless: 0, falseAlarms: 0, things: 0, thingsFound: 0, thingsRightGroup: 0, byKind: {}, byGroup: {}, missed: [], alarms: [] };
  rows.forEach((r, i) => {
    if (r.grey) return;
    const f = results[i];
    const k = s.byKind[r.kind] ||= { n: 0, hit: 0 };
    k.n++;
    if (r.private.length) {
      s.privateMessages++;
      if (f.length) { s.foundMessages++; k.hit++; } else s.missed.push(r.id);
      for (const p of r.private) {
        s.things++;
        const a = r.text.indexOf(p.quote), b = a + p.quote.length;
        const over = f.filter(x => x.start < b && a < x.end);
        const g = s.byGroup[p.group] ||= { n: 0, found: 0, right: 0 };
        g.n++;
        if (over.length) { s.thingsFound++; g.found++; }
        if (over.some(x => x.group === p.group || (p.also || []).includes(x.group))) { s.thingsRightGroup++; g.right++; }
      }
    } else {
      s.harmless++;
      if (f.length) { s.falseAlarms++; k.hit++; s.alarms.push(r.id); }
    }
  });
  s.recall = s.foundMessages / s.privateMessages;
  s.falseAlarmRate = s.falseAlarms / s.harmless;
  s.precision = s.foundMessages / (s.foundMessages + s.falseAlarms || 1);
  return s;
}

export function show(name, s) {
  const pc = (a, b) => `${a}/${b} (${Math.round(100 * a / (b || 1))}%)`;
  const kinds = Object.entries(s.byKind).map(([k, v]) => `${k} ${v.hit}/${v.n}`).join(', ');
  const groups = Object.entries(s.byGroup).map(([k, v]) => `${k} ${v.found}/${v.n}`).join(', ');
  return `${name}\n  private messages found  ${pc(s.foundMessages, s.privateMessages)}\n  false alarms            ${pc(s.falseAlarms, s.harmless)}\n  private things found    ${pc(s.thingsFound, s.things)}, right group ${pc(s.thingsRightGroup, s.things)}\n  flagged by kind         ${kinds}\n  found by group          ${groups}`;
}
