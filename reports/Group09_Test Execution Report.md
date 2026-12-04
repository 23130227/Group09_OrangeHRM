# FINAL TEST EXECUTION REPORT & DEFECT ANALYSIS – GROUP 09

**Project:** Software Testing Final Project (Assignment 10)  
**Website Under Test:** OrangeHRM Open Source 5.9 (`https://opensource-demo.orangehrmlive.com`)  
**Automation Framework:** Playwright Test (`@playwright/test` ^1.64.1) + TypeScript  
**Report Date:** 2026-11-29  
**Prepared By:** Lưu Quốc Pháp (23130227 – Group Leader) & Group 09 Members  

---

## PART 1. TEST EXECUTION REPORT

### 1.1. Overall Execution Summary (Group 09)

| Member (MSSV - Name) | Module | Total TCs | Passed | Failed | Skipped / Blocked | Pass Rate | Execution Time | Status |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **23130227 – Lưu Quốc Pháp** | **PIM** | **113** | **113** | **0** | **0** | **100.0%** | **11.8 min** | Completed |
| 23130179 – Nguyễn Nhựt Long | Recruitment | 76 | 76 (1 flaky, passed on retry) | 0 | 0 | 100.0% | 5.4 min | Completed |
| 23130180 – Phan Duy Long | *[Module]* | *[To fill]* | *[To fill]* | *[To fill]* | *[To fill]* | *[To fill]* | *[To fill]* | Pending |
| 23130233 – Trần Lợi Phát | Claim | 70 | 70 (incl. 4 expected failures) | 0 | 0 | 100.0% | 13.4 min | Completed |
| 23130264 – Nguyễn Công Quyết | Leave | *[To fill]* | *[To fill]* | *[To fill]* | *[To fill]* | *[To fill]* | *[To fill]* | Pending |

---

### 1.2. Detailed Execution Breakdown – 23130227 Lưu Quốc Pháp (PIM Module)

- **Execution Command:** `npm run test:23130227` (`playwright test test-scripts/23130227_LuuQuocPhap_TestScripts --project=chromium`)
- **Environment:** Windows, Node.js v24+, Chromium (Desktop Chrome, headless), 2 parallel workers, `retries: 1`
- **Execution Date:** 2026-11-29
- **Total Wall-Clock Duration:** **11.8 minutes**

| No | Function | Test Script File | Total TCs | Passed | Failed | Pass Rate | File Duration |
| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| 1 | **List Employees** | `ListEmployees/23130227_LuuQuocPhap_list_employees.spec.ts` | 40 | 40 | 0 | 100.0% | 6.2 min |
| 2 | **Add Employee** | `AddEmployee/23130227_LuuQuocPhap_add_employee.spec.ts` | 37 | 37 | 0 | 100.0% | 5.6 min |
| 3 | **Amend Employee Personal Details** | `AmendEmployeePersonalDetails/23130227_LuuQuocPhap_amend_employee_personal_details.spec.ts` | 36 | 36 | 0 | 100.0% | 6.6 min |
| | **Subtotal (23130227)** | | **113** | **113** | **0** | **100.0%** | **11.8 min** |

#### Failed Test Cases Analysis (23130227)
- **0 test cases failed** in the automated regression suite (`113/113 Passed`).
- All 10 real defects (`23130227-DEF-01` to `23130227-DEF-10`) were discovered and verified through targeted exploratory, boundary, input validation, state management, and business logic probes against the live OrangeHRM API and UI, documented with screenshots in `23130227_LuuQuocPhap_Defects/`.

#### Execution Artifacts & Evidence (23130227)
- **Per-Test-Case Screenshots (113 PNGs):** `23130227_LuuQuocPhap_Screenshots/` (`ListEmployees/Employee-List-1.png`–`40.png`, `AddEmployee/Employee-Add-1.png`–`37.png`, `AmendEmployeePersonalDetails/Employee-Amend-1.png`–`36.png`)
- **Interactive HTML Report (with embedded screenshots):** `23130227_LuuQuocPhap_TestReport/html-report/index.html`
- **Machine-Readable JSON Report:** `23130227_LuuQuocPhap_TestReport/test-results.json`
- **Console Execution Log:** `23130227_LuuQuocPhap_TestReport/execution-log.txt`
- **Defect Evidence Screenshots:** `23130227_LuuQuocPhap_Defects/D01.png` – `D10b.png`

---

### 1.3. Detailed Execution Breakdown – Other Members (Template)

> *Other group members: fill in your execution summary table and link your report folder once your Pull Request is merged into `main`.*

| Member | Functions | Total TCs | Passed | Failed | Pass Rate | Duration | Evidence Folder |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| 23130179 – Nguyễn Nhựt Long | Vacancy, Candidate, Workflow | 76 | 76 | 0 | 100.0% | 5.4 min | `screenshots/23130179_NguyenNhutLong/` · `reports/html-report/index.html` · `reports/test-results.json` |
| 23130180 – Phan Duy Long | *[3 Functions]* | *[To fill]* | *[To fill]* | *[To fill]* | *[To fill]* | *[To fill]* | `23130180_PhanDuyLong_Evidence/` |
| 23130233 – Trần Lợi Phát | Events, Expense Types, Submit Claim | 70 | 70 | 0 | 100.0% | 13.4 min | `23130233_TranLoiPhat_Screenshots/` · `23130233_TranLoiPhat_TestReport/` |
| 23130264 – Nguyễn Công Quyết | *[Leave 3 Functions]* | *[To fill]* | *[To fill]* | *[To fill]* | *[To fill]* | *[To fill]* | `23130264_NguyenCongQuyet_Evidence/` |

#### Execution Artifacts & Evidence (23130179)

- **Execution Date:** 2026-12-05
- **Execution Command:** `npx playwright test test-scripts/23130179_NguyenNhutLong_TestScripts/{candidate_management,candidate_workflow,vacancy_management}.spec.ts --project=chromium --workers=3`
- **Result:** 75 passed + 1 flaky (`recruitment-vacancy-5`, passed on retry), 0 failed, 0 skipped (5.4 min)
- **Per-Test Evidence (76 test cases):** `screenshots/23130179_NguyenNhutLong/` — each test folder contains `screenshot.png`, `console.log`, `network.json`, and `result.json`; retry attempts are preserved in `*-retry-1/` folders (81 folders total).
- **Interactive HTML Report (with attachments):** `reports/html-report/index.html`
- **Machine-Readable JSON Report:** `reports/test-results.json`
- **Defect Evidence:** `defects/evidence/23130179-DEF-01..12/`

#### Execution Artifacts & Evidence (23130233)

- **Execution Date:** 2026-12-04
- **Execution Command:** `npm run test:23130233` (`playwright test test-scripts/23130233_TranLoiPhat_TestScripts --project=chromium`)
- **Environment:** Windows 11, Chromium (Desktop Chrome, headless), 2 parallel workers, `retries: 1`
- **Result:** 70 passed (including 4 expected failures), 0 failed, 0 flaky, 0 skipped (13.4 min)

| No | Function | Test Script File | Total TCs | Passed | Failed | Expected Failures (known defects) | Pass Rate |
| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| 1 | **Events** | `Events/23130233_TranLoiPhat_events.spec.ts` | 23 | 23 | 0 | 1 | 100.0% |
| 2 | **Expense Types** | `ExpenseTypes/23130233_TranLoiPhat_expense_types.spec.ts` | 21 | 21 | 0 | 1 | 100.0% |
| 3 | **Submit Claim** | `SubmitClaim/23130233_TranLoiPhat_submit_claim.spec.ts` | 26 | 26 | 0 | 2 | 100.0% |
| | **Subtotal (23130233)** | | **70** | **70** | **0** | **4** | **100.0%** |

**Failed Test Cases Analysis (23130233)**
- **0 test cases failed** in the final run (`70/70 Passed`).
- **Expected failures (`test.fail`, counted as passed):** 4 test cases cover known website defects and failed as expected:
  - `[Claim-Events-9]` and `[Claim-ExpenseTypes-9]` → **DEF-01**: a duplicate name with leading/trailing spaces gets no "Already exists" message.
  - `[Claim-SubmitClaim-14]` → **DEF-02**: no validation message for Amount = 0.
  - `[Claim-SubmitClaim-25]` → **DEF-03**: a claim with no expense (total 0.00) can be submitted.
- **Earlier run, same day:**
  - `[Claim-Events-15]` failed because the script read the result table before the search reload finished. This was fixed in `ConfigListPage.search()` (`claim.helper.ts`), which now waits for the list API response.
  - `[Claim-SubmitClaim-22]` failed once with the demo server error "Unexpected Error Occurred" (a website-side error). It passed in the final run.

**Evidence**
- **Per-Test-Case Screenshots (70 PNGs):** `23130233_TranLoiPhat_Screenshots/` (`Events/` 23, `ExpenseTypes/` 21, `SubmitClaim/` 26)
- **Interactive HTML Report (with embedded screenshots):** `23130233_TranLoiPhat_TestReport/html-report/index.html`
- **Machine-Readable JSON Report:** `23130233_TranLoiPhat_TestReport/test-results.json`
- **Console Execution Log:** `23130233_TranLoiPhat_TestReport/execution-log.txt` (detailed per-test log: `execution-log-detailed.txt`)

---

## PART 2. DEFECT ANALYSIS REPORT

### 2.1. Group Defect Summary by Member & Severity

*(Synced with `Group09_Defects.xlsx` → `Defect Summary & Analysis`)*

| Member (MSSV - Name) | Module | Total Defects | High | Medium | Low | Notes |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **23130227 – Lưu Quốc Pháp** | **PIM** | **10** | **4** | **4** | **2** | All verified with screenshots (`D01.png`–`D10b.png`) |
| 23130179 – Nguyễn Nhựt Long | Recruitment | 12 | *See sheet* | *See sheet* | *See sheet* | Evidence in `23130179-DEF-01..12` |
| 23130180 – Phan Duy Long | *[Module]* | *Pending* | — | — | — | Sheet template ready |
| 23130233 – Trần Lợi Phát | Claim | 10 | 2 | 7 | 1 | All verified with screenshots (`23130233_TranLoiPhat_Defects/`, 13 PNGs) |
| 23130264 – Nguyễn Công Quyết | Leave | 41 | *See sheet* | *See sheet* | *See sheet* | Pending evidence upload |

### 2.2. Defect Classification by Function & Category (23130227 – Lưu Quốc Pháp)

| Function | Count | Defect IDs |
| :--- | :---: | :--- |
| PIM / List Employees | 3 | `DEF-02`, `DEF-09`, `DEF-10` |
| PIM / Add Employee | 4 | `DEF-01`, `DEF-05`, `DEF-06`, `DEF-08` |
| PIM / Amend Employee Personal Details | 3 | `DEF-03`, `DEF-04`, `DEF-07` |

| Defect Category (Assignment 10) | Count | Defect IDs |
| :--- | :---: | :--- |
| Input Validation Defects | 3 | `DEF-01`, `DEF-05`, `DEF-10` |
| State Management Defects | 3 | `DEF-02`, `DEF-07`, `DEF-09` |
| Business Logic Defects | 2 | `DEF-03`, `DEF-04` |
| Authentication & Authorization Defects | 1 | `DEF-06` |
| Integration Defects | 1 | `DEF-08` |

### 2.3. Deep-Dive Analysis of 5 Representative Defects (23130227)

1. **`23130227-DEF-01` (High – Input Validation / Error Handling – Add Employee)**
   - **Behavior:** Entering an Employee ID with leading/trailing spaces matching an existing ID (e.g., `' DFX90001 '`) causes an infinite loading spinner with no error message.
   - **Root Cause:** Client-side duplicate check sends untrimmed input and misses the duplicate; backend trims/detects duplicate and returns HTTP `422`, which the Vue submit handler fails to catch, leaving the spinner active forever.
   - **Impact:** HR user is completely blocked and loses entered form data.
   - **Suggested Fix:** Trim `employeeId` on both frontend and backend before validation; handle HTTP `422` in the submit error handler to stop the spinner and display the server error message.

2. **`23130227-DEF-03` (High – Business Logic – Amend Personal Details)**
   - **Behavior:** Saving a future Date of Birth (e.g., `2030-12-31`) returns HTTP `200` and persists the impossible birth date.
   - **Root Cause:** `PUT /api/v2/pim/employees/{empNumber}/personal-details` only checks date format (`YYYY-MM-DD`), omitting upper-bound temporal validation (`dob <= today`).
   - **Impact:** Corrupts HR demographics, age/retirement reporting, and benefits eligibility calculations.
   - **Suggested Fix:** Enforce `Date of Birth <= current date` on both client date-picker and backend API validator.

3. **`23130227-DEF-06` (High – Authentication & Authorization – Add Employee / Create Login Details)**
   - **Behavior:** Username `' dfxspace1 '` with leading/trailing spaces is saved verbatim; the user cannot log in with `'dfxspace1'` unless typing the exact hidden spaces.
   - **Root Cause:** `POST /api/v2/admin/users` persists raw `userName` without trimming or rejecting boundary whitespace.
   - **Impact:** Newly onboarded employees face immediate login lockout and unnecessary IT support escalations.
   - **Suggested Fix:** Trim or reject leading/trailing whitespace in username validation during user creation and normalize consistently during login.

4. **`23130227-DEF-08` (High – Integration / Data Integrity – Add Employee & List Employees)**
   - **Behavior:** Employee ID containing a zero-width space (`DFXZW02\u200B`) is accepted and saved; searching for visible `DFXZW02` in Employee List returns no results.
   - **Root Cause:** Backend accepts invisible Unicode format characters (`Cf` category) in `employeeId` without sanitization, breaking exact-match lookup.
   - **Impact:** Produces unsearchable "ghost" employee records and breaks HR/payroll ID integration.
   - **Suggested Fix:** Restrict `employeeId` to printable characters (e.g., `^[A-Za-z0-9_-]+$`) or strip invisible Unicode control/format characters server-side.

5. **`23130227-DEF-02` (Medium – State Management – List Employees)**
   - **Behavior:** Searching with a non-existent Employee ID empties the table rows but retains the previous record count (e.g., `(100) Records Found`) and pagination buttons without showing `No Records Found`.
   - **Root Cause:** Frontend table state updates the row array on empty response without resetting `totalCount` and pagination metadata.
   - **Impact:** Misleads HR users into thinking matching records exist on other pages.
   - **Suggested Fix:** Reset `totalCount = 0`, clear pagination controls, and render the `No Records Found` banner whenever API returns an empty array.

### 2.4. Residual Risks & Recommendations

- **Public Demo Environment Volatility:** `opensource-demo.orangehrmlive.com` is shared globally and resets periodically; automated tests must continue using unique generated IDs and self-contained cleanup.
- **Systemic Input Sanitization Gap:** Lack of server-side Unicode sanitization (`U+200B`) and SQL LIKE wildcard escaping (`%`, `_`) likely affects other modules beyond PIM. Recommend centralized API input normalization middleware.
- **Unvalidated Temporal Business Rules:** Missing cross-field date checks (`DOB` vs `License Expiry Date`, future `DOB`) pose ongoing HR data-integrity risks until backend domain validators are added.
