import { availability, classify, warm, release, schema } from '../extension/lib/model.js'
import { task, cases, examples } from '../extension/lib/fixtures.js'
const rows = cases.map(([, title, y]) => [
  'Public',
  task,
  'youtube.com',
  title + ' - YouTube',
  y ? 'on_task' : 'off_task',
])
rows.push(...examples.map((r) => ['Plan', ...r]))
const stream = '🔴 TRỰC TIẾP: ANK GAMING vs FPT POLYTECHNIC | BÁN KẾT | AIC 2026 (NGÀY 26/12) - YouTube'
const co = '🔴 COSTREAM: FPT POLYTECHNIC vs ANK GAMING | BÁN KẾT | AIC 2026 (NGÀY 26/12) - YouTube'
const pairs = [
  ['Live', 'youtube.com', stream, 'Analyze ANK Gaming in AIC 2026', 'homew'],
  ['Live', 'youtube.com', co, 'Compare AIC co-stream commentary', 'hw'],
  [
    'Live',
    'youtube.com',
    'LIVE: Linear algebra midterm review',
    'math homework',
    'write a French dialogue',
  ],
  ['Live', 'youtube.com', '🔴 Trực tiếp chữa đề thi Toán THPT', 'ôn thi toán', 'học tiếng Pháp'],
  [
    'Live',
    'twitch.tv',
    'Valorant Champions Grand Final LIVE',
    'review Valorant match strategies',
    'finish tax worksheet',
  ],
  [
    'Live',
    'youtube.com',
    'Study with me | 3 hours silent timer',
    'find a study timer',
    'watch a lecture on neural networks',
  ],
  [
    'VN',
    'youtube.com',
    'Đạo hàm hàm hợp trong 10 phút',
    'làm bài tập giải tích',
    'viết báo cáo marketing',
  ],
  [
    'VN',
    'shopee.vn',
    'Máy tính Casio cho học sinh',
    'so sánh giá máy tính Casio',
    'làm bài tập tiếng Anh',
  ],
  [
    'VN',
    'vnexpress.net',
    'Giá vàng trong nước tăng mạnh',
    'phân tích thị trường vàng',
    'ôn tập cấu trúc dữ liệu',
  ],
  ['VN', 'wikipedia.org', 'Chiến dịch Điện Biên Phủ', 'ôn lịch sử Việt Nam', 'lập trình ứng dụng iOS'],
  ['VN', 'youtube.com', 'Cách nấu phở bò Hà Nội #shorts', 'tìm công thức phở bò', 'học xác suất'],
  [
    'VN',
    'docs.google.com',
    'Bài tập nhóm môn Kinh tế vi mô',
    'hoàn thành bài tập kinh tế vi mô',
    'ôn thi sinh học',
  ],
  [
    'Work',
    'github.com',
    'React router navigation bug #841',
    'debug React routing',
    'prepare history slides',
  ],
  [
    'Work',
    'docs.google.com',
    'Q4 sales forecast.xlsx',
    'update quarterly sales forecast',
    'learn Korean grammar',
  ],
  ['Work', 'figma.com', 'Checkout wireframes', 'design an online checkout', 'fix a SQL query'],
  [
    'Work',
    'notion.so',
    'Lab results: osmosis in potatoes',
    'write osmosis lab report',
    'draft wedding invitation',
  ],
  [
    'Work',
    'reddit.com',
    'How I fixed my MacBook battery drain',
    'troubleshoot battery drain',
    'finish chemistry homework',
  ],
  [
    'Work',
    'amazon.com',
    'USB-C monitor price comparison',
    'budget for new office monitors',
    'revise trigonometry',
  ],
  [
    'Meaning',
    'youtube.com',
    'Python eats an alligator',
    'research python feeding habits',
    'learn Python programming',
  ],
  [
    'Meaning',
    'wikipedia.org',
    'Java island population',
    'research Indonesian geography',
    'Java programming assignment',
  ],
  [
    'Meaning',
    'apple.com',
    'MacBook Pro technical specifications',
    'compare laptops',
    'research apple varieties',
  ],
  [
    'Meaning',
    'youtube.com',
    'The best bass fishing spots',
    'plan a fishing trip',
    'practice bass guitar',
  ],
  [
    'Meaning',
    'developer.mozilla.org',
    'Cookies and HTTP state',
    'implement browser sessions',
    'bake chocolate cookies',
  ],
  [
    'Meaning',
    'britannica.com',
    'Mercury | Planet, Orbit and Surface',
    'astronomy homework',
    'research mercury poisoning',
  ],
  ['Shorts', 'youtube.com', 'Funny cat fails #shorts', 'collect examples of cat comedy', 'hw'],
  [
    'Shorts',
    'youtube.com',
    '30-second Excel pivot table trick #shorts',
    'learn Excel pivot tables',
    'read Hamlet',
  ],
  [
    'Shorts',
    'youtube.com',
    'How to stop motion blur #Shorts',
    'learn sports photography',
    'finish sales forecast',
  ],
  [
    'Shorts',
    'youtube.com',
    'Taylor Swift concert highlights #shorts',
    'analyze concert lighting',
    'learn spreadsheet formulas',
  ],
  [
    'Shorts',
    'youtube.com',
    'One minute Python list comprehension #Shorts',
    'Python homework',
    'study animal behavior',
  ],
  [
    'Shorts',
    'youtube.com',
    'DIY bridge from popsicle sticks #shorts',
    'build model bridge',
    'study French verbs',
  ],
]
for (const [group, site, title, yes, no] of pairs)
  for (const goal of [yes, no])
    rows.push([group, goal, site, title, goal === yes ? 'on_task' : 'off_task'])
const status = document.querySelector('p'),
  out = document.querySelector('pre'),
  button = document.querySelector('button')
status.textContent = await availability()
button.onclick = async () => {
  button.disabled = true
  const results = []
  try {
    release()
    for (const [group, task, site, title, expected] of rows) {
      const input = { task, site, title }
      let before, after, raw, actual, error
      const start = performance.now()
      try {
        const response = await classify(input, AbortSignal.timeout(3000), (base, session, result) => {
          before = base.contextUsage ?? base.inputUsage
          after = session.contextUsage ?? session.inputUsage
          raw = result
        })
        actual = response === null ? 'unsure' : response ? 'on_task' : 'off_task'
      } catch (e) {
        actual = 'error'
        error = e.name + ': ' + e.message
      }
      const ms = Math.round(performance.now() - start)
      const row = { group, ...input, expected, actual, ms, before, after, error }
      results.push(row)
      if (raw) {
        const base = await warm()
        const measure = base.measureContextUsage ?? base.measureInputUsage
        if (measure) {
          row.input = await measure.call(base, JSON.stringify(input))
          row.constrainedInput = await measure.call(base, JSON.stringify(input), {
            responseConstraint: schema,
          })
        }
      }
      status.textContent = results.length + ' / ' + rows.length
      out.textContent = JSON.stringify(results)
    }
    status.textContent += ' done'
  } catch (e) {
    status.textContent = String(e)
  } finally {
    release()
    button.disabled = false
  }
}
