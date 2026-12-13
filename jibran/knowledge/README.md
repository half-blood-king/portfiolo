# Knowledge base for the "Ask about my experience" chatbot

Every `.md` file in this folder (except this README) is a source the chatbot can quote.
On each deploy, `scripts/ingest.mjs` splits them into chunks by `##` heading and stores
them in Upstash Vector. If Upstash isn't set up, the chat API reads these files directly
and uses keyword search instead, so the bot still works.

## Writing rules

- Write in the first person, as Jibran. The bot rewrites it as "Jibran"/"he" in answers.
- One topic per `##` section. Keep a section under ~250 words; split longer ones.
- Put facts, numbers and specifics in. Vague text gives vague answers.
- Anything inside `<!-- ... -->` is stripped before indexing. Placeholders use
  `<!-- TODO(Jibran): ... -->` so they never reach the bot. Replace them with real detail.
- Never add the phone number, salary figures or anything private. Everything here is public.
- The front matter line `source:` is shown to visitors as the citation for that file.
