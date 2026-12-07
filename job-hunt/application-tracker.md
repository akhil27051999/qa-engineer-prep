# Application tracker

> How to track every application, follow-up and interview so nothing slips and you learn from each round. All levels. Template: [application-tracker.csv](application-tracker.csv).

## Why track at all

When you apply to many roles over several weeks, details blur: which resume version went where, who the recruiter was, what the hiring manager said about the team. A tracker stops missed follow-ups and, more importantly, shows **patterns**: which round you keep failing, which sources produce interviews, which resume version gets replies.

## The template

[application-tracker.csv](application-tracker.csv) opens in any spreadsheet tool. The three rows in it are **fictional examples**; delete them before you start.

| Column | What to put in it |
|---|---|
| `id` | Running number |
| `date_applied` | `YYYY-MM-DD`, so it sorts correctly |
| `company` | Company name |
| `role_title` | Exact title from the ad (titles vary; see [title mapping](../00-roadmap/expectations.md#how-titles-map)) |
| `level` | `0-2`, `2-4` or `4-5`, your read of the level from the ad |
| `company_type` | `product`, `service` or `startup`; loops differ ([see why](../00-roadmap/expectations.md#how-the-loop-changes-by-company-type)) |
| `source` | Referral, careers page, job board, recruiter, community |
| `job_link` | Link to the ad. Save a copy of the text too; ads get taken down |
| `referral_contact` | Who referred you, if anyone |
| `resume_version` | Which version you sent (`v3-sdet`, `v2-qa`) |
| `status` | One of the statuses below |
| `next_action` | The single next thing you must do |
| `next_action_date` | When. Sort by this column every morning |
| `rounds_done` | Rounds completed so far, separated by `;` |
| `last_contact_date` | Last time you heard from them |
| `notes` | Loop format, names, what was asked, feedback |

### Statuses

Use a fixed list so you can filter and count:

```
Saved -> Applied -> Recruiter screen -> Technical round scheduled -> In loop
      -> Offer -> Accepted / Declined
Any stage -> Rejected / Withdrawn / No response
```

Mark **No response** after about three weeks without a reply and one polite follow-up.

## A daily and weekly routine

**Daily (10 minutes):**

1. Sort by `next_action_date`. Do everything due today.
2. Log any new emails or calls in `last_contact_date` and `notes`.

**Weekly (30 minutes):**

1. Count applications, screens, technical rounds and offers this week.
2. Look for patterns:
   - Many applications, few screens: resume or targeting problem. See [resume.md](resume.md).
   - Screens but few technical rounds: your story or fit in the screen. Practise "tell me about yourself" and "why this role" ([common-questions.md](../behavioral/common-questions.md)).
   - Technical rounds but few offers: find which round type fails and mock it ([mock-interview-plan.md](mock-interview-plan.md)).
3. Plan next week's applications and prep.

## Interview debrief log

Add a short debrief for every round, either in `notes` or in a separate private document. Write it within an hour.

```
Company / round / date:
Interviewer role:
Questions asked (all of them, as exact as you can):
What went well:
What I fumbled:
Where in this repo the answer is:
Follow-up sent? (y/n)
```

After five or six debriefs you will have a list of questions that real interviewers ask in your market, which is the best study guide you can get.

## Follow-up messages

Keep them short and specific. Draft them yourself; do not copy templates word for word.

- **After applying, no reply after about 10 days:** one line on the role, one line on your strongest fit, one question ("Is the role still open?").
- **After an interview:** thank them for their time and mention one thing from the conversation. Optional, short, sent within a day.
- **After a rejection:** thank them, ask if they can share any feedback, and ask to be considered for future roles. Many will not share feedback; ask anyway.

## Privacy

Your tracker holds names, contact details and notes about real people. Keep it private. Do not commit a filled-in tracker to a public repo; keep the template here and your real copy elsewhere.
