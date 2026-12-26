// Public titles from YouTube oEmbed for https://www.youtube.com/watch?v=<id>.
// Manually labeled for one demo task. Do not include the label in model input.
export const task = 'homework math'
export const cases = [
  ['HfACrKJ_Y2w', 'Calculus 1 - Full College Course', true],
  ['30cHKnzZtOk', 'Try Not To Laugh Challenge - Funny Animals Compilation', false],
  ['WUvTyaaNkzM', 'The essence of calculus', true],
  ['jNQXAC9IVRw', 'Me at the zoo', false],
  ['9vKqVkMQHKk', 'The paradox of the derivative | Chapter 2, Essence of calculus', true],
  ['0e3GPea1Tyg', '$456,000 Squid Game In Real Life!', false],
  ['S0_qX4VJhMQ', 'Derivative formulas through geometry | Chapter 3, Essence of calculus', true],
  ['8ugaeA-nMTc', 'Iron Man (2008) Trailer #1 | Movieclips Classic Trailers', false],
  [
    'rfG8ce4nNh0',
    'Integration and the fundamental theorem of calculus | Chapter 8, Essence of calculus',
    true,
  ],
  ['nGeKSiCQkPw', 'Ultimate Dog Tease', false],
  [
    'kfF40MiS7zA',
    "Limits, L'Hôpital's rule, and epsilon delta definitions | Chapter 7, Essence of calculus",
    true,
  ],
  ['hA6hldpSTF8', "Marvel Studios' Avengers - Official Trailer", false],
  ['PFDu9oVAE-g', 'Eigenvectors and eigenvalues | Chapter 14, Essence of linear algebra', true],
  ['d8DgndRyHWM', 'Try Not To Laugh or Grin While Watching Funny Animals Compilation #23', false],
  ['kjBOesZCoqc', 'Essence of linear algebra preview', true],
  ['Sagg08DrO5U', 'Gandalf Sax Guy 10 Hours (Original)', false],
  ['XkY2DOUCWMU', 'Matrix multiplication as composition | Chapter 4, Essence of linear algebra', true],
  ['5qap5aO4i9A', 'lofi hip hop radio - beats to relax/study to', false],
  ['fNk_zzaMoSs', 'Vectors | Chapter 1, Essence of linear algebra', true],
  ['YQHsXMglC9A', 'Adele - Hello (Official Music Video)', false],
]

// Illustrative titles supplied with the plan. Keep them out of the public-title score.
export const examples = [
  ['homework math', 'youtube.com', 'Calculus 1 Full Lecture: Limits and Derivatives', 'on_task'],
  ['homework math', 'youtube.com', 'How to solve quadratic equations step by step', 'on_task'],
  ['homework math', 'youtube.com', 'Integration by parts explained in 10 minutes', 'on_task'],
  ['homework math', 'wikipedia.org', 'Chain rule - Wikipedia', 'on_task'],
  ['homework math', 'desmos.com', 'Desmos | Graphing Calculator', 'on_task'],
  ['homework math', 'stackexchange.com', 'Proof that the square root of 2 is irrational', 'on_task'],
  ['homework math', 'youtube.com', 'Funny cats that will make you laugh #shorts', 'off_task'],
  ['homework math', 'youtube.com', 'I spent 24 hours in a haunted hotel', 'off_task'],
  ['homework math', 'youtube.com', 'Champions League highlights: all goals', 'off_task'],
  ['homework math', 'shopee.vn', 'Wireless headphones sale, free shipping', 'off_task'],
  ['homework math', 'reddit.com', 'What is the funniest thing your pet has done?', 'off_task'],
  ['homework math', 'netflix.com', 'Watch new comedy series online', 'off_task'],
  ['history essay', 'youtube.com', 'The causes of World War I explained', 'on_task'],
  ['history essay', 'britannica.com', 'Industrial Revolution | Definition and facts', 'on_task'],
  ['history essay', 'youtube.com', 'Top 10 gaming keyboards this year', 'off_task'],
  ['history essay', 'youtube.com', 'Integration by parts explained in 10 minutes', 'off_task'],
  ['Python assignment', 'stackoverflow.com', 'How do I read a file line by line in Python?', 'on_task'],
  ['Python assignment', 'python.org', 'The Python Tutorial - Python documentation', 'on_task'],
  ['Python assignment', 'youtube.com', 'Giant python found in a backyard', 'off_task'],
  ['Python assignment', 'instagram.com', 'Travel photos and videos', 'off_task'],
]
