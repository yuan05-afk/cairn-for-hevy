/**
 * Every public note is read by this before anyone else sees it.
 *
 *   "no"     links, addresses and phone numbers: told at once, so the person can fix it
 *   "hold"   words or writing this cannot judge: a person reads it first
 *   "yes"    goes into the book
 *
 * It holds too much rather than too little. Swearing at a barbell is fine; aiming it at people is not.
 */
export type Verdict = { verdict: "yes" } | { verdict: "hold" } | { verdict: "no"; why: string };

const LOOKALIKE: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s", "!": "i", "|": "i" };

const plain = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
const undisguised = (s: string) => plain(s).replace(/[013457@$!|]/g, (c) => LOOKALIKE[c]!);

const LINK = /https?:|www\.|\b[a-z0-9-]{2,}\s?(?:\.|\(dot\)|\[dot\])\s?(?:com|net|org|io|app|gg|me|ly|co|tv|xyz|link|shop|store|info|biz|dev|fit|ru|de|es|uk|ph)\b/i;
const EMAIL = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
const HANDLE = /(?:^|\s)@[a-z0-9_.]{3,}/i;
const APPS = /\b(?:whats\s?app|telegram|snapchat|only\s?fans|discord|insta(?:gram)?|tik\s?tok)\b/i;

/** Whole words, or word beginnings when ending in *. English, Spanish, Portuguese, French, German, Tagalog. */
const HOLD = `
 nigg* nigga* faggot* fag fags tranny trannies retard* kike* spic spics chink* gook* wetback* paki pakis coon coons dyke dykes shemale*
 nazi* hitler heil kkk rapist rape raped raping rapes molest* pedo* paedo*
 kys suicide suicid* selfharm cutmyself hangmyself killmyself killyourself killurself
 bomb terrorist* jihad* shootup
 cunt* whore* slut* bitch* cum cumming dick dicks cock cocks penis* vagina* pussy pussies tits boobs nude nudes porn* sex sexy sexting blowjob* handjob* dildo* horny
 steroid* trenbolone tren clenbuterol dnp anavar dianabol winstrol anadrol
 puta* puto* maricon* zorra* pendej* verga* violar violador* negrata* sudaca* panchito*
 viado* buceta* caralho* piranha* estupr* vadia*
 pute* putain salope* encule* pede pedes negre* bougnoul* connasse* viol violeur*
 fotze* hure* hurensohn* schlampe* neger* schwuchtel* kanake* missgeburt* vergewaltig*
 putangina* tangina* gago gaga bobo pokpok* bakla* bayot* tomboy kantot* iyot* puke titi burat*
 fatty fatass anorexi* bulimi* purge purging starve starving
`.trim().split(/\s+/);
const exact = new Set(HOLD.filter((w) => !w.endsWith("*")));
const beginnings = HOLD.filter((w) => w.endsWith("*")).map((w) => w.slice(0, -1));
/** Phrases, checked with spaces and signs removed, so s p a c i n g does not help. */
const JOINED = ["killyourself", "killurself", "killmyself", "hangmyself", "wanttodie", "endmylife", "gokillurself", "nigger", "nigga", "faggot", "heilhitler", "onlyfans"];
const AIMED = /\b(?:fuck|screw|hate|kill|punch|shoot)\s+(?:you|u|off|all|them|those|every|your)\b/;

const badWord = (w: string) => exact.has(w) || beginnings.some((b) => w.startsWith(b));

export function screen(...parts: string[]): Verdict {
  const text = parts.join("\n");
  if (LINK.test(text) || EMAIL.test(text)) return { verdict: "no", why: "Books hold words only. Please take out the link or address." };
  if (HANDLE.test(text) || APPS.test(text)) return { verdict: "no", why: "Please leave out account names and other apps." };
  // Ten digits in one run. Dates and "100 105 110" stay well under that.
  if ((text.match(/\+?\d[\d\s().-]*/g) ?? []).some((run) => run.replace(/\D/g, "").length >= 10)) return { verdict: "no", why: "Please leave out phone numbers." };

  // Words we cannot read, we do not wave through.
  const letters = text.match(/\p{L}/gu) ?? [];
  if (letters.some((c) => !/\p{Script=Latin}/u.test(c))) return { verdict: "hold" };
  if (parts.some((p) => !/\p{L}/u.test(p))) return { verdict: "hold" };

  const oneVowel = (s: string) => s.replace(/([aeiou])\1+/g, "$1"); // niiice -> nice
  for (const form of [plain(text), undisguised(text), oneVowel(undisguised(text))]) {
    if (AIMED.test(form)) return { verdict: "hold" };
    if (form.split(/[^a-z]+/).some((w) => w && (badWord(w) || badWord(w.replace(/(.)\1{1,}/g, "$1"))))) return { verdict: "hold" };
    const joined = form.replace(/[^a-z]/g, "");
    if (JOINED.some((p) => joined.includes(p))) return { verdict: "hold" };
    // l i k e  t h i s
    const spaced = form.match(/(?:\b[a-z]\b[\s._*-]*){3,}/g) ?? [];
    if (spaced.some((run) => badWord(run.replace(/[^a-z]/g, "")))) return { verdict: "hold" };
  }
  return { verdict: "yes" };
}
