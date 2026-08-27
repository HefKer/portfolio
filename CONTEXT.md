# hefker.dev

Nelson Aviles' personal site: a landing page, project highlights, and a resume
published in two forms. This glossary fixes the words used across the codebase
so that "project", "award", and "resume" mean one thing each.

## Language

### Resume surfaces

**Resume page**:
The web rendering of the resume at `/resume`, with room to breathe and
progressive disclosure.
_Avoid_: resume site, HTML resume, online resume

**Resume document**:
The one-page PDF generated from the same source, meant to be attached to an
application.
_Avoid_: resume PDF, printable resume, export

**Full-contact variant**:
A second resume document, generated on demand and never published, differing
from the public one only in the contact line: it carries the phone number and
street address the public document deliberately omits. Not a third surface —
same route, same template, same one-page budget.
_Avoid_: private resume, personal PDF, real resume

**Private contact facts**:
The contact details the full-contact variant adds. They live in a file outside
this repository, so no git operation can commit them.
_Avoid_: secrets, private data, PII

**Print route**:
The unlinked, unindexed page whose sole purpose is to be captured as the resume
document.
_Avoid_: print view, PDF page, pdf template

### Resume content

**Entry**:
One item in a resume section — a job, a degree, an award, a project. The unit a
reader scans.
_Avoid_: item, record, row

**Position**:
An entry describing a titled role held over a span of time, with highlights.
Paid positions are `work`; unpaid ones are `leadership`. Both share one shape.
_Avoid_: job, role, experience, gig

**Highlight**:
A single bullet under a position, describing something done while holding it.
_Avoid_: bullet, achievement, accomplishment, responsibility

**Credential**:
An entry in `education` — what an institution certifies, over a span: the
institution, the credential itself (`studyType`), the field (`area`), and
optionally a score. Not a position: it has no highlights, because what was done
while enrolled belongs under a position or a project.
_Avoid_: degree, education entry, school, qualification

**Award**:
A point-in-time recognition received — a scholarship, a hackathon win. Has a
date, never a span.
_Avoid_: honor, achievement, accolade

**Project**:
An artifact built. Distinct from the position under which it may have been
built.
_Avoid_: work, build, portfolio piece

**Skill category**:
A named group of keywords in `skills` — `Programming`, `Tools`. The category is
what lets the document group skills into dense lines instead of one per row.
Deliberately carries no proficiency level: not rendered, not modelled.
_Avoid_: skill group, tech stack, competency, proficiency

**Spoken language**:
An entry in `languages` — a language and how fluently it is spoken. The one
section the resume page carries and the resume document omits.
_Avoid_: language (unqualified — that is a programming language in `skills`)

**Basics**:
Identity and contact facts — name, tagline, location, email, social profiles.
The one part of the resume shared with the landing page.
_Avoid_: profile, personal info, bio, header
