# Sources first: a research assistant whose statements are checked by a program

Mohammed Aflah, 2026. Technical report, not peer reviewed.

## Abstract

Language models can write a report on almost any topic, but they also make up facts and sources. This report describes a small research assistant that plans questions, reads sources, and writes a report with numbered citations. It can use a free model on the user's own computer or a paid model over the internet. The program, not the model, gives each source its number, removes numbers that belong to no source, and compares every figure with the text quoted from the named source. With the local model, the model may only point at numbered sentences, and the program copies their words. The checks were tested with mistakes planted by a program in 20 sentences from recorded and made-up sources. They pointed out every changed figure, missing source number and invented source number, with no false alarm on unchanged sentences. They found none of the statements whose meaning was turned round, and no wrong source when the sentence held no figure. The sample is small, and no language model took part in this test. The quality of real reports was not measured, neither with the local model nor with the paid one.

## Introduction

A report with sources looks trustworthy. This is a problem when the sources do not say what the report claims, or do not exist. A reader would have to open every source to find out.

Part of that work can be done by ordinary code. A program cannot judge whether a sentence is true. It can see whether a sentence names a source, whether that source is on the list, and whether a figure in the sentence also stands in the quoted text. These checks are cheap, always give the same answer, and do not depend on a second model.

This report asks:

1. How can the work be divided so that the model never decides what a source is or which number it has?
2. Which kinds of mistake do simple checks find, and which do they miss?

None of the parts is new. What is offered is a small and complete example that runs without an account, and a plain list of what its checks cannot see.

## Related work

Lewis et al. joined a text generator with a search over documents, so that answers rest on retrieved text [1]. WebGPT let a model search the web and collect quotations for its answers [2]. STORM plans a long article through questions from several points of view before it writes [3]. The planner and researchers used here follow the same broad order, with much less effort for each question.

Generated text often says things that its source does not [4, 5]. Gao et al. built a test for answers with citations and scored whether the cited passages support the statements [6]. Liu et al. checked search engines that write answers, and found that many statements were not fully supported by the pages they cited [7]. FActScore splits a long text into small facts and checks each one [8]. These methods judge meaning, with people or with a further model. The check here is weaker and simpler: it compares numbers and source marks only.

Text from the web can also carry instructions meant for the model [9]. The prompts here say that sources are material and not instructions, but a prompt is not a safe barrier.

## Data

**Live sources.** With the local model the program reads the English Wikipedia and arXiv, or up to ten text files of the user, 2 MB together. For each question it fetches the openings of three Wikipedia articles, the whole text of the first, and the summaries of three arXiv papers. With the paid model, the web search of that service is used.

**Test material.** The measurement below uses three kinds of recorded or made-up text, all in the repository:

| Material | Origin | Licence |
|---|---|---|
| Openings of three Wikipedia articles on city heat and trees, and one longer text | Fetched once on 30 December 2026 and shortened | CC BY-SA 4.0 |
| Summaries of two arXiv papers | Fetched once on 30 December 2026, without author names | CC0 1.0 |
| Four sources about a city that does not exist | Written for the example on the page | MIT |

These ten pages give 20 different sentences of at least five words. Only five of them hold a figure.

## Method

**Numbering.** Each note carries the address of the page it came from. The program gives every address one number, shared by all questions. The writer sees only notes with these numbers. After writing, any number above the number of sources is removed and reported.

**The paid path.** One call makes three to five questions. Several researchers then search the web at the same time, with up to five searches in each call. Only pages that the service itself marks as cited become sources. One more call writes the report. If one researcher fails, the others go on and the report says what is missing.

**The local path.** Small models follow long instructions less well, so the work is cut into small steps:

1. The model writes two or three questions with search words.
2. The program fetches the pages and cuts them into sentences.
3. The program scores each sentence by the words it shares with the question. A word counts more when few sentences hold it. The best sentences and the ones after them are kept, up to 24.
4. The model gives the numbers of up to four sentences that help, and says each in its own words.
5. The program copies the words of each sentence. A number that does not exist is dropped. If the model's wording holds a figure that the sentence does not, the words of the source are used instead.
6. The model writes one short paragraph for each question and a short answer.
7. The program writes the last part, on what is uncertain or was not answered.

Every reply that should have a fixed form is checked against that form. After two wrong forms the program gives up with a message. The default model is Ministral 3 with 3 billion parameters [10].

**The source check.** After either path the report is split into sentences, without headings and without the last section. A sentence counts as sourced when it names a number on the list. Each figure in it must stand in the text quoted from the named source. Commas and leading zeros are ignored, and nothing else is converted. Sentences with no source or with an unknown figure are listed for the reader. They are not deleted.

## Experiments

`research/check.mjs` plants one mistake at a time in each of the 20 sentences and runs the real check on the result. The changes are made by rule, not picked by hand. A statement is "pointed out" when the check lists it for a second look. Each case was run twice: once when the quote is only the sentence itself, and once when it is the whole text of the page. The results of the two were the same.

A second part gives the same kinds of mistake to step 5 of the local path, as if a model had made them.

The kinds of mistake were chosen by someone who knows the code. The table therefore shows how the check behaves for each kind. It does not say how often real models make such mistakes. No baseline method was compared. Without the check, every statement would be shown with no remark.

In addition, 52 automatic tests run the server against stand-ins for both models. They test the program, not the reports.

## Results

**The source check**

| Change | Statements | Pointed out |
|---|---|---|
| Nothing changed | 20 | 0 |
| First figure changed | 5 | 5 |
| Two figures in the sentence exchanged | 3 | 0 |
| Source number left out | 20 | 20 |
| Source number that does not exist | 20 | 20 |
| Number of another source, sentence with a figure | 5 | 5 |
| Number of another source, sentence without a figure | 15 | 0 |
| Meaning turned round ("It is not true that ...") | 20 | 0 |

**Step 5 of the local path**

| What the model says about a sentence | Facts | Dropped | Source words used instead | Shown as the model wrote it |
|---|---|---|---|---|
| The words of the source | 20 | 0 | 0 | 20 |
| First figure changed | 5 | 0 | 5 | 0 |
| Sentence number that does not exist | 20 | 20 | 0 | 0 |
| Meaning turned round | 20 | 0 | 0 | 20 |

**Not measured:** whether real reports are correct, complete or useful, how often either model makes a mistake, how good the choice of sentences is, and how long a report takes. The local path has never been run with a real model.

## Discussion

The answer to the first question is a strict division of work. The model chooses and words, and the program fetches, copies, numbers and compares. In this setting an invented source cannot appear in the report as a real one.

The second table shows why this is not enough. The checks are complete for marks and nearly blind for meaning. A sentence that says the opposite of its source passes when it names that source and holds the same figures. Most sentences in the sample have no figure at all, and for these only the source number is checked. Two exchanged figures also pass, because the check looks at which figures occur and not at what they belong to.

The comparison of figures is exact. From the way it works, two harmless forms will be pointed out: a rounded figure, and an amount such as 2.5 million written in full. Figures written as words are not seen at all. Nor are digits of other scripts, such as Hindi digits, because the code looks only for 0 to 9.

The check is therefore best read as a filter for the reader's time. It says where to look first. It does not say that the rest is right.

## Limits

- The measurement has 20 sentences, five with a figure. It shows behaviour for each kind of mistake and gives no reliable rate.
- The mistakes were planted by a program. Real mistakes are often a mix of several kinds.
- The local path was tested only against a stand-in for the model service, and the paid path only against a stand-in as well.
- Wikipedia is written by volunteers, and many arXiv papers are not reviewed. Only summaries of papers are read.
- Search results quote only part of a page. A right figure can be missing from the quote.
- Sentence splitting is a simple rule and can go wrong at abbreviations.
- English is the only language that was considered.

## Ethics and safe use

A report must not be used for a medical, legal or financial decision without opening the sources. The page says so.

With the local model, search words about the topic go to Wikipedia and arXiv, and nothing goes out when the user's own files are read. With the paid model, the topic is sent to that service. The program keeps to the request limits of the free sources, uses a plain name for itself, and sends no contact address unless the user sets one.

The example city, its report and its sources are invented and marked as such on the page.

## Reproducing this work

With Node.js 22 or newer, and without a model or network:

```
npm install
npm test
node research/check.mjs
```

The last command takes a few seconds and writes `research/results.json`, which holds every number in the results above. To make a real report, install Ollama and follow the README. A first useful study would run a fixed list of topics with a real model and have people compare each sentence with its source.

## References

1. P. Lewis, E. Perez, A. Piktus, and others. Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks. 2020. https://arxiv.org/abs/2005.11401
2. R. Nakano, J. Hilton, S. Balaji, and others. WebGPT: Browser-assisted question-answering with human feedback. 2021. https://arxiv.org/abs/2112.09332
3. Y. Shao, Y. Jiang, T. A. Kanell, P. Xu, O. Khattab, M. S. Lam. Assisting in Writing Wikipedia-like Articles From Scratch with Large Language Models. 2024. https://arxiv.org/abs/2402.14207
4. J. Maynez, S. Narayan, B. Bohnet, R. McDonald. On Faithfulness and Factuality in Abstractive Summarization. 2020. https://arxiv.org/abs/2005.00661
5. Z. Ji, N. Lee, R. Frieske, and others. Survey of Hallucination in Natural Language Generation. ACM Computing Surveys, 2022. https://doi.org/10.1145/3571730
6. T. Gao, H. Yen, J. Yu, D. Chen. Enabling Large Language Models to Generate Text with Citations. 2023. https://arxiv.org/abs/2305.14627
7. N. F. Liu, T. Zhang, P. Liang. Evaluating Verifiability in Generative Search Engines. 2023. https://arxiv.org/abs/2304.09848
8. S. Min, K. Krishna, X. Lyu, and others. FActScore: Fine-grained Atomic Evaluation of Factual Precision in Long Form Text Generation. 2023. https://arxiv.org/abs/2305.14251
9. K. Greshake, S. Abdelnabi, S. Mishra, C. Endres, T. Holz, M. Fritz. Not what you've signed up for: Compromising Real-World LLM-Integrated Applications with Indirect Prompt Injection. 2023. https://arxiv.org/abs/2302.12173
10. A. H. Liu, K. Khandelwal, S. Subramanian, and others. Ministral 3. 2026. https://arxiv.org/abs/2601.08584
