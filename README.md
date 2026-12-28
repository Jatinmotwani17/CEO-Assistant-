# Aravali CEO Assistant: synthetic dataset v1

Two weeks (14 to 28 Nov 2026) in the working life of **Vikram Shekhawat, MD & CEO of Aravali Forge & Precision Ltd.**, a fictional Rs 1,140 Cr forging and auto-components maker with plants at Chakan (Pune) and Rajkot.

Everything here is invented: companies, people, phone numbers, email addresses and figures. Email domains end in `.example`. Any resemblance to real entities is coincidental.

## Why it is built this way

A CEO's assistant is only useful if it can join things up across channels. So this is not a pile of unrelated messages. Eleven storylines run through every channel, and most answers need two or three sources:

| # | Storyline | Where it shows up |
|---|---|---|
| SL1 | Safety-part quality escape at the biggest customer (QPR, sorting, 8D, audit, debit notes) | transcripts, email, WhatsApp, calls |
| SL2 | Press breakdown caused by a preventive maintenance job that production deferred | old emails, transcripts, WhatsApp, PM schedule, production data |
| SL3 | Second customer's schedule shortfall and premium freight claim | email, WhatsApp |
| SL4 | Steel supplier price increase and negotiation | email, transcript, price table |
| SL5 | German export RFQ: plant visit, price debate between Sales and Finance, quote | email, transcripts, WhatsApp |
| SL6 | Term loan, receivables and working capital squeeze | transcript, email, SMS, ageing table |
| SL7 | Shop-floor hand injury and machine guarding | SMS alert, email, WhatsApp, union transcript |
| SL8 | Union wage settlement | Hindi transcript, email, private WhatsApp |
| SL9 | Board meeting: pack, director's questions, decisions | email |
| SL10 | Pollution board consent expiry, vendor pilot, industry panel, pending approvals | email, WhatsApp |
| SL11 | Family: school function clash, anniversary, puja, parents' 50th | WhatsApp, SMS, calendar |

The storylines collide on purpose. The audit finds a second over-life die that was sitting in the die register the day before. The export customer's approved-mill list changes the steel negotiation. Four separate deadlines land on Monday 30 Nov and only one of them is in the calendar.

## Contents

```
company/        company_profile.json   plants, customers, glossary, conventions
                contacts.json          33 people: role, organisation, email, phone, relationship
meetings/       M1..M7 .json and .txt  7 transcripts, 188 speaker turns; index.json
email/          emails.json            45 emails in 18 threads (inbox and sent)
whatsapp/       chats.json             9 chats, 214 messages (3 groups, 6 direct)
                export_<chat>.txt      same chats in native WhatsApp export format
sms_calls/      sms.json, call_log.json  21 SMS (bank, airline, plant alerts, school), 28 calls
calendar/       events.json            35 events incl. cancelled, rescheduled, delegated
plant_data/     daily_production.csv   line-wise plan vs actual, OEE, downtime, absenteeism (1-28 Nov)
                die_life_register.csv  snapshot the evening before the customer audit
                pm_schedule.csv        preventive maintenance status
                receivables_ageing.csv, steel_prices.csv, customer_schedule_nov.csv
ground_truth/   storylines.json                  what actually happened, with source ids
                open_items_as_of_2026-11-28.json 23 open commitments with owner, due date, sources
                eval_questions.json              30 questions with reference answers and sources
                reference_brief_2026-11-30.md    hand-written gold morning brief
manifest.json   counts
```

## Formats

- All timestamps are ISO 8601 in IST (`+05:30`).
- Source ids used in ground truth: `M1`..`M7` (meetings), `E001`..`E045` (emails), `S001`..`S021` (SMS), `WA:<chat_id>` (a WhatsApp chat), or a file path.
- Transcript segment: `seg_id, start_sec, end_sec, speaker, speaker_org, text`.
- Email: `email_id, thread_id, datetime, from, to, cc, subject, body, attachments (names only), labels, mailbox`.
- WhatsApp message: `message_id, datetime, sender, sender_phone, from_me, type (text | media | voice_note), text`. Voice notes carry a transcript in the text.
- Money is in INR. 1 lakh = 100,000 and 1 crore (Cr) = 10,000,000. EUR at Rs 102.

## Realism choices worth knowing

- **Language.** Internal talk is Indian English with Hindi code-switching in Roman script. The union meeting (M4) and the Chairman's messages are mostly Hindi. Nothing is translated.
- **Noise.** A newsletter, a cold sales email, OTPs, FASTag and club SMS, family chatter, stale calendar entries.
- **Things that are deliberately hard:** information told in confidence (union floor price), a promise with no evidence of delivery (8D summary to the German customer), a request nobody answered (attendance incentive), a risk visible only in a CSV (over-life die, overdue PM), and deadlines that exist only inside message bodies.

## What you can build and test on it

1. Morning brief and end-of-day digest (gold example included).
2. Commitment and action tracker across channels (`open_items` is the answer key).
3. Cross-source Q&A with citations (`eval_questions`).
4. Meeting minutes and action extraction from transcripts.
5. Calendar conflict detection and rescheduling (20 Nov and 24 Nov are the test days).
6. Proactive alerts from plant data joined to messages.
7. Reply drafting in the CEO's voice (his sent emails and WhatsApp replies are the style samples).
8. Confidentiality handling: what must not leak into a summary for the wider team (Q29).

## Limits

- Transcripts are condensed to the decision-carrying exchanges, about 4 to 7 minutes of speech each. The calendar holds the real meeting lengths.
- One company, one fortnight, one CEO. Attachments are file names only.
- Plant data is generated from a seeded script and matches every number quoted in the messages, but it is not a full ERP extract.
