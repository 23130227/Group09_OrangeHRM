# Group 09 – Software Testing Final Project (OrangeHRM)

## 1. Project Overview

This repository contains the unified **Automation Testing Project** for **Group 09** (Assignment 10 – Software Testing).  
The project performs end-to-end manual and automated testing on the live **OrangeHRM Open Source 5.9** web application, covering Function Analysis, Test Design / Scenarios, Detailed Test Cases, Automation Test Scripts, Defect Identification & Reporting, and Test Execution Reporting.

## 2. Website Under Test

- **Application:** OrangeHRM Open Source (Public Demo)
- **URL:** https://opensource-demo.orangehrmlive.com
- **Default Demo Credentials:** `Admin` / `admin123`

## 3. Team Members & Work Distribution

| MSSV | Full Name | Role | Assigned Module | Assigned Functions (3 per member) | Scripts Folder |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **23130227** | **Lưu Quốc Pháp** | Group Leader | **PIM** | 1. List Employees<br>2. Add Employee<br>3. Amend Employee Personal Details | `test-scripts/23130227_LuuQuocPhap_TestScripts/` |
| **23130179** | **Nguyễn Nhựt Long** | Member | **Recruitment** | 1. Vacancy Management<br>2. Candidate Management<br>3. Candidate Workflow | `test-scripts/23130179_NguyenNhutLong_TestScripts/` |
| **23130180** | **Phan Duy Long** | Member | *TBD* | *TBD (3 Functions)* | `test-scripts/23130180_PhanDuyLong_TestScripts/` |
| **23130233** | **Trần Lợi Phát** | Member | **Claim** | 1. Events<br>2. Expense Types<br>3. Submit Claim | `test-scripts/23130233_TranLoiPhat_TestScripts/` |
| **23130264** | **Nguyễn Công Quyết** | Member | **Leave** | *TBD (3 Functions)* | `test-scripts/23130264_NguyenCongQuyet_TestScripts/` |

## 4. Technologies & Tools Used

- **Automation Framework:** [Playwright Test](https://playwright.dev/) (`@playwright/test` ^1.64.1)
- **Language:** TypeScript / Node.js (>= v18, tested on v24.x)
- **Browsers:** Chromium (Desktop Chrome), Firefox (Desktop Firefox), WebKit (Desktop Safari)
- **Reporters:** Playwright HTML Reporter, JSON Reporter, List Reporter
- **Collaboration & Documentation:** GitHub (Feature Branch + Pull Request workflow), Google Sheets, Google Drive, Google Slides

## 5. Repository Structure

```text
Group09_OrangeHRM/
├── group09.txt                          # Links to GitHub, Google Sheets, Slides, Drive & Team Roster
├── README.md                            # Project documentation & execution guide
├── .gitignore
├── package.json                         # Dependencies & npm test execution scripts
├── playwright.config.ts                 # Unified Playwright configuration
│
├── test-scripts/
│   ├── 23130227_LuuQuocPhap_TestScripts/
│   │   ├── ListEmployees/
│   │   │   └── 23130227_LuuQuocPhap_list_employees.spec.ts
│   │   ├── AddEmployee/
│   │   │   └── 23130227_LuuQuocPhap_add_employee.spec.ts
│   │   └── AmendEmployeePersonalDetails/
│   │       └── 23130227_LuuQuocPhap_amend_employee_personal_details.spec.ts
│   ├── 23130179_NguyenNhutLong_TestScripts/
│   ├── 23130180_PhanDuyLong_TestScripts/
│   ├── 23130233_TranLoiPhat_TestScripts/
│   │   ├── claim.helper.ts               # shared login + Page Objects for Claim
│   │   ├── Events/
│   │   │   └── 23130233_TranLoiPhat_events.spec.ts
│   │   ├── ExpenseTypes/
│   │   │   └── 23130233_TranLoiPhat_expense_types.spec.ts
│   │   └── SubmitClaim/
│   │       └── 23130233_TranLoiPhat_submit_claim.spec.ts
│   └── 23130264_NguyenCongQuyet_TestScripts/
│
├── test-data/
│   └── 23130227_LuuQuocPhap_test_data.json
│
├── reports/                             # Generated HTML & JSON test execution reports
└── screenshots/                         # Failure screenshots, videos & traces
```

## 6. Installation & Configuration

### Prerequisites
- [Node.js](https://nodejs.org/) v18+ and npm
- Stable internet connection to reach `https://opensource-demo.orangehrmlive.com`

### Setup Steps
```bash
# 1. Clone the repository
git clone https://github.com/23130227/Group09_OrangeHRM.git
cd Group09_OrangeHRM

# 2. Install Node.js dependencies
npm install

# 3. Install Playwright browsers
npx playwright install
```

### Optional Environment Variables
You can override the target URL or credentials without editing any test script:
```bash
# PowerShell
$env:ORANGEHRM_BASE_URL="https://opensource-demo.orangehrmlive.com"
$env:ORANGEHRM_USERNAME="Admin"
$env:ORANGEHRM_PASSWORD="admin123"
```

## 7. Running Test Scripts

### Run Individual Member's Test Scripts
```bash
# Lưu Quốc Pháp (23130227) - All 3 PIM functions (Chromium)
npm run test:23130227

# Lưu Quốc Pháp (23130227) - Individual functions
npm run test:23130227:list
npm run test:23130227:add
npm run test:23130227:amend

# Trần Lợi Phát (23130233) - All 3 Claim functions (70 TCs, Chromium)
npm run test:23130233

# Trần Lợi Phát (23130233) - Individual functions
npm run test:23130233:events
npm run test:23130233:types
npm run test:23130233:submit

# Other members (once their scripts are merged into test-scripts/<MaSV>_<HoTen>_TestScripts/)
npm run test:23130179
npm run test:23130180
npm run test:23130264
```

### Run Full Test Suite (All Members)
```bash
# Run full suite on Chromium (recommended for fast verification)
npm run test:all

# Run full suite across all configured browsers (Chromium, Firefox, WebKit)
npm run test:all:cross-browser

# Run in headed mode (watch browser live)
npm run test:headed
```

## 8. Viewing Test Reports & Screenshots

After running tests, Playwright automatically generates:
- **HTML Report:** `reports/html-report/index.html`
- **JSON Summary Report:** `reports/test-results.json`
- **Screenshots / Videos / Traces (on failure):** `screenshots/test-results/`

To open the interactive HTML report in your browser:
```bash
npm run report
```

## 9. GitHub Workflow Guidelines (Group 09)

1. Each member works on their own branch (`<MSSV>_<HoTen>`).
2. Place automation scripts inside `test-scripts/<MSSV>_<HoTen>_TestScripts/<FunctionName>/`.
3. Commit and push changes to your own branch, then open a **Pull Request** into `main`.
4. Group Leader reviews integration and merges into `main`.
