// High-precision local backup. Unknown titles stay open.
const words = (text) =>
  text
    .toLowerCase()
    .normalize('NFKC')
    .match(/[\p{L}\p{N}]+/gu) || []
const generic = new Set(
  'the for and that this watch with from about learn study studying homework work project research read write notes assignment finish practice revise revision review class course essay prepare exam video youtube google shorts lecture help'.split(
    ' ',
  ),
)
const topics = [
  /\b(math(s|ematics)?|calcul(us|ate)|equations?|limits?|derivatives?|algebra|matri(x|ces)|eigen\w+|integrals?|integration|geometry|trigonometry|probability|statistics|vectors?|fractions?|quadratic|arithmetic|differentiation)\b/i,
  /\b(programming|coding|code|computer science|javascript|python|typescript|algorithms?|java|react|html|css|debugging|github|stack overflow)\b/i,
  /\b(chemistry|chemical|molecules?|titration|stoichiometry|organic compounds?|periodic table)\b/i,
  /\b(biology|cells?|genetics?|mitosis|dna|photosynthesis|biological)\b/i,
  /\b(physics|motion|velocity|newton|forces?|mechanics|electricity|quantum)\b/i,
  /\b(film|cinema|movie|trailer|filmmaking)\b/i,
  /\b(music|piano|guitar|chords?|melody|song|singing)\b/i,
]
const distractions =
  /\b(funny|funniest|lol|comedy|compilation|try not to laugh|pranks?|memes?|challenge|fails?|tease|gossip|haul|vlog|reactions?|unboxing|highlights|gameplay|minecraft|fortnite|roblox|speedrun|squid game|movieclips|official (music )?video|official trailer|trailer|live stream|stand.up|cute (cats?|dogs?|puppies)|celebrity|bloopers|dance|[0-9]+ hours|music video|m\/v|gaming)\b/i
const feeds =
  /^(?:www\.|m\.)?(?:instagram\.com|facebook\.com|tiktok\.com|reddit\.com|x\.com|twitter\.com|twitch\.tv)$/
export function rules({ task, title, site = '', short = false }) {
  const terms = new Set(words(task).filter((x) => x.length > 2 && !generic.has(x)))
  if (words(title).some((x) => terms.has(x)) || topics.some((re) => re.test(task) && re.test(title)))
    return true
  if (distractions.test(title)) return false
  if (
    /\b(tutorial|lecture|course|explained|lesson|how to|study guide|textbook|university|khan academy|homework|assignment|exam|library|scholar)\b/i.test(
      title,
    )
  )
    return true
  if (short || feeds.test(site)) return false
  return null
}
