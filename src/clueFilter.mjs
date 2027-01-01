// Used at build time and for unreviewed online text, never for a family's edits.
// Prefer short, literal school language. Reject the whole sense if sensitive.
const unsuitable =
  /\b(?:slang|vulgar|offensive|derogatory|dated|obsolete|archaic|euphemism|figuratively|informal|profan\w*|insult\w*|racis\w*|sex\w*|erotic\w*|porn\w*|nude|naked|genital\w*|intercourse|orgasm\w*|penis\w*|vagina\w*|anus|anal|testicle\w*|sperm\w*|breast\w*|buttock\w*|prostitut\w*|rape\w*|abortion\w*|pregnan\w*|fetish\w*|excret\w*|urine|feces|fuck\w*|shit\w*|damn\w*|hell|ass|bitch\w*|bastard\w*|crap\w*|cock\w*|dick\w*|piss\w*|whore\w*|slut\w*|nigg\w*|idiot\w*|stupid|dumb|hate\w*|ugly|violent\w*|violence|abuse\w*|murder\w*|kill\w*|suicid\w*|shoot\w*|death|dying|dead|corpse\w*|blood\w*|bomb\w*|terror\w*|weapon\w*|bullet\w*|gun\w*|rifle\w*|pistol\w*|stab\w*|tortur\w*|slave\w*|gambl\w*|drunk\w*|liquor\w*|alcohol\w*|wine|beer|whisk\w*y|drug\w*|cocaine|heroin|opioid\w*|cannabis|marijuana|smok\w*|tobacco|cigaret\w*|addict\w*)\b/i;
export function simpleText(text) {
  const words = text.split(/\s+/);
  return (
    text.length >= 4 &&
    text.length <= 115 &&
    words.length <= 19 &&
    !words.some((w) => w.length > 15) &&
    /^[a-z][a-z ,'.!?’-]*$/i.test(text) &&
    !unsuitable.test(text) &&
    !/\b(?:plural of|alternative form|past tense|see also|of or relating to|genus|taxonomy|abbreviation of|synonym of)\b/i.test(
      text,
    )
  );
}
export function containsWord(text, word) {
  return text
    .toLowerCase()
    .replace(/’/g, "'")
    .split(/[^a-z'-]+/)
    .includes(word);
}
