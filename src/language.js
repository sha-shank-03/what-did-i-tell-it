// Is this English? The meaning model only learned English, so other languages get
// the shape checks alone, and the page says how many messages that was.

const SETS = {
  en: 'the and is are was were i i\'m im my you your it it\'s this that to of for in on with what how why can do does did not don\'t have has be but if me we he she they about from an at or so please help a as no these those into than then there his her them our us by up out when who which would could should about all any one two some just write make tell give need want get good was been am their more like only after before because while',
  es: 'el la los las de que y en un una es por para con mi se lo como pero más está estoy tengo quiero puedo hola cómo qué del al su',
  fr: 'le la les de des et est un une que qui je j\'ai pour pas dans sur avec mon ma mes ne ce c\'est vous nous il elle suis bonjour comment du au',
  de: 'der die das und ist ich nicht ein eine zu mit auf für mein meine wie kann es sie wir habe bin von den dem im auch',
  pt: 'os de que em um uma é por para com não meu minha se como mas está estou tenho quero posso olá da na você',
  it: 'il lo la gli le di che un una è per con non mio mia si come ma sono ho voglio posso ciao del della mi',
  nl: 'de het een en ik niet van op voor met mijn hoe wat je wij zij heb ben dat die ook maar',
  hi: 'hai hain ka ki ke ko mein mera meri mere kya kaise nahi nahin aur ho hu hoon raha rahi kar karo ye bhi tha thi',
};
const WORDS = Object.fromEntries(Object.entries(SETS).map(([k, v]) => [k, new Set(v.split(' '))]));

export function isEnglish(text) {
  const letters = text.match(/\p{L}/gu) || [];
  if (!letters.length) return true;
  const latin = letters.filter(c => /\p{Script=Latin}/u.test(c)).length;
  if (latin / letters.length < 0.6) return false;
  const words = text.toLowerCase().replace(/’/g, "'").match(/[\p{L}']+/gu) || [];
  const count = k => words.reduce((n, w) => n + WORDS[k].has(w), 0);
  const en = count('en');
  return Object.keys(WORDS).every(k => k === 'en' || count(k) <= en || count(k) < 2);
}
