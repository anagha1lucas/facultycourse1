# Faculty Academic Portal — Anagha John, VJCET

An individual faculty academic resource portal for **Anagha John, Assistant Professor, Viswajyothi College of Engineering and Technology (VJCET)**. Students can browse learning materials by academic year, branch, semester, subject and module. It is *not* the official college website.

You manage everything by editing small text (JSON) files. You never need to change the HTML, CSS or app code.

---

## 1. Project overview

- 5 pages: Home, Subjects, Subject details, Academic Archive, Faculty Profile
- Light and dark mode, mobile friendly
- Subjects, filters, archive and materials are all generated from JSON files
- Optional profile sections (experience, biography, etc.) stay hidden until you fill them in
- Currently **no subjects are added**. The site shows a helpful "No subjects added yet" message until you add your first one.

## 2. Technology stack

HTML5, CSS3, vanilla JavaScript and local JSON files. No frameworks, no build step, no backend, no external services.

## 3. Project structure

```
faculty-curriculum-management/
├── index.html  subjects.html  subject.html  archive.html  profile.html
├── css/style.css
├── js/
│   ├── config.js        <- YOUR DETAILS (edit this)
│   └── app.js           <- site logic (do not edit)
├── assets/
│   ├── faculty-photo.jpg   <- put your photo here
│   └── college-logo.png    <- put the college logo here
└── materials/
    ├── academic-index.json <- list of all subjects (edit this)
    └── 2026-2027/cse/s5/my-subject/        (example path)
        ├── subject.json
        ├── materials.json
        ├── syllabus/  modules/  assignments/  lab-materials/
        ├── sample-programs/  question-papers/  references/
        └── additional-resources/
```

Folder names: use lowercase and hyphens instead of spaces (for example `data-structures`).

## 4. Customise your details

Open `js/config.js` in VS Code. Fill in only what you want to show. Anything left as `""` or `[]` is hidden automatically.

```js
teachingExperience: "10 years",
biography: "A short paragraph about you.",
expertise: ["Topic one", "Topic two"],
researchInterests: ["Interest one"],
contact: { email: "name@example.com", phone: "", office: "" },
links: { linkedin: "https://www.linkedin.com/in/your-profile", googleScholar: "" }
```

Only add information that is true and that you are happy to make public. When you add contact details, a "Contact" link appears in the menu automatically.

## 5. Replace the profile photograph

Save your photo as `assets/faculty-photo.jpg` (a square image, around 600×600 pixels, works best). Until then, a placeholder with your initials is shown.

## 6. Replace the college logo

Save the logo as `assets/college-logo.png`. Use an official logo file that you are permitted to use. Until then, a small placeholder is shown.

## 7. Run the website (VS Code Live Server)

1. Install VS Code and the **Live Server** extension.
2. Open the `faculty-curriculum-management` folder in VS Code.
3. Right-click `index.html` and choose **Open with Live Server**.

> Do not double-click the HTML files. Browsers block JSON loading from `file://`, so the site would look empty.

## 8–10. Add an academic year, branch or semester

You do not add these separately. They appear automatically as soon as a subject uses them. For a new year, branch or semester, just add a subject (section 11) with that value, for example `"academicYear": "2027-2028"`, `"branch": "ECE"`, `"semester": "S3"`.

Years earlier than the current academic year (set in `js/config.js` as `currentAcademicYear`) go to the **Academic Archive** automatically. To roll over to a new year, change `currentAcademicYear` to `"2027-2028"`.

## 11. Add a subject

1. Create a folder: `materials/<year>/<branch>/<semester>/<subject-folder>/`
   Example: `materials/2026-2027/cse/s5/my-subject/`
2. Inside it create `subject.json` (section 12) and `materials.json` (section 14).
3. Create the folders you need: `syllabus`, `modules`, `assignments`, `lab-materials`, `sample-programs`, `question-papers`, `references`, `additional-resources`.
4. Add the subject to `materials/academic-index.json` (section 15).

## 12. Create subject.json

```json
{
  "subjectName": "Your Subject Name",
  "subjectCode": "YOUR-CODE",
  "academicYear": "2026-2027",
  "branch": "CSE",
  "semester": "S5",
  "scheme": "Your curriculum scheme",
  "description": "One or two sentences about the subject.",
  "syllabus": ["Optional syllabus text, one paragraph per item."],
  "modules": [
    { "id": "m1", "name": "Module 1: Title" },
    { "id": "m2", "name": "Module 2: Title" }
  ]
}
```

Use only real subject details from your official syllabus. The `syllabus` line is optional.

## 13. Add modules

Add another `{ "id": "m3", "name": "Module 3: Title" }` entry to the `modules` list in `subject.json`. Any number of modules is fine. Each `id` must be unique within the subject and is used in `materials.json`.

## 14. Add learning materials

1. Copy the file into the subject folder, for example `modules/m1-introduction.pdf`.
2. Add an entry to that subject's `materials.json`:

```json
{
  "materials": [
    {
      "title": "Module 1 Lecture Notes",
      "category": "lecture-notes",
      "module": "m1",
      "type": "pdf",
      "file": "modules/m1-introduction.pdf",
      "description": "Notes for Module 1",
      "date": "2026-12-01"
    }
  ]
}
```

- `file` is the path **inside the subject folder** (no leading `/`, no `..`).
- `module` is a module `id`. Leave it as `""` for materials that belong to the whole subject (assignments, question papers, etc.).
- `category` examples: `syllabus`, `lecture-notes`, `presentations`, `assignments`, `lab-manuals`, `lab-materials`, `sample-programs`, `question-papers`, `references`, `additional-resources`.
- `date` is optional (YYYY-MM-DD). It is used to order "Latest Academic Resources" on the home page.
- Spaces in file names work, but hyphens are safer.

Supported types: PDF, DOC/DOCX, PPT/PPTX, TXT, Markdown, JPG/JPEG/PNG/WebP, Python, C, C++, Java, JavaScript, SQL, CSV, XLS/XLSX, ZIP. PDFs, images, text, Markdown and source code can be previewed. Other types offer download. Source code is only shown as text and never executed.

## 15. Update academic-index.json

```json
{
  "subjects": [
    {
      "id": "2026-2027-cse-s5-my-subject",
      "academicYear": "2026-2027",
      "branch": "CSE",
      "semester": "S5",
      "subjectName": "Your Subject Name",
      "subjectCode": "YOUR-CODE",
      "path": "materials/2026-2027/cse/s5/my-subject/"
    }
  ]
}
```

- `id` must be unique and use only letters, numbers, `-`, `_` and `.`.
- `path` must start with `materials/` and end with `/`.
- Separate entries with commas. The last entry has no comma.

## 16. Update materials.json

Add, change or delete entries in the `materials` list, save, and refresh the browser.

## 17. Remove or rename materials

- **Remove:** delete the entry from `materials.json` (and the file itself if you wish).
- **Rename:** rename the file, then update its `file` value in `materials.json`.

## 18. Troubleshooting

| Problem | Fix |
|---|---|
| Page is blank or says it could not load the index | Open through Live Server, not by double-clicking. |
| Subject missing from the list | Check `academic-index.json` for a missing comma, wrong `path`, or an invalid `id`. Validate JSON at any online JSON validator. |
| "Subject data missing" | `subject.json` is missing or has a JSON error in that folder. |
| Material not shown, or "entries were skipped" | The entry needs a `title` and a safe `file` path (no `..`, no leading `/`, no `http://`). |
| Preview says "Could not load the file" | The `file` path does not match the real file name (check capitals and spaces). |
| Photo or logo not showing | Check the exact file name and extension in `assets/`. |
| Changes not visible | Refresh with Ctrl+F5. |

## Privacy and safety notes

Only publish material you are authorised to share. Do not upload student personal information, confidential institutional documents, unreleased examination papers or answer keys. The site loads only files listed in your JSON, rejects paths that try to leave the `materials` folder, and displays all content as escaped text.
