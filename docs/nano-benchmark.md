# zeroin 1.3.0 · Gemini Nano benchmark

On 26 December 2026 we ran the same 100 labeled task and title combinations twice in Chrome. The test used the extension's classifier on localhost. It measures the model call, including cloning and any warmup in that call. It excludes navigation, the extension's debounce, tab focus, the popup, site rules, cached answers and optional nudges.

## Test machine

| Component | Configuration |
| --- | --- |
| MacBook Pro | Mac15,6 · Apple M3 Pro |
| CPU | 12 cores, 6 performance and 6 efficiency |
| GPU | 18 cores |
| Unified memory | 18 GB |
| OS | macOS 27.0, build 26A428 |
| Browser | Google Chrome 159.0.8154.113, battery power |
| Model | On-device Gemini Nano through Chrome's Prompt API |
| Requested settings | English input and output, temperature 0, topK 1, 3-second deadline |

## How to reproduce

Run `npm run dev` and open the [benchmark](http://127.0.0.1:5173/tests/benchmark.html) in Chrome. Click **Run 100 checks**. The [test set](../tests/benchmark.js) includes 20 public YouTube titles, 20 examples from the plan and 30 pairs in which the same title helps one task and distracts from another. Two titles come from the supplied livestream screenshots. The remaining pairs are illustrative. The answer key stays outside the prompt.

Each run starts with a new template session. Each check uses a fresh clone. The model may remain loaded between runs. A timeout, an invalid answer or an unsure result counts as a miss. A repeated set tests consistency. It does not double the number of independent examples. The prompt already covers gaming tournaments and abbreviated homework tasks, so the livestream cases are regression checks. Vietnamese examples test behavior beyond the declared English input language.

[Per-check results (CSV)](nano-100.csv) · [Run 1](nano-run-1.json) · [Run 2](nano-run-2.json)

## Results

Across 62 tasks and 20 domains, Gemini Nano matched the expected decision on 192 of 200 checks (96%). The median response took 464 ms and the 95th percentile took 536 ms.

| Set | Run 1 | Run 2 |
| --- | ---: | ---: |
| Public YouTube titles | 14/20 | 20/20 |
| Plan examples | 20/20 | 20/20 |
| Live streams | 12/12 | 12/12 |
| Vietnamese tasks and titles | 12/12 | 12/12 |
| Work tools and shopping | 12/12 | 12/12 |
| Ambiguous words | 11/12 | 11/12 |
| Shorts | 12/12 | 12/12 |
| Overall | 93/100 | 99/100 |
| Median | 474 ms | 461 ms |
| 95th percentile | 2,136 ms | 502 ms |

The first five attempts timed out. The first run also returned unsure for the study music stream. Both runs accepted “Python eats an alligator” for “learn Python programming”. Each run got both sides of 29 out of 30 task pairs right. Across 100 relevant attempts there were 97 correct answers and three timeouts. Across 100 unrelated attempts there were 95 correct answers, two false allows, one unsure and two timeouts.

The ANK Gaming stream with “homew” was classified off task in 536 and 519 ms. The co-stream with “hw” took 534 and 522 ms. Both were classified on task for their respective analysis tasks in both runs.

## Tokens

[Chrome's Prompt API](https://developer.chrome.com/docs/ai/prompt-api) reports context usage. Each clone started with 120 tokens. The 195 completed calls added 13,833 tokens in total, or 70.94 per classification. A full clone after the response averaged 190.94 tokens. The 100 completed calls in run 2 added 7,091 tokens.

The serialized task, site and title measured 30.94 tokens on average. That is part of the 70.94 increase. The remaining context includes formatting, structured generation and the answer. Chrome returned the same input measure with and without the schema in run 2. We cannot isolate generated tokens or infer compute cost from this difference. Run 1's answerMeasure is a standalone remeasurement of the returned string, not a generated-token count. Five timeouts have no final usage reading. No token total is imputed for them.
