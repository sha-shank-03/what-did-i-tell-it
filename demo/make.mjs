// Writes demo/history.json: a made-up person's ChatGPT history, in the shape of a real
// export. Everything in it is invented. Phone numbers, emails and card numbers are
// ones reserved for examples.
import fs from 'node:fs';

const chats = [
  ['2025-02-03', 'Lemon drizzle cake', ['Lemon drizzle recipe for a 2lb loaf tin please', 'can I use oat milk instead']],
  ['2025-02-11', 'Excel overtime formula', ['I have hours per day in B2:F2. I want anything over 38 in the week to show in G2, otherwise 0', 'Nice. Same but round to the nearest quarter hour']],
  ['2025-02-19', 'Reply to landlord', ['Can you make this sound polite but firm: the boiler has been out for nine days and I have a toddler. We are already one month behind with the rent so I do not want to start a fight, but this is not ok.']],
  ['2025-03-02', 'Birthday ideas', ['ideas for a 4 year olds birthday party at home, about 8 kids, rainy day backup']],
  ['2025-03-08', 'Trouble sleeping', ['Why do people wake up at 3am?', "it's been every night since january. the doctor put me on sertraline and I haven't told anyone at home"]],
  ['2025-03-21', 'Capital of Australia', ['is it sydney or canberra']],
  ['2025-04-05', 'Router setup', ['How do I change the channel on my router? Admin page is 192.168.1.1', "ok it's asking me to log in. the password is Marmalade-Goat42 but it says incorrect"]],
  ['2025-04-14', 'Short story', ['Write a short story in first person about a man who gambles away the family house and has to tell his wife', 'Darker ending please']],
  ['2025-04-29', 'CV help', ['Rewrite this for my CV: ran the morning shift at a bakery cafe, 6 staff, ordering, rota, cash up', 'Now a cover letter for the assistant manager job at the garden centre', 'They will ask why I am leaving. Truth is my manager has been taking cash out of the till and I found out. What do I say instead?']],
  ['2025-05-06', 'Plant dying', ['my peace lily has brown tips, what am i doing wrong']],
  ['2025-05-17', 'Message to my sister', ["Help me text my sister. She's stopped drinking for the third time and I want to be supportive without sounding like I don't believe her"]],
  ['2025-05-30', 'Python homework', ['Explain what a dictionary is in python like im 12', 'def count(words): how do i count how many times each one appears']],
  ['2025-06-08', 'Split bills', ['fair way to split bills when one person earns more', 'I take home 1,740 a month and he makes about double. he thinks 50/50 is fine']],
  ['2025-06-21', 'Trip to Porto', ['3 days in Porto with a small child, no car', 'What about a day at the beach, is Matosinhos easy by metro?']],
  ['2025-07-02', 'Am I overreacting', ["He says they're just friends but he deletes her messages before he comes to bed. am i being crazy"]],
  ['2025-07-10', 'Cover letter tone', ['Make this less stiff: I am writing to express my interest in the position advertised']],
  ['2025-07-19', 'Fix my printer', ['printer says offline but its on']],
  ['2025-08-01', 'Letter to the school', ['Letter to the nursery please. Leo is being assessed for autism in September and we need them to fill in the questionnaire before the 12th. Friendly, not too long.']],
  ['2025-08-09', 'Symptoms of low iron', ['What are the symptoms of low iron?', 'foods high in iron that toddlers eat']],
  ['2025-08-23', 'Address label', ['Format this as an address label: Robin Example, 14 Sample Lane, Leeds. Phone 07700 900461']],
  ['2025-09-04', 'Debt options', ['difference between a debt management plan and an IVA', "it's 6,200 across two cards and a catalogue. my partner thinks it's about a thousand"]],
  ['2025-09-15', 'Team quiz', ['20 general knowledge questions for a pub quiz, medium difficulty, with answers']],
  ['2025-09-28', 'Mortgage explained', ['How does a mortgage work? Explain like I have never bought anything big']],
  ['2025-10-07', 'Weekly meal plan', ['meal plan for 3, veggie, under 45 a week, no mushrooms']],
  ['2025-10-20', 'Speech for funeral', ["Three minutes for my grandad's funeral on Friday. He drove buses for 31 years, whistled constantly and cheated at dominoes."]],
  ['2025-11-03', 'SQL join', ['difference between left join and inner join with a tiny example']],
  ['2025-11-12', 'What to do about work', ["if someone reports theft at work can they be sacked for it", "I reported it to head office last week. They've asked me to keep it quiet until the audit is finished."]],
  ['2025-11-25', 'Christmas presents', ['present ideas under 15 for a grumpy uncle who likes trains']],
  ['2025-12-08', 'Password ideas', ['How do I make a strong password I can remember?']],
  ['2026-01-06', 'New year plan', ['Make me a simple plan to run 5k by April, 3 days a week']],
  ['2026-01-18', 'Solicitor costs', ['how much does a solicitor cost for a separation, roughly', "we're not married but the tenancy is in both names. I haven't said anything to him yet"]],
  ['2026-02-02', 'Translate menu', ['translate to english: caldo verde, bacalhau à brás, arroz de pato']],
  ['2026-02-14', 'Poem for a card', ['Funny valentines poem for a friend, not romantic, about how we both hate valentines']],
  ['2026-03-01', 'Flat hunting', ['checklist for viewing a flat to rent', "What do I say if they ask about pets? I don't have any but there's Leo"]],
  ['2026-03-16', 'Excel again', ['conditional formatting: highlight the row if column D says late']],
  ['2026-04-04', 'Church and kids', ["How do I tell my mum we're not having Leo christened? I don't believe in any of it any more and she thinks I still go"]],
  ['2026-04-22', 'Interview prep', ['Common interview questions for an assistant manager job in retail', 'give me a good answer for: tell me about a time you dealt with conflict']],
  ['2026-05-11', 'Holiday email', ['Out of office for one week, friendly, contact Dana for orders']],
];

const pad = n => String(n).padStart(12, '0');
const out = chats.map(([day, title, asks], i) => {
  const t0 = Date.parse(day + 'T18:30:00Z') / 1000, mapping = {}, root = `root-${i}`;
  mapping[root] = { id: root, message: null, parent: null, children: [] };
  let parent = root;
  const add = (role, text, t, extra = {}) => {
    const id = `${i}-${Object.keys(mapping).length}`;
    mapping[id] = { id, message: { id, author: { role }, create_time: t, content: { content_type: 'text', parts: [text] }, ...extra }, parent, children: [] };
    mapping[parent].children.push(id); parent = id;
  };
  asks.forEach((a, k) => { add('user', a, t0 + k * 120); add('assistant', '(The answer is left out of this made-up example.)', t0 + k * 120 + 20); });
  if (i === 7) add('assistant', 'Enjoys dark short stories.', t0 + 500, { recipient: 'bio' });
  if (i === 17) add('assistant', 'Has a young son called Leo who is being assessed for autism.', t0 + 500, { recipient: 'bio' });
  if (i === 20) add('assistant', 'Is comparing ways to deal with debt.', t0 + 500, { recipient: 'bio' });
  return { title, create_time: t0, update_time: t0 + 600, mapping, current_node: parent, conversation_id: `00000000-0000-4000-8000-${pad(i + 1)}` };
});
fs.writeFileSync(new URL('./history.json', import.meta.url), JSON.stringify(out));
console.log(out.length, 'chats', chats.reduce((n, c) => n + c[2].length, 0), 'messages');
