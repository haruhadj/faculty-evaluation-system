# Faculty Evaluation System — Reference Compilation

> Context: Reference materials for a Faculty Evaluation System capstone/thesis project (Philippines academic context). Compiled for use as background context in further research, system design, or documentation writing.

---

## 1. GitHub Repositories (Open Source Code)

| Repo | URL | Stack | Origin / Context | Notable Features |
|---|---|---|---|---|
| JDterrenal/faculty-evaluation-system | https://github.com/JDterrenal/faculty-evaluation-system | PHP, MySQL | Built for Systems Plus Computer College, Caloocan (Philippines) | Admin/faculty/student modules, evaluation reports, sentiment terms handling |
| SaiyamTuteja/Faculty_Evaluation_System ("ProfPraisal") | https://github.com/SaiyamTuteja/Faculty_Evaluation_System | PHP, MySQL | Generic school system, MIT licensed | 3 user roles (Admin, Faculty, Student); admin manages subjects/faculty/student master data |
| BrainMaestro/FCE | https://github.com/BrainMaestro/FCE | Web app (with codecov CI) | AUN (Al Akhawayn University) | Anonymous student evaluations; role-based report viewing (faculty, dean, provost, president); basic stats (best/worst course, best/worst department) |
| surajkota/Faculty-Evaluation-System | https://github.com/surajkota/Faculty-Evaluation-System | PHP, MySQL, AJAX | Generic school/college system | Clear institutional hierarchy: Batch → Branch → Semester → Division → Faculty → Subject; useful DB schema reference |
| debashish-choudhury/staff-appraisal-system | https://github.com/debashish-choudhury/staff-appraisal-system | Web app | College appraisal portal | Self-assessment by faculty + HoD approval workflow; manager-level analytics dashboard — useful if scope includes self-evaluation, not just student ratings |
| surabhisl/Faculty-Evaluation-System | https://github.com/surabhisl/Faculty-Evaluation-System | HTML5, CSS, JS, AJAX, jQuery, PHP | ERP module for Global Institute of Technology, Jaipur | Integrated with a larger ERP; periodic feedback collection |
| pradipkumarraushan/Faculty-Evaluation-Management-System | https://github.com/pradipkumarraushan/Faculty-Evaluation-Management-System | PHP | Generic | Includes auth flow extras: forgot password, email verification, registration confirmation |

---

## 2. Philippine Thesis / Capstone Documents (Related Literature Source Material)

| Title | URL | Institution | Type | Key Points |
|---|---|---|---|---|
| Web-Based Thesis/Capstone Defense Evaluation System of the CCS Biñan | https://www.studocu.com/ph/document/university-of-rizal-system/evolution-of-computer-and-video-games/web-based-thesis-capstone-project-defense-evaluation-system-of-the-ccs-binan/42291077 | College of Computer Studies, Biñan | Undergraduate thesis | Note: evaluates thesis/capstone *defenses* (panelist grading), not faculty teaching — adjacent but distinct use case. Developed using Rapid Application Development (RAD) methodology |
| Faculty Performance Evaluation System of SUCs in Eastern Visayas | https://www.researchgate.net/publication/343814014_FACULTY_PERFORMANCE_EVALUATION_SYSTEM_OF_STATE_UNIVERSITIES_AND_COLLEGES_IN_THE_PHILIPPINE_EASTERN_VISAYAS_REGION | State Universities & Colleges, Eastern Visayas | Academic research paper | Identifies common PH evaluation criteria: teaching commitment, mastery of subject matter, teaching for independent learning, classroom management. Evaluated against utility, feasibility, propriety, accuracy standards |
| Catanduanes State University Faculty Evaluation Form | https://www.scribd.com/document/578380790/EVALUATION-OF-FACULTY-1-1 | Catanduanes State University | Actual evaluation instrument (form) | 4 criteria × 5 items each, rated 1–5; overall score = grand mean across criteria. Usable as a questionnaire template |
| All Groups of Thesis Capstone (CCS thesis list incl. FES) | https://pdfcoffee.com/all-groups-of-thesis-capstone-pdf-free.html | Lyceum of the Philippines University | Capstone group/title listing | Lists a related PH capstone title: "FES: A Development of Faculty Evaluation System with Self-Evaluation and Peer-to-Peer Evaluation" — worth searching separately for the full paper |

---

## 3. PH-Popular Source Code Marketplaces (Working Code + Writeups)

| Project | URL | Stack | Origin | Notable Features |
|---|---|---|---|---|
| Faculty Evaluation System (PHP/CodeIgniter) | https://www.sourcecodester.com/php/14710/faulty-evaluation-system-using-phpcodeigniter-source-code.html | PHP/CodeIgniter, MySQL, MDBootstrap | Capstone project, Carlos Hilado Memorial State College (CHMSC), Philippines | 3 roles: Admin, Chairperson, Student; printable mean-score summary reports |
| Faculty Evaluation System (PHP/MySQLi) | https://www.sourcecodester.com/php/14635/faculty-evaluation-system-using-phpmysqli-source-code.html | PHP/MySQLi, Bootstrap, jQuery/AJAX | Generic school system | Dynamic questionnaire builder — admin creates/arranges questions per criteria; academic-year-based result scoping |
| Teacher Evaluation System (Django) | https://itsourcecode.com/free-projects/python-projects/teacher-evaluation-system-project-in-django-with-source-code/ | Python/Django, SQLite | Generic | Alternate tech stack reference if client wants Python instead of PHP |
| sourcecodester.com | https://www.sourcecodester.com | Mixed (mostly PHP) | Aggregator, heavily used by PH IT/CS students | Search "evaluation system" for many adjacent variants (clearance, appraisal, peer evaluation) |
| itsourcecode.com | https://itsourcecode.com | Mixed (PHP, Django, C#, Java) | Aggregator, heavily used by PH IT/CS students | Same as above, broader language coverage |

---

## 4. Usage Notes

- **Related Literature (Chapter 2) structure**: Philippine thesis panels typically expect both *foreign* and *local* literature/studies. Pair a global GitHub repo (e.g., BrainMaestro/FCE) with a PH-specific source (Eastern Visayas SUC paper, CHMSC capstone) to cover both.
- **Common system roles across all references**: Admin, Faculty, Student — some add Chairperson/Dean/HoD as a reviewing layer.
- **Common evaluation criteria in PH context**: teaching commitment, mastery of subject matter, teaching for independent learning, classroom/learning management — consistently appears across PH academic sources.
- **Common tech stack in PH capstones**: PHP + MySQL/MySQLi + Bootstrap + jQuery/AJAX is by far the dominant combination in these references; CodeIgniter appears as the most common PHP framework choice.
- **Adjacent-but-distinct system type to watch for**: "Thesis/Capstone Defense Evaluation System" evaluates student defenses, not faculty teaching performance — don't conflate the two when citing.