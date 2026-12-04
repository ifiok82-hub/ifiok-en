import fs from 'node:fs';
import path from 'node:path';
import { SEED_MARKET_LISTINGS } from '../../src/lib/seed.ts';
import { buildValidDocx, buildValidPdf, buildValidXlsx, buildValidZip } from './documentBuilder.ts';

export const PUBLIC_DOWNLOADS_DIR = path.resolve(process.cwd(), 'public', 'downloads');

export interface GeneratedProductAsset {
  productId: number;
  fileName: string;
  contentType: string;
  buffer: Buffer;
}

const MIME_BY_EXT: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.zip': 'application/zip',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

export function getContentTypeForFilename(fileName: string): string {
  const ext = path.extname(fileName).toLowerCase();
  return MIME_BY_EXT[ext] || 'application/octet-stream';
}

function makeMarketingKitPdf(): Buffer {
  return buildValidPdf({
    title: 'IFIOK Digital Marketing Kit — Growth & SEO Field Manual',
    subtitle: 'IFIOK DIGITAL Official Publishing · Version 1.0.0 · Multi-Page Edition',
    author: 'IFIOK DIGITAL Official Publishing (ifiok82@gmail.com)',
    date: '2026-11-18',
    rights: 'Original IFIOK-EN Digital Product License — Single-Buyer Personal & Commercial Use',
    sections: [
      {
        heading: '1. Search Intent & On-Page SEO Architecture',
        lines: [
          'Effective organic discovery starts with intent alignment rather than keyword stuffing. Every landing page must answer one primary reader question within the first screen viewport.',
          '- Map each page URL to one clear topic cluster: informational guide, comparison evaluation, or direct product acquisition.',
          '- Title tag rule: Keep primary keyword near the beginning within 52 to 60 characters and include a truthful benefit phrase.',
          '- Meta description rule: Summarize who the page serves and what verifiable outcome or file format they receive in 140 to 155 characters.',
          '- Heading hierarchy: Use exactly one H1 matching visitor search intent, followed by scannable H2 problem blocks and H3 implementation steps.',
          '- Semantic internal links: Connect educational blog articles directly to relevant courses, templates, and support resources using descriptive anchor labels.',
          '- Page speed discipline: Compress photographs below 180 KB, eliminate unused render-blocking scripts, and set explicit width/height attributes to avoid layout shift.',
          '- Canonical hygiene: Ensure every public route emits a single clean rel="canonical" link pointing to your verified production HTTPS domain.',
          '- Structured data: Publish accurate Schema.org Product, Course, and Organization JSON-LD matching visible on-page pricing and descriptions.',
        ],
      },
      {
        heading: '2. Ethical Landing Page Conversion Blueprint',
        lines: [
          'High-converting landing pages reduce buyer uncertainty through transparent proof, clear deliverables, and zero false urgency.',
          '- Hero Clarity Block: State the product format (PDF, XLSX, DOCX, ZIP), core workflow it accelerates, and exact Pi settlement price.',
          '- Deliverable Breakdown Table: List every worksheet, checklist, or script file inside the package so buyers know precisely what unlocks after payment.',
          '- Objection Handling Block: Clarify software compatibility (Microsoft Excel, LibreOffice, Google Docs, modern browsers) and licensing boundaries.',
          '- Customer Support Transparency: Display active response channels clearly (Email: ifiok82@gmail.com, WhatsApp Support: +2348033584736).',
          '- Post-Purchase Onboarding: Provide immediate download instructions and a quick-start checklist on page one of the unlocked bundle.',
          '- Honest Social Proof Discipline: Publish only authentic customer feedback with consent; never fabricate star ratings or artificial countdown timers.',
          '- Mobile Checkout Ergonomics: Keep call-to-action buttons full-width on narrow screens with clear feedback during approval and completion.',
        ],
      },
      {
        heading: '3. Honest Campaign Metrics & Unit Economics Worksheet',
        lines: [
          'Measure marketing sustainability using verifiable unit metrics instead of vanity impressions.',
          '- Click-Through Rate (CTR) = (Total Link Clicks / Total Impressions) x 100. Target >= 2.5% on targeted search placements.',
          '- Landing Conversion Rate (CVR) = (Verified Orders / Unique Landing Visits) x 100. Healthy digital template benchmarks range from 1.8% to 5.0%.',
          '- Customer Acquisition Cost (CAC) = Total Campaign Spend / New Paying Customers Acquired in the measurement window.',
          '- Contribution Margin per Sale = Selling Price in Pi minus Platform Fee (5%) minus Average Customer Support & Hosting Allocation.',
          '- Payback Ratio Check: Ensure Net Contribution Margin exceeds CAC within 30 days before scaling paid or sponsored placements.',
          '- Funnel Diagnostics Matrix:',
          '  Low CTR (<1.5%): Headline does not match visitor intent or offer benefit is vague.',
          '  High Bounce (>65%): Slow page load, weak opening clarity, or broken mobile formatting.',
          '  Cart Drop-Off (>55%): Unclear total fees, slow wallet approval, or missing trust disclosures.',
        ],
      },
      {
        heading: '4. Permission-Based Email Retention Sequence',
        lines: [
          'Only message subscribers who explicitly opted in with a clear topic promise and one-click unsubscribe link.',
          '- Email 1 (Immediate Welcome): Deliver promised checklist cleanly, summarize what to expect over the next two weeks, and share support email ifiok82@gmail.com.',
          '- Email 2 (Day 3 Practical Tutorial): Walk through one concrete workflow using a real step-by-step example without hard-selling.',
          '- Email 3 (Day 7 Common Mistakes Audit): Highlight the top 5 avoidable errors creators make when launching digital products.',
          '- Email 4 (Day 12 Case Breakdown & Offer): Explain how structured toolkits save 6 to 10 setup hours with transparent pricing.',
          '- Email 5 (Day 20 Feedback Survey): Ask new buyers one open question about what template or topic they need next.',
        ],
      },
      {
        heading: '5. Social Distribution & Community Participation Playbook',
        lines: [
          'Consistent educational teaching outperforms promotional link dumping across professional communities.',
          '- Weekly Cadence: Publish 2 actionable how-to breakdowns, 1 behind-the-scenes process note, and 1 curated resource thread.',
          '- Discussion Rule: Answer member questions thoroughly in public threads before mentioning any downloadable template.',
          '- Cross-Channel UTM Tagging Standard: utm_source=[platform], utm_medium=[organic|community], utm_campaign=[product-slug].',
          '- Content Repurposing Flow: Long-form tutorial guide -> 5 concise checklist cards -> 1 downloadable summary PDF.',
        ],
      },
      {
        heading: '6. 30-Day Execution Calendar (Weeks 1 to 4)',
        lines: [
          'Week 1: Audit top 5 landing pages, fix broken links, tighten hero value statements, and verify mobile readability.',
          'Week 2: Publish 2 deep-dive tutorial guides targeting high-intent how-to queries and add downloadable summary checklists.',
          'Week 3: Set up clean UTM campaign parameters and verify end-to-end checkout conversion funnel on desktop and Pi Browser.',
          'Week 4: Review conversion drop-offs, interview 5 real buyers via WhatsApp (+2348033584736) or email (ifiok82@gmail.com), and refine FAQ answers.',
          'Monthly Retrospective Template: Record Top Performing Channel, Lowest Cost Acquisition Content, Top Buyer Question, and Next Month Optimization Focus.',
        ],
      },
    ],
  });
}

function makeMathPracticePdf(): Buffer {
  return buildValidPdf({
    title: 'IFIOK Mathematics Practice Pack — Graded Workbook & Worked Key',
    subtitle: 'IFIOK DIGITAL Official Publishing · 4 Progressive Tiers · Complete Method Solutions',
    author: 'IFIOK SCHOOL Curriculum Faculty (ifiok82@gmail.com)',
    date: '2026-11-18',
    rights: 'Original IFIOK-EN Educational Workbook License — Individual & Classroom Study Use',
    sections: [
      {
        heading: 'Tier 1: Arithmetic Order of Operations & Number Sense (Problems 1–10)',
        lines: [
          'Instructions: Solve without a calculator first, showing intermediate steps carefully before consulting the worked key.',
          '1. Evaluate 48 / 6 + 3 * (9 - 4).',
          '2. Compute 125 * 8 - 240 / 12.',
          '3. Simplify 7^2 - (18 + 2^3) + 5.',
          '4. Find the Greatest Common Divisor (GCD) and Least Common Multiple (LCM) of 36 and 84.',
          '5. A workshop prints 325 booklets packaged in boxes of 18. How many full boxes are packed and how many booklets remain?',
          '6. Evaluate (-14) + 29 - (-11) - 18.',
          '7. Express 2,450,000 in standard scientific notation.',
          '8. Compute the remainder when 1,000 is divided by 27.',
          '9. Determine which integers between 40 and 60 are prime numbers.',
          '10. Estimate 49.8 * 19.6 mentally to two significant digits and verify the exact decimal product.',
        ],
      },
      {
        heading: 'Tier 2: Fractions, Ratios, Proportions & Percentages (Problems 11–20)',
        lines: [
          '11. Add 3/8 + 5/12 - 1/6 and write the result in lowest terms.',
          '12. Divide 7/9 by 14/27 and simplify completely.',
          '13. A digital product priced at 8.0 Pi receives a 15% seasonal discount. What is the discounted price before any fee?',
          '14. If a course fee of 4.0 Pi increases by 12.5%, what is the updated price?',
          '15. Two co-founders split net revenue in a 3:5 ratio. If total net revenue is 96 Pi, find each partner share.',
          '16. Convert 0.375, 0.84, and 1.125 into simplified improper or proper fractions.',
          '17. If 7 study kits weigh 5.25 kg, how much do 15 identical study kits weigh?',
          '18. A store marks a workbook up by 20%, then offers a 20% discount off the marked price. Does it return to the original price? Prove numerically.',
          '19. Solve proportion x / 18 = 25 / 30.',
          '20. Find what percentage 13.5 is of 54.',
        ],
      },
      {
        heading: 'Tier 3: Linear Algebra, Equations & Inequalities (Problems 21–30)',
        lines: [
          '21. Solve for x: 5x - 14 = 2x + 19.',
          '22. Solve for y: 3(2y - 5) + 4 = 2(y + 7) - 3.',
          '23. Solve the inequality 4 - 3x <= 19 and express the solution set cleanly.',
          '24. Solve the simultaneous system: 2x + y = 17 and x - y = 4.',
          '25. Expand and simplify (x + 6)(x - 4) - 2x.',
          '26. Factorize completely: 6x^2 - 15x.',
          '27. Find the slope and y-intercept of the line passing through (2, 5) and (6, 17).',
          '28. Write the equation of a line perpendicular to y = (1/2)x + 3 passing through (4, 1).',
          '29. A freelancer charges a 4 Pi setup fee plus 2.5 Pi per page. Write a linear cost function C(p) and evaluate C(12).',
          '30. Solve literal equation A = P(1 + rt) for rate r.',
        ],
      },
      {
        heading: 'Tier 4: Practical Geometry & Mensuration (Problems 31–40)',
        lines: [
          '31. Find the area and perimeter of a rectangle 14.5 cm long and 8 cm wide.',
          '32. Calculate the hypotenuse of a right triangle with legs 9 cm and 12 cm.',
          '33. Find the circumference and area of a circle with radius 7 cm (take pi ~ 22/7).',
          '34. Compute the volume and total surface area of a rectangular box 6 m by 4 m by 3 m.',
          '35. Two interior angles of a triangle measure 48 degrees and 67 degrees. Find the third interior angle.',
          '36. Find the area of a trapezoid with parallel bases 10 cm and 16 cm and perpendicular height 7 cm.',
          '37. A cylindrical water tank has radius 3 m and height 5 m. Express its volume in terms of pi.',
          '38. Determine the distance between Cartesian coordinates A(1, 2) and B(7, 10).',
          '39. If a square floor tile has diagonal 10*sqrt(2) cm, compute its side length and area.',
          '40. Convert 2.4 square meters into square centimeters carefully.',
        ],
      },
      {
        heading: 'Essential Formula Sheet & Worked Solutions Key',
        lines: [
          'Formula Reference: Slope m = (y2 - y1)/(x2 - x1) | Circle Area = pi*r^2 | Trapezoid Area = 0.5*(a+b)*h | Distance = sqrt((dx)^2 + (dy)^2).',
          'Tier 1 Solutions:',
          '- Q1: 48/6 + 3*5 = 8 + 15 = 23. | Q2: 1000 - 20 = 980. | Q3: 49 - (18+8) + 5 = 28.',
          '- Q4: Prime factorizations 36 = 2^2 * 3^2 and 84 = 2^2 * 3 * 7 => GCD = 12, LCM = 252.',
          '- Q5: 325 = 18 * 18 + 1 => 18 full boxes, 1 booklet remains. | Q6: -14 + 29 + 11 - 18 = 8.',
          '- Q7: 2.45 * 10^6. | Q8: 1000 = 27*37 + 1 => remainder 1. | Q9: 41, 43, 47, 53, 59. | Q10: Est 50*20=1000; exact 976.08.',
          'Tier 2 Solutions:',
          '- Q11: (9 + 10 - 4)/24 = 15/24 = 5/8. | Q12: (7/9) * (27/14) = 3/2 = 1.5.',
          '- Q13: 8.0 * 0.85 = 6.8 Pi. | Q14: 4.0 * 1.125 = 4.5 Pi. | Q15: 3+5=8 parts; 12 Pi/part => 36 Pi and 60 Pi.',
          '- Q16: 3/8, 21/25, 9/8. | Q17: 0.75 kg/kit * 15 = 11.25 kg. | Q18: 1.20 * 0.80 = 0.96 (4% decrease).',
          '- Q19: x = 18 * (5/6) = 15. | Q20: 13.5 / 54 = 0.25 = 25%.',
          'Tier 3 Solutions:',
          '- Q21: 3x = 33 => x = 11. | Q22: 6y - 11 = 2y + 11 => 4y = 22 => y = 5.5.',
          '- Q23: -3x <= 15 => x >= -5. | Q24: Add equations: 3x = 21 => x = 7, y = 3.',
          '- Q25: x^2 + 2x - 24 - 2x = x^2 - 24. | Q26: 3x(2x - 5). | Q27: m = 12/4 = 3; 5 = 3(2)+b => b = -1 => y = 3x - 1.',
          '- Q28: Perpendicular slope = -2; 1 = -2(4)+b => b = 9 => y = -2x + 9. | Q29: C(p) = 2.5p + 4; C(12) = 34 Pi.',
          '- Q30: A/P - 1 = rt => r = (A - P) / (Pt).',
          'Tier 4 Solutions:',
          '- Q31: Area = 116 cm^2, Perimeter = 45 cm. | Q32: sqrt(81 + 144) = 15 cm. | Q33: C = 44 cm, A = 154 cm^2.',
          '- Q34: V = 72 m^3, Surface Area = 2(24 + 18 + 12) = 108 m^2. | Q35: 180 - 115 = 65 degrees.',
          '- Q36: 0.5*(10+16)*7 = 91 cm^2. | Q37: V = pi * 9 * 5 = 45*pi m^3. | Q38: sqrt(6^2 + 8^2) = 10 units.',
          '- Q39: Side = 10 cm, Area = 100 cm^2. | Q40: 2.4 * 10,000 = 24,000 cm^2.',
          'Study Support: Email ifiok82@gmail.com | WhatsApp +2348033584736',
        ],
      },
    ],
  });
}

function makeComputerSkillsPdf(): Buffer {
  return buildValidPdf({
    title: 'IFIOK Computer Skills Guide — Everyday Digital Productivity & Security',
    subtitle: 'IFIOK DIGITAL Official Publishing · Desktop, Spreadsheets & Cyber Hygiene',
    author: 'IFIOK DIGITAL Technical Education Team (ifiok82@gmail.com)',
    date: '2026-11-18',
    rights: 'Original IFIOK-EN Digital Product License — Single-Buyer Educational & Office Use',
    sections: [
      {
        heading: '1. Clean File Management & Backup Discipline',
        lines: [
          'Disorganized folders cost hours every month and increase accidental file deletion risk.',
          '- Adopt ISO date-first naming: YYYY-MM-DD_project-name_v1.pdf keeps files sorted chronologically without guesswork.',
          '- Separate Working Drafts, Approved Finals, and Archive folders inside one Documents root directory.',
          '- Apply the 3-2-1 Backup Rule: Maintain 3 copies of critical work across 2 distinct media types with 1 copy stored off-site or encrypted in cloud storage.',
          '- Always verify file extensions (.pdf, .docx, .xlsx, .zip) before opening attachments from unknown senders.',
          '- Compress archives cleanly into standard ZIP containers rather than proprietary formats when sharing across Windows, macOS, and Android.',
        ],
      },
      {
        heading: '2. Essential Keyboard Shortcuts (Windows, macOS & Browsers)',
        lines: [
          'Mastering 12 core shortcuts cuts daily mouse travel by over 40%.',
          '- Copy / Cut / Paste: Ctrl+C / Ctrl+X / Ctrl+V (macOS: Cmd+C / Cmd+X / Cmd+V).',
          '- Paste Plain Text without messy formatting: Ctrl+Shift+V (macOS: Cmd+Option+Shift+V).',
          '- Undo / Redo: Ctrl+Z / Ctrl+Y (macOS: Cmd+Z / Cmd+Shift+Z).',
          '- Find inside document or webpage: Ctrl+F (macOS: Cmd+F).',
          '- Reopen accidentally closed browser tab: Ctrl+Shift+T (macOS: Cmd+Shift+T).',
          '- Jump directly to browser address bar: Ctrl+L (macOS: Cmd+L).',
          '- Switch rapidly between open applications: Alt+Tab (Windows) / Cmd+Tab (macOS).',
          '- Lock workstation immediately when stepping away: Win+L (Windows) or Ctrl+Cmd+Q (macOS).',
        ],
      },
      {
        heading: '3. Word Processing & Professional Document Formatting',
        lines: [
          'Well-formatted reports read cleanly on both screens and printed handouts:',
          '- Use semantic Heading 1 / Heading 2 styles rather than manual bolding so automated Tables of Contents update automatically.',
          '- Keep body font sizes between 10.5pt and 12pt with 1.15 to 1.35 line spacing and consistent margins (0.75 to 1.0 inch).',
          '- Export final client deliverables as PDF rather than editable DOC/DOCX whenever layout consistency matters.',
          '- Inspect page breaks in Print Preview before sending invoices, contracts, or academic assignments.',
        ],
      },
      {
        heading: '4. Spreadsheet Formulas Every Operator Must Know',
        lines: [
          'Compatible across Microsoft Excel, LibreOffice Calc, and Google Sheets:',
          '- =SUM(B2:B30): Totals a vertical column of sales or expense values reliably.',
          '- =AVERAGE(C2:C30): Calculates the arithmetic mean across populated cells.',
          '- =COUNTIF(D2:D50, "Paid"): Counts rows matching a specific status label for reconciliation.',
          '- =SUMIF(C2:C50, "Software", E2:E50): Sums amounts belonging strictly to a named cost category.',
          '- =IF(E2>=F2, "On Target", "Review"): Automates variance checks across budget worksheets.',
          '- =ROUND(B2*0.05, 4): Avoids floating-point rounding drift in financial ledgers.',
          '- Freeze top header rows (View -> Freeze Top Row) before sorting or filtering large tables to prevent header corruption.',
        ],
      },
      {
        heading: '5. Cloud Hygiene, Updates & Device Maintenance',
        lines: [
          '- Enable automatic OS and browser security patches so known vulnerabilities close immediately.',
          '- Review browser extensions quarterly and uninstall unused add-ons with broad page-read permissions.',
          '- Sign out of shared computers cleanly and avoid saving personal passwords inside public browser profiles.',
          '- Verify available storage remains above 15% free capacity so updates and swaps run smoothly.',
        ],
      },
      {
        heading: '6. Password Hygiene, MFA & Phishing Defense Manual',
        lines: [
          'Most account compromises occur through credential reuse or deceptive links rather than technical software exploits.',
          '- Never reuse passwords between banking, email, cloud accounts, and community tools; generate unique 14+ character passphrases in a reputable password manager.',
          '- Enable app-based Two-Factor Authentication (TOTP MFA) wherever offered rather than relying solely on SMS codes.',
          '- Inspect the full sender domain and destination URL carefully before entering credentials; verify HTTPS padlock and exact hostname spelling.',
          '- Never share wallet recovery passphrases or one-time verification codes with anyone claiming to be technical support.',
          '- Official IFIOK-EN Support Channels: Email ifiok82@gmail.com | WhatsApp +2348033584736.',
        ],
      },
      {
        heading: '7. Browser Security, Privacy Controls & Safe Downloads',
        lines: [
          'Modern web browsers serve as your primary workplace cockpit; hardening defaults takes under five minutes.',
          '- Enable Safe Browsing protection and block automatic downloads from untrusted popup windows.',
          '- Verify file origin and MIME extensions before opening ZIP archives or macro-enabled office documents.',
          '- Clear stale site cookies cleanly when troubleshooting cross-domain login sessions on public portals.',
          '- Keep browser profiles separated between personal email/wallets and team administration portals.',
        ],
      },
      {
        heading: '8. Weekly Digital Maintenance & Recovery Drill',
        lines: [
          '- Monday: Confirm cloud sync folders finished uploading critical documents without conflict duplicates.',
          '- Wednesday: Check OS and browser patch status and restart devices carrying pending security updates.',
          '- Friday: Export weekly invoices/spreadsheets to encrypted backup media under YYYY-MM-DD naming.',
          '- Quarterly: Perform a 10-minute restore test verifying backed-up ZIP/PDF/XLSX files open cleanly on a secondary device.',
        ],
      },
    ],
  });
}

function makeEntrepreneurshipPdf(): Buffer {
  return buildValidPdf({
    title: 'IFIOK Entrepreneurship Guide — Founder Validation & Operations Manual',
    subtitle: 'IFIOK DIGITAL Official Publishing · Discovery, Economics & Governance',
    author: 'IFIOK DIGITAL Business Advisory (ifiok82@gmail.com)',
    date: '2026-11-18',
    rights: 'Original IFIOK-EN Digital Product License — Single-Buyer Personal & Commercial Use',
    sections: [
      {
        heading: '1. Non-Leading Customer Discovery Interviews (12 Core Questions)',
        lines: [
          'Never ask customers "Would you buy this?" — people give polite yes answers that collapse at checkout. Ask about past behavior instead.',
          '1. Walk me through the last time you tried to solve [problem] from start to finish.',
          '2. What tool, spreadsheet, or service are you currently paying or using to handle it?',
          '3. Which step took the longest time or caused the biggest bottleneck?',
          '4. How much money or staff time does that bottleneck cost your team monthly?',
          '5. Have you searched for alternatives in the past 6 months? What disappointed you about them?',
          '6. Who else inside your organization must approve a new vendor or purchase?',
          '7. If a solution solved this reliably tomorrow, what measurable result would prove it worked after 30 days?',
          '8. What security, compliance, or refund guarantees do you require before buying digitally?',
          '9. Which deliverable format saves your team the most setup time: PDF guides, spreadsheets, or software templates?',
          '10. Have you experienced hidden fees or slow support with previous online vendors?',
          '11. How do you verify vendor legitimacy before initiating payment?',
          '12. Would you be open to testing an early pilot version and sharing blunt feedback in 7 days?',
        ],
      },
      {
        heading: '2. MVP Scope Discipline & Pilot Validation Rules',
        lines: [
          'Build the smallest credible solution that solves the painful core step without months of unvalidated engineering.',
          '- Define 1 primary user persona, 1 core problem statement, and 1 measurable delivery outcome.',
          '- Ship manual concierge or template prototypes before automating complex workflows.',
          '- Track real completion signals: repeat usage, unprompted referrals, and zero-refund fulfillment.',
          '- Cut secondary features that do not directly move buyer trust or delivery reliability.',
        ],
      },
      {
        heading: '3. Unit Economics, Gross Margin & Break-Even Calculations',
        lines: [
          'Revenue without healthy gross margin creates cash stress as sales volume grows.',
          '- Gross Margin (%) = ((Revenue - Direct Cost of Goods Sold) / Revenue) x 100.',
          '- Contribution Margin per Unit = Unit Selling Price - Variable Costs (fulfillment, platform commission, support time).',
          '- Monthly Break-Even Units = Total Monthly Fixed Overhead / Contribution Margin per Unit.',
          '- Working Capital Buffer Rule: Maintain at least 90 days of fixed operating expenses in liquid reserve before expanding headcount.',
          '- Pricing Discipline: Avoid underpricing solely to win early buyers; instead add documented onboarding value, checklists, and clear support guarantees.',
          '- Worked Example: If Unit Price = 6 Pi, Variable Fee = 5% (0.30 Pi), Fixed Hosting = 28.5 Pi/month => Break-Even = 28.5 / 5.7 = 5 sales/month.',
        ],
      },
      {
        heading: '4. Vendor Agreements & Scope-of-Work Protections',
        lines: [
          'Clear written agreements protect both founders and independent contractors from scope creep.',
          '- Specify exact deliverables, file formats, revision limits (e.g., max 2 structured revision rounds), and acceptance criteria.',
          '- Divide multi-week projects into verifiable milestones: Discovery Specification, Prototype Review, Final Delivery.',
          '- Document intellectual property ownership clearly: confirm custom paid deliverables transfer cleanly once final settlement clears.',
          '- Store signed contracts, invoices, and delivery receipts in dated client folders for tax and dispute readiness.',
        ],
      },
      {
        heading: '5. Early Hiring, Risk Management & Governance Checklist',
        lines: [
          'Hire slowly to solve proven recurring bottlenecks rather than speculative future workload.',
          '- Write a 1-page Role Scorecard defining 3 measurable 90-day outcomes before posting a role.',
          '- Conduct structured practical work samples matching real daily responsibilities.',
          '- Implement least-privilege access: give contractors only the specific repositories or folders required for their scope.',
          '- Document business continuity plans so domain renewals, backups, and support accounts never depend on a single lost phone.',
          '- Review key weekly metrics every Monday: Cash Balance, Verified Orders, Open Support Tickets, Delivery Turnaround Time.',
          '- Advisory Contact: Email ifiok82@gmail.com | WhatsApp +2348033584736.',
        ],
      },
      {
        heading: '6. Customer Onboarding & First-Order Delight Workflow',
        lines: [
          'A clear onboarding experience slashes refund rates and increases organic referrals from satisfied buyers.',
          '- Step 1 (Confirmation): Immediately provide verified order status, exact file format summary, and backup support channels.',
          '- Step 2 (Quick Start): Include a 5-minute getting-started map on Page 1 so buyers experience value within minutes of unlocking.',
          '- Step 3 (Follow-Up): Check in 72 hours after delivery to verify compatibility across their office suite or device.',
          '- Step 4 (Testimonials): Invite honest review feedback only after the customer confirms smooth usage.',
        ],
      },
      {
        heading: '7. 90-Day Resilient Venture Operating Calendar',
        lines: [
          'Days 1–30: Validate 5+ buyer interviews, package Minimum Viable Deliverable, confirm server-verified checkout reliability.',
          'Days 31–60: Publish documented FAQ library, standardize accounting workbook entries weekly, refine packaging from customer notes.',
          'Days 61–90: Expand into complementary templates or advisory retainers while protecting >= 70% gross margin and 90-day cash buffer.',
        ],
      },
    ],
  });
}

function makeWeb3LearningPdf(): Buffer {
  return buildValidPdf({
    title: 'IFIOK Web3 Learning Pack — Cryptography, Wallets & Server Verification',
    subtitle: 'IFIOK DIGITAL Official Publishing · Technical & Builder Safety Edition',
    author: 'IFIOK-EN Engineering Desk (ifiok82@gmail.com)',
    date: '2026-11-18',
    rights: 'Original IFIOK-EN Digital Product License — Educational & Engineering Reference',
    sections: [
      {
        heading: '1. Cryptographic Hash Functions & Integrity Verification',
        lines: [
          'Cryptographic hashes create fixed-length fingerprints of arbitrary digital data without storing secrets.',
          '- Deterministic Output: Identical input bytes always produce the exact same SHA-256 hex digest.',
          '- Avalanche Property: Changing a single bit in a document flips roughly half the bits in the output digest, exposing tampering immediately.',
          '- Pre-Image Resistance: Knowing a hash digest does not allow anyone to reverse-engineer the original file or passphrase.',
          '- Collision Resistance: Computationally infeasible for two distinct documents to share an identical 256-bit SHA-256 digest.',
          '- Practical Use in Commerce: Software archives and digital packs publish SHA-256 checksums so buyers can verify downloaded files match publisher builds.',
        ],
      },
      {
        heading: '2. Asymmetric Keys, Signatures & Non-Custodial Wallets',
        lines: [
          'Public-key cryptography separates shareable receiving addresses from private signing authority.',
          '- Private Key / Passphrase: Must remain strictly offline and never pasted into third-party websites, chat forms, or support tickets.',
          '- Public Wallet Address: Derived mathematically from the public key so payments and blockexplorer verification stay transparent.',
          '- Digital Signatures: Sign a transaction payload with a private key so any network validator can verify authenticity using only the public key.',
          '- Anti-Scam Rule: Legitimate applications never request your 24-word recovery passphrase inside an in-app form.',
          '- Operational Custody Separation: Keep testing/development wallets strictly isolated from long-term treasury accounts.',
        ],
      },
      {
        heading: '3. Distributed Consensus & Stellar Consensus Protocol (SCP) Basics',
        lines: [
          'Different networks balance energy efficiency, finality speed, and validator trust differently.',
          '- Proof of Work (PoW): Miners compete via computational hashing; provides strong resistance to history rewrites at higher energy cost.',
          '- Proof of Stake (PoS): Validators bond capital stake as economic collateral against equivocation.',
          '- Federated Byzantine Agreement / SCP (used in Stellar & Pi architectures): Nodes choose trusted quorum slices that intersect globally, reaching fast deterministic finality without energy-intensive mining.',
          '- Deterministic Finality Advantage: Once SCP confirms a ledger block, merchants and educators avoid multi-confirmation reorganization uncertainty.',
        ],
      },
      {
        heading: '4. Server-Verified Payment Lifecycle for Pi Builders',
        lines: [
          'Never unlock digital files or credit balances solely from client-side JavaScript callbacks.',
          '- Step 1 (SDK Init): Call Pi.init({ version: "2.0", sandbox: true }) on Testnet inside Pi Browser or PiNet.',
          '- Step 2 (Authenticate): Request ["username", "payments"] scopes and handle incomplete payments cleanly.',
          '- Step 3 (onReadyForServerApproval): Immediately POST { paymentId } to backend, which calls Pi Platform API /approve using server secret Key within 5 seconds.',
          '- Step 4 (onReadyForServerCompletion): After Pioneer confirms in Pi Wallet, POST { paymentId, txid } to backend /complete, verify developer_completed and transaction_verified on server.',
          '- Step 5 (Download Unlock): Require backend verification against GET /v2/payments/{paymentId} before streaming protected assets.',
        ],
      },
      {
        heading: '5. Security Audit Checklist for Web3 Commerce Apps',
        lines: [
          '- [ ] Keep PI_API_KEY strictly on server environment variables; never expose it in client bundles or logs.',
          '- [ ] Enforce CORS rules explicitly and respond 200 OK to preflight OPTIONS requests when supporting PiNet cross-origin frontends.',
          '- [ ] Validate payment direction ("user_to_app"), network ("Pi Testnet"), amount match, and matching product metadata server-side.',
          '- [ ] Block txid replay attacks and prevent direct unauthenticated HTTP access to /downloads/* static asset directories.',
          '- [ ] Test incomplete payment recovery on both Testnet sandbox and mobile Pi Browser before requesting production Mainnet review.',
          '- Engineering Contact: Email ifiok82@gmail.com | WhatsApp +2348033584736',
        ],
      },
      {
        heading: '6. Cross-Origin PiNet & Vercel Integration Architecture',
        lines: [
          'Many decentralized web apps load inside PiNet frames while calling a unified Vercel API backend.',
          '- Configure absolute HTTPS API endpoints (never broken relative /api paths across origins).',
          '- Emit explicit Access-Control-Allow-Origin, Access-Control-Allow-Methods (GET, POST, OPTIONS), and Access-Control-Allow-Headers on every API response.',
          '- Handle browser preflight OPTIONS immediately with HTTP 200 before invoking upstream Pi Platform API routes.',
          '- Configure Content-Security-Policy frame-ancestors to permit *.pinet.com, *.minepi.com, *.pi.app, and *.vercel.app cleanly.',
        ],
      },
      {
        heading: '7. Testnet-to-Mainnet Readiness Checklist',
        lines: [
          '- Never hardcode Mainnet endpoints before Pi Core formally grants Mainnet review approval.',
          '- Confirm zero browser console hangs: guard every authenticate and approve call with AbortController timeouts and button state resets.',
          '- Store verified transaction receipts (paymentId + txid) safely so buyers can re-verify and download paid digital files anytime.',
        ],
      },
    ],
  });
}

function makeStarterLaunchHandbookPdf(): Buffer {
  return buildValidPdf({
    title: 'IFIOK Business Starter Kit — Complete Venture Launch Handbook',
    subtitle: 'Included in IFIOK_Business_Starter_Kit_v1.2.zip · Version 1.2.0',
    author: 'IFIOK DIGITAL Official Publishing (ifiok82@gmail.com)',
    date: '2026-11-18',
    rights: 'Original IFIOK-EN Digital Product License — Single-Buyer Commercial Use',
    sections: [
      {
        heading: '1. Problem Definition & Positioning Statement',
        lines: [
          'Every resilient business begins with a specific problem experienced frequently by an identifiable group of buyers.',
          '- Positioning Formula: "For [target buyer] who struggle with [measurable bottleneck], [Your Venture] provides [deliverable/service] that achieves [quantifiable benefit] without [common risk or friction]."',
          '- Validation Milestone: Aim for 5 real conversations and 3 paid pilot deliveries before building complex software automation.',
          '- Audience Specificity Check: Replace vague claims ("we help everyone grow") with concrete roles, industries, and documented outcomes.',
        ],
      },
      {
        heading: '2. Offer Packaging & Transparent Pi Pricing Tiers',
        lines: [
          'Structure offers across 3 clear tiers so buyers self-select based on urgency and scope:',
          '- Starter Self-Serve Package: Digital template or workbook for cost-conscious do-it-yourself buyers.',
          '- Standard Implementation Package: Core deliverable plus setup checklist and documented support window.',
          '- Advisory / Custom Package: Tailored delivery with milestone tracking and priority response.',
          '- Account for transparent platform fees (5% marketplace / 8% freelance escrow) cleanly in your pricing sheet.',
          '- Guarantee Framing: Offer clear defect replacement or file-access troubleshooting support rather than vague promises.',
        ],
      },
      {
        heading: '3. Legal, Tax & Record-Keeping Foundations',
        lines: [
          'Maintain clean separation between personal spending and venture cashflow from Day 1.',
          '- Open a dedicated business ledger tracking invoice date, buyer reference, gross Pi revenue, platform fees, and direct operating costs.',
          '- Issue written receipts listing product version, licensing scope, and official support contact (ifiok82@gmail.com | WhatsApp +2348033584736).',
          '- Publish transparent refund and defect-replacement terms covering broken or unreadable files within 14 days.',
          '- Keep supplier license agreements, intellectual property ownership attestations, and contractor receipts organized by tax year.',
        ],
      },
      {
        heading: '4. Customer Support & Trust Operations Playbook',
        lines: [
          '- Response SLA Target: Acknowledge buyer inquiries within 12 business hours and resolve file delivery issues immediately.',
          '- First-Contact Diagnostic Steps: Verify transaction confirmation, inspect file format compatibility, and resend verified download instructions.',
          '- Monthly Product Iteration: Turn recurring customer questions directly into improved templates and expanded FAQ pages.',
        ],
      },
      {
        heading: '5. 14-Day Launch Execution Sequence',
        lines: [
          'Days 1–3: Complete Lean_Canvas_Worksheet.md and finalize core product deliverables with thorough spellcheck and formula verification.',
          'Days 4–6: Test every checklist, spreadsheet formula, and PDF export across desktop Windows/macOS and Android/iOS mobile viewers.',
          'Days 7–10: Publish verified listing with honest deliverable preview bullet points, clear licensing notice, and active support contact details.',
          'Days 11–14: Onboard first pilot buyers, verify download accessibility cleanly end-to-end, collect genuine feedback, and publish v1.1 refinements.',
        ],
      },
      {
        heading: '6. Weekly Financial & Customer Retention Scorecard',
        lines: [
          '- Track Weekly Unique Visits, Checkout Starts, Completed Pi Orders, Net Settlement After Fees, and Average Support Resolution Time.',
          '- Reconcile every verified txid weekly against your customer delivery table so zero fulfilled orders remain undocumented.',
          '- Interview at least two buyers monthly to refine onboarding instructions, worksheets, and bundle clarity.',
          '- Support Contact: Email ifiok82@gmail.com | WhatsApp +2348033584736.',
        ],
      },
      {
        heading: '7. Risk Mitigation & Continuity Protocol',
        lines: [
          '- Maintain offline and encrypted cloud backups of all source deliverables, license agreements, and financial workbooks.',
          '- Document release changelogs (v1.0 -> v1.2) clearly inside ZIP packages so returning buyers identify newly added sections immediately.',
          '- Enforce clear communication SLAs during holidays or maintenance windows using transparent storefront banners.',
          '- Establish redundant fulfillment workflows so customer download verification continues seamlessly during maintenance.',
        ],
      },
      {
        heading: '8. Intellectual Property & Licensing Attestation',
        lines: [
          '- Retain original working drafts, spreadsheets, and graphic source layers with dated commits or checksums.',
          '- Label buyer rights transparently inside every archive README and PDF cover page.',
          '- Monitor unauthorized mirroring quarterly and contact marketplace operators promptly with proof of original authorship.',
          '- Single-Buyer License Scope: Permits commercial business operation, client consulting delivery, and internal staff training.',
          '- Restrictions: Redistribution, resale as competing templates, or automated scraping of starter files is prohibited.',
          '- Attribution & Version Audit: Keep archive CHANGELOG notes updated on every release so customers track additions cleanly.',
        ],
      },
      {
        heading: '9. First-Quarter Venture Milestone Tracker (Months 1–3)',
        lines: [
          '- Month 1 Goal: Complete customer discovery summary, publish verified product listing, and process first 5 pilot orders cleanly.',
          '- Month 2 Goal: Audit customer support emails and WhatsApp feedback (+2348033584736), publish v1.2 improvements, document accounting entries.',
          '- Month 3 Goal: Verify 90-day reserve buffer target, expand referral partnerships, and prepare quarterly stakeholder report.',
          '- Official Publisher Support: Email ifiok82@gmail.com | Web: https://ifiok-en.vercel.app',
        ],
      },
    ],
  });
}

function makeOperationsChecklistPdf(): Buffer {
  return buildValidPdf({
    title: 'IFIOK Operations & Launch Readiness Checklist',
    subtitle: 'Companion Compliance & Quality Control Manual · Version 1.2.0',
    author: 'IFIOK DIGITAL Official Publishing (ifiok82@gmail.com)',
    date: '2026-11-18',
    rights: 'Original IFIOK-EN Digital Product License — Single-Buyer Commercial Use',
    sections: [
      {
        heading: 'Phase A: Product & Quality Assurance Checks',
        lines: [
          '[ ] Every promised template, PDF, or workbook opens cleanly without corrupted fonts or broken formulas.',
          '[ ] Zero placeholder names, dummy telephone digits, or broken external links exist inside deliverables.',
          '[ ] Version number and publication date appear clearly on page one of every released document.',
          '[ ] Licensing notice states clearly whether buyers receive single-user, team, or internal commercial rights.',
          '[ ] File sizes remain lean and responsive for global mobile downloaders on slower connections.',
        ],
      },
      {
        heading: 'Phase B: Security, Malware & Integrity Verification',
        lines: [
          '[ ] Confirm all downloadable archives contain strictly safe office/document/source files without executables or macros.',
          '[ ] Verify direct public URL access to protected /downloads/* folders fails closed until payment verification succeeds.',
          '[ ] Record SHA-256 digests of final release ZIP/PDF builds in your release log for support verification.',
          '[ ] Audit third-party dependencies and remove unused scripts or broken external embeds.',
        ],
      },
      {
        heading: 'Phase C: Payment, Delivery & Support Readiness',
        lines: [
          '[ ] Checkout flow tests complete cleanly end-to-end in Pi Browser and desktop preview before public announcement.',
          '[ ] Server approval completes well under 5 seconds so Pi Wallet never hits approval timeout.',
          '[ ] Support email (ifiok82@gmail.com) and business WhatsApp (+2348033584736) are monitored daily.',
          '[ ] Automated or written delivery confirmation explains how buyers open .pdf, .docx, .xlsx, or .zip files on phone or computer.',
        ],
      },
      {
        heading: 'Phase D: Monthly Financial & Governance Review',
        lines: [
          '[ ] Reconcile every settled transaction ID (txid) against order fulfillment records at the close of each month.',
          '[ ] Back up source templates, customer support logs, and financial ledgers using 3-2-1 backup storage.',
          '[ ] Review customer questions to expand your product FAQ and reduce repetitive support requests.',
          '[ ] Refresh screenshots, documentation notes, and curriculum links every quarter to prevent staleness.',
        ],
      },
      {
        heading: 'Phase E: Customer Incident & Defect Replacement Runbook',
        lines: [
          '[ ] Acknowledge every corrupted-file or download-access ticket within 12 business hours via ifiok82@gmail.com or WhatsApp +2348033584736.',
          '[ ] Request paymentId or transaction confirmation hash to verify the verified purchase cleanly without friction.',
          '[ ] Deliver a verified replacement archive promptly and document the root cause so future downloads succeed seamlessly.',
          '[ ] Log recurring technical questions inside Phase A QA criteria for all future product updates.',
        ],
      },
      {
        heading: 'Phase F: Quarterly Archive Integrity & Compliance Sign-Off',
        lines: [
          '[ ] Re-test download verification endpoints across desktop browsers, Android Pi Browser, and PiNet frames.',
          '[ ] Confirm Privacy Notice and Terms & Licensing pages match real data handling and contact channels.',
          '[ ] Verify zero exposed /downloads/* static routes permit unauthenticated direct file fetches.',
          '[ ] Validate that course and marketplace metadata matches live PDF/XLSX/ZIP deliverable contents 100%.',
          '[ ] Sign off Release Audit Date, Maintainer Name, and Version Tag in internal operations log.',
        ],
      },
      {
        heading: 'Phase G: Multi-Device & Cross-Origin Accessibility Verification',
        lines: [
          '[ ] Test PDF pagination, table alignment, and embedded fonts on Android, iOS, Windows, and macOS viewers.',
          '[ ] Verify Excel/Calc workbooks compute cleanly with zero #REF!, #VALUE!, or circular formula warnings.',
          '[ ] Confirm DOCX templates open cleanly in Microsoft Word, Google Docs, and LibreOffice Writer without layout collapse.',
          '[ ] Confirm CORS headers permit verified PiNet storefront origin requests without exposing wildcard credentials.',
          '[ ] Archive signed release verification summary under YYYY-MM-DD_release_audit.md inside private operations vault.',
        ],
      },
      {
        heading: 'Phase H: Annual Governance & Continuity Audit',
        lines: [
          '[ ] Review domain ownership, SSL renewal automation, and server API key rotation schedules every 90 days.',
          '[ ] Confirm backup contact escalation routes (ifiok82@gmail.com | WhatsApp +2348033584736) remain active year-round.',
          '[ ] Archive annual customer refund metrics, fulfilled order counts, and verified digital license transfers cleanly.',
          '[ ] Update documentation screenshots whenever checkout UI, wallet SDK versions, or browser requirements change.',
        ],
      },
      {
        heading: 'Phase I: Legal, Regulatory & Accessibility Sign-Off',
        lines: [
          '[ ] Verify readable font contrast, descriptive file metadata, and clean multi-page pagination before shipment.',
          '[ ] Confirm zero placeholder telephone numbers, sample domains, or dummy sample names exist inside any deliverable.',
          '[ ] Record release maintainer signature and SHA-256 verification digest in the quarterly governance ledger.',
        ],
      },
    ],
  });
}

function makeWebsiteGuidePdf(): Buffer {
  return buildValidPdf({
    title: 'IFIOK Website Starter Kit — Deployment, Accessibility & SEO Guide',
    subtitle: 'Included in IFIOK_Website_Starter_Kit.zip · Version 1.0.0',
    author: 'IFIOK DIGITAL Engineering Studio (ifiok82@gmail.com)',
    date: '2026-11-18',
    rights: 'Original IFIOK-EN Digital Product License — Single-Buyer Commercial Use',
    sections: [
      {
        heading: '1. Semantic HTML5 Structure & Accessibility Checklist',
        lines: [
          'Semantic landmarks allow screen readers, mobile browsers, and search engines to interpret your page hierarchy accurately.',
          '- Always maintain one logical <header>, <nav>, <main>, <section> hierarchy, and <footer>.',
          '- Ensure interactive actions use native <button type="button"> or <a href="..."> elements with visible keyboard focus outlines.',
          '- Maintain text contrast ratios >= 4.5:1 for body copy and >= 3:1 for large display headings.',
          '- Provide concise, descriptive alt text for every informative photograph and decorative attributes on background visuals.',
          '- Set <html lang="..."> accurately and test full keyboard-only Tab navigation across header, forms, and footer links.',
        ],
      },
      {
        heading: '2. Mobile-First CSS Tokens & Performance Tuning',
        lines: [
          'styles.css inside this archive uses native CSS custom properties (--brand-navy, --brand-gold, --surface, --ink) so rebranding takes seconds.',
          '- Keep mobile base font-size at 16px (1rem) so users never pinch-zoom to read body text.',
          '- Use CSS Grid auto-fit layouts with minmax(260px, 1fr) for cards without fragile fixed widths or horizontal overflow.',
          '- Preload or system-fallback fonts gracefully so first paint completes rapidly on 3G/4G mobile connections.',
          '- Maintain minimum 44x44 px touch targets on mobile navigation controls and primary call-to-action buttons.',
        ],
      },
      {
        heading: '3. Metadata, OpenGraph & Search Engine Readiness',
        lines: [
          '- Unique <title> tag per route (50–60 chars) combining primary topic and brand name.',
          '- Accurate <meta name="description"> summarizing the offer clearly without keyword repetition.',
          '- Valid OpenGraph (og:title, og:description, og:url, og:image) tags using absolute HTTPS asset paths.',
          '- Exclude private admin or API endpoints cleanly in robots.txt while indexing clean public catalog routes in sitemap.xml.',
        ],
      },
      {
        heading: '4. Production Deployment & Verification Steps',
        lines: [
          '1. Update <title>, <meta name="description">, and canonical URL in index.html to match your real production domain.',
          '2. Replace sample starter sections with your verified brand name, email (ifiok82@gmail.com), and WhatsApp link (+2348033584736).',
          '3. Serve strictly over HTTPS with HTTP/2 enabled and clean cache headers on static CSS and image assets.',
          '4. Test live deployment across desktop Chrome/Firefox, mobile Safari/Chrome, and Pi Browser before sharing publicly.',
        ],
      },
      {
        heading: '5. Security Headers & Static Hosting Hardening',
        lines: [
          '- Configure Content-Security-Policy (CSP) restricting script sources to trusted self and vetted SDK domains.',
          '- Emit X-Content-Type-Options: nosniff on all downloadable documents and static uploads.',
          '- Never embed secret API keys, webhook tokens, or private admin credentials inside client-side HTML or CSS comments.',
          '- Enforce HTTPS redirects automatically on Vercel, Netlify, or Nginx static servers.',
        ],
      },
      {
        heading: '6. Post-Launch Regression & Lighthouse Checklist',
        lines: [
          '- Confirm mobile viewport at 360px shows zero horizontal scrolling or overlapping header buttons.',
          '- Check every navigation anchor and mailto/tel/WhatsApp href opens cleanly without dead 404 routes.',
          '- Target Lighthouse scores >= 95 Performance, >= 95 Accessibility, and >= 95 SEO before final client handoff.',
          '- Validate OpenGraph social preview images render sharply on community sharing cards.',
        ],
      },
      {
        heading: '7. Ongoing Maintenance & Uptime Verification Schedule',
        lines: [
          '- Monthly: Renew TLS certificates automatically, test contact forms end-to-end, and review 404 server logs.',
          '- Quarterly: Update browser compatibility targets, verify Core Web Vitals field speed, and prune stale assets.',
          '- Semi-Annually: Audit third-party analytics or payment scripts and rotate deployment tokens securely.',
        ],
      },
      {
        heading: '8. Customizing Brand Tokens & Responsive Grid Breakpoints',
        lines: [
          '- Open styles.css and update --brand-navy, --brand-gold, --surface, and --bg variables in one place.',
          '- Test tablet portrait (768px) and narrow smartphone (320px–375px) viewports to ensure cards stack without wrapping glitches.',
          '- Add rel="noopener noreferrer" to all external target="_blank" navigation links.',
          '- Support Contact: Email ifiok82@gmail.com | WhatsApp +2348033584736 | Web https://ifiok-en.vercel.app',
        ],
      },
      {
        heading: '9. Form Validation, Email Inquiries & WhatsApp Routing',
        lines: [
          '- Always validate required contact inputs clearly with accessible inline hints instead of vague alert popups.',
          '- Include direct clickable mailto: and WhatsApp links so mobile visitors reach support in one tap without copying numbers.',
          '- Test keyboard form submission and visible confirmation notices across Safari, Chrome, and Pi Browser before production launch.',
        ],
      },
    ],
  });
}

function makeTeacherRubricPdf(): Buffer {
  return buildValidPdf({
    title: 'Grading Rubric & Classroom Child Safeguarding Guide',
    subtitle: 'Included in IFIOK_Teacher_Resource_Pack.zip · IFIOK SCHOOL Faculty Standard',
    author: 'IFIOK SCHOOL Pedagogy Faculty (ifiok82@gmail.com)',
    date: '2026-11-18',
    rights: 'Original IFIOK-EN Educational License — Licensed for Classroom & Institutional Use',
    sections: [
      {
        heading: '1. Four-Tier Analytic Assessment Rubric (100 Points)',
        lines: [
          'Use transparent criteria so learners understand exactly how work is evaluated before submitting.',
          '- Conceptual Understanding (35 pts): Exemplary (31–35) demonstrates complete mastery and explains why steps work; Proficient (24–30) shows sound accuracy with minor slips; Developing (16–23) shows partial recall; Beginning (0–15) requires guided review.',
          '- Problem Solving & Evidence (30 pts): Exemplary (27–30) shows organized intermediate steps, cites primary sources cleanly, and checks reasonableness of results; Proficient (21–26) completes main steps with slight gaps; Developing (14–20) omits intermediate reasoning.',
          '- Clarity & Organization (20 pts): Well-structured headings, legible formatting, and complete responses to every prompt part.',
          '- Academic Integrity & Originality (15 pts): Student work reflects authentic personal reasoning and properly attributes external references.',
        ],
      },
      {
        heading: '2. Formative Assessment & Constructive Feedback Prompts',
        lines: [
          'Give actionable feedback learners can apply immediately on their next revision attempt:',
          '- What Worked Well: Highlight one concrete strength in method or reasoning before pointing out errors.',
          '- Specific Correction Step: Identify the exact line or assumption where logic diverged without simply rewriting the answer.',
          '- Next Practice Target: Point the learner directly to a targeted drill or worked example matching that gap.',
        ],
      },
      {
        heading: '3. Universal Accessibility & Inclusive Teaching Practices',
        lines: [
          '- Provide written lesson summaries alongside spoken instruction for multilingual and auditory-diverse learners.',
          '- Break complex multi-step assignments into smaller numbered checkpoints with sample worked formats.',
          '- Allow alternative demonstration modes (written explanation, diagram walkthrough, oral summary) where learning goals permit.',
          '- Ensure printable worksheets use high-contrast typography and ample whitespace for visual comfort.',
        ],
      },
      {
        heading: '4. Classroom Data Privacy & Child Safeguarding Protocol',
        lines: [
          '- Collect only essential educational records needed for instruction and progress tracking.',
          '- Never post identifiable student grades, phone numbers, home addresses, or personal details in public channels.',
          '- Require verified parent/guardian consent before minor learners under 13 interact with external tutoring tools.',
          '- Maintain strict tenant isolation so external users can never access school rosters, homework grades, or report cards.',
          '- Escalate any bullying, harassment, or safety concern immediately to the designated school Child Safety Officer or email ifiok82@gmail.com / WhatsApp +2348033584736.',
        ],
      },
      {
        heading: '5. Parent-Guardian Engagement & Progress Conferences',
        lines: [
          '- Share positive learning growth milestones alongside concrete focus areas rather than waiting solely for end-of-term reports.',
          '- Use plain, welcoming language free of unexplained academic jargon during guardian check-ins.',
          '- Document agreed study support goals cleanly so learners, teachers, and guardians reinforce consistent habits.',
        ],
      },
      {
        heading: '6. Term-End Moderation & Gradebook Audit Routine',
        lines: [
          '- Spot-check rubric scoring consistency across sections to ensure fair, objective evaluation.',
          '- Verify attendance tallies and weighted homework/midterm/final calculations inside Classroom_Gradebook_Attendance.xlsx before issuing transcripts.',
          '- Archive completed term lesson reflections to continuously strengthen next-term pacing guides.',
          '- Retain signed moderation records securely in accordance with school academic retention guidelines.',
        ],
      },
      {
        heading: '7. Faculty Ethics, Attribution & Continuous Development',
        lines: [
          '- Cite every external textbook excerpt, open dataset, or diagram cleanly on student handouts.',
          '- Review emerging curriculum tools twice per academic year with peer observation feedback.',
          '- Official Faculty Desk: Email ifiok82@gmail.com | WhatsApp +2348033584736.',
        ],
      },
      {
        heading: '8. Classroom Assessment Accommodations & Remediation Guide',
        lines: [
          '- Extended Response Windows: Provide structured time buffers for multilingual or neurodivergent learners when indicated.',
          '- Worked Example Scaffolding: Annotate the first step of multi-part drills so learners see expected notation early.',
          '- Peer Review Protocol: Train students to critique reasoning constructively against rubric rows rather than vague adjectives.',
          '- Academic Support Office: https://ifiok-en.vercel.app/ifiok-school | Contact ifiok82@gmail.com',
        ],
      },
      {
        heading: '9. Digital Classroom Continuity & Emergency Contingency',
        lines: [
          '- Keep downloadable assignment sheets compatible offline so students with intermittent bandwidth continue uninterrupted study.',
          '- Publish clear office-hours response timelines alongside emergency parent/guardian notification channels.',
          '- Back up exported term gradebooks and attendance logs weekly to protected school archive storage.',
        ],
      },
    ],
  });
}

export function buildProductAssetBuffer(productId: number): GeneratedProductAsset | null {
  const product = SEED_MARKET_LISTINGS.find((p) => p.id === productId);
  if (!product) return null;
  const fileName = product.file_original_name || `IFIOK_Product_${product.id}.pdf`;
  const contentType = getContentTypeForFilename(fileName);

  switch (productId) {
    case 1: {
      const handbookPdf = makeStarterLaunchHandbookPdf();
      const checklistPdf = makeOperationsChecklistPdf();
      const canvasMd = [
        '# IFIOK Lean Canvas Worksheet (9-Block Venture Model)',
        '',
        '## 1. Customer Segments',
        '- Primary Buyer Profile:',
        '- Urgent Pain Trigger:',
        '',
        '## 2. Top 3 Problems',
        '1.',
        '2.',
        '3.',
        '',
        '## 3. Unique Value Proposition',
        '- Single clear headline explaining what makes your offer measurably better:',
        '',
        '## 4. Solution & Deliverables',
        '- Tangible output or service milestone delivered after payment:',
        '',
        '## 5. Distribution Channels',
        '- Organic Search / Community / Verified Directories:',
        '',
        '## 6. Revenue Streams & Pricing (Pi)',
        '- Unit Price / Margin / Break-Even Volume:',
        '',
        '## 7. Direct & Fixed Cost Structure',
        '- Hosting, Software, Support, Commission:',
        '',
        '## 8. Key Weekly Metrics',
        '- Visits -> Checkout Starts -> Completed Orders -> Support Satisfaction:',
        '',
        '## 9. Defensible Advantage',
        '- Proprietary research, verified community trust, or specialized workflow:',
      ].join('\n');
      return {
        productId,
        fileName,
        contentType,
        buffer: buildValidZip([
          { name: 'Business_Launch_Handbook.pdf', data: handbookPdf },
          { name: 'Lean_Canvas_Worksheet.md', data: canvasMd },
          { name: 'Operations_Readiness_Checklist.pdf', data: checklistPdf },
        ]),
      };
    }

    case 2: {
      return {
        productId,
        fileName,
        contentType,
        buffer: buildValidXlsx({
          sheets: [
            {
              name: 'Financial_Summary',
              rows: [
                ['IFIOK Small Business Accounting Workbook', 'Version 1.1.0', 'Currency: Pi (Native)'],
                ['Metric', 'Current Quarter (Pi)', 'Notes / Formula Guidance'],
                ['Gross Revenue', 420.5, 'Sum from Income_Ledger'],
                ['Platform & Settlement Fees', 21.025, '5% transparent marketplace settlement rate'],
                ['Net Revenue After Fees', 399.475, 'Gross Revenue minus Settlement Fees'],
                ['Direct Operating Expenses', 142.0, 'Sum from Expense_Ledger'],
                ['Net Operating Surplus', 257.475, 'Net Revenue minus Direct Operating Expenses'],
                ['Target Cash Reserve (90 Days)', 180.0, 'Maintain >= 3 months fixed operating buffer'],
              ],
            },
            {
              name: 'Income_Ledger',
              rows: [
                ['Date', 'Invoice_Ref', 'Product_or_Service', 'Category', 'Gross_Pi', 'Fee_Pi', 'Net_Pi', 'Status'],
                ['2026-11-02', 'INV-1001', 'Business Starter Kit', 'Digital Products', 120.0, 6.0, 114.0, 'Settled'],
                ['2026-11-06', 'INV-1002', 'SME Advisory Audit', 'Consulting', 150.0, 12.0, 138.0, 'Settled'],
                ['2026-11-11', 'INV-1003', 'Accounting Workbook License', 'Digital Products', 82.5, 4.125, 78.375, 'Settled'],
                ['2026-11-16', 'INV-1004', 'Custom Web Landing Page', 'Freelance', 68.0, 5.44, 62.56, 'Settled'],
              ],
            },
            {
              name: 'Expense_Ledger',
              rows: [
                ['Date', 'Vendor', 'Expense_Category', 'Description', 'Amount_Pi', 'Deductible'],
                ['2026-11-01', 'Cloud Hosting', 'Infrastructure', 'Monthly server & TLS certificate hosting', 45.0, 'Yes'],
                ['2026-11-04', 'Design Typography License', 'Software', 'Commercial font suite license', 28.0, 'Yes'],
                ['2026-11-09', 'Editorial Copy Audit', 'Contractors', 'Curriculum proofreading & QA check', 44.0, 'Yes'],
                ['2026-11-15', 'Data Storage Backup', 'Infrastructure', 'Off-site encrypted backup bucket', 25.0, 'Yes'],
              ],
            },
            {
              name: 'Break_Even_Model',
              rows: [
                ['Parameter', 'Value', 'Explanation'],
                ['Average Selling Price (Pi)', 5.5, 'Representative digital workbook price'],
                ['Variable Fee Rate (%)', 5, 'Platform settlement fee'],
                ['Variable Cost per Sale (Pi)', 0.275, 'Average variable fulfillment cost'],
                ['Contribution Margin per Unit (Pi)', 5.225, 'Price minus Variable Cost'],
                ['Monthly Fixed Overhead (Pi)', 70.0, 'Hosting + tools + maintenance'],
                ['Monthly Break-Even Units', 14, 'CEILING(Fixed Overhead / Contribution Margin)'],
              ],
            },
          ],
        }),
      };
    }

    case 3: {
      return {
        productId,
        fileName,
        contentType,
        buffer: buildValidDocx({
          title: 'IFIOK Professional CV & Cover Letter Kit',
          subtitle: 'ATS-Compatible Multi-Page Career Template Pack · Version 1.0.0 · Support: ifiok82@gmail.com',
          sections: [
            {
              heading: 'Page 1: Single-Column ATS Curriculum Vitae Template',
              paragraphs: [
                '[CANDIDATE FULL NAME] — [City, Country] · [Professional Email] · [Phone Number] · [Portfolio / LinkedIn URL]',
                'PROFESSIONAL SUMMARY: Results-driven [Role Title] with [X]+ years delivering measurable outcomes in [Core Domain 1], [Core Domain 2], and cross-functional project execution. Recognized for translating operational goals into documented, reliable workflows.',
                'CORE COMPETENCIES: Project Delivery | Technical Documentation | Data & Spreadsheet Analysis | Client Advisory | Quality Assurance | Cross-Cultural Communication',
                'PROFESSIONAL EXPERIENCE:',
                '[Organization Name] — [Job Title] ([Month Year] – Present)',
                '• Led [specific initiative or project] across [team size/department], reducing turnaround time by [X]% while maintaining 100% quality compliance.',
                '• Designed and documented standardized operating procedures used by [X] team members to eliminate recurring errors.',
                '• Collaborated directly with stakeholders and technical leads to deliver [milestone] ahead of scheduled deadlines.',
                '[Previous Organization Name] — [Job Title] ([Month Year] – [Month Year])',
                '• Analyzed [process/dataset] covering [scope], identifying efficiency gains worth [quantifiable outcome].',
                '• Prepared executive progress briefings, budget tracking sheets, and post-launch review reports.',
                'EDUCATION & CERTIFICATIONS:',
                '[Degree or Program Name] — [Institution Name] ([Graduation Year])',
                '[Relevant Professional Certificate] — [Issuing Organization, e.g., IFIOK SCHOOL] ([Year])',
              ],
            },
            {
              heading: 'Page 2: High-Impact Action Verbs & Quantified Bullet Matrix',
              paragraphs: [
                'Why ATS Parsers Reject Decorative Templates: Multi-column text boxes, icons, and rating bars often scramble text reading order inside automated recruitment systems. Always keep clear left-aligned section headings and standard bullet points.',
                'The Formula: [Strong Action Verb] + [Specific Scope / Tool / Process] + [Measurable Result or Business Benefit].',
                'Leadership & Operations Verbs: Spearheaded, Coordinated, Standardized, Mentored, Audited, Streamlined, Accelerated, Governed.',
                'Technical & Analytical Verbs: Engineered, Automated, Validated, Refactored, Integrated, Benchmarked, Secured, Deployed.',
                'Growth & Revenue Verbs: Cultivated, Negotiated, Retained, Converted, Expanded, Repositioned, Launched, Resolved.',
                'Weak vs. Strong Example:',
                'Weak: "Responsible for customer emails and keeping records."',
                'Strong: "Resolved 140+ weekly customer inquiries within a 4-hour SLA while restructuring onboarding guides to lower repeat tickets by 28%."',
              ],
            },
            {
              heading: 'Page 3: Structured Cover Letter Template & Interview Checklist',
              paragraphs: [
                'Dear [Hiring Manager Name / Recruitment Committee],',
                'Opening Hook: I am applying for the [Role Title] position at [Organization Name]. Over the past [X] years working in [Domain], I have delivered [most relevant measurable achievement aligning directly with the job brief].',
                'Evidence Paragraph 1 (Technical / Execution Fit): In my recent role at [Current/Past Organization], the team needed to solve [problem matching the job description]. By introducing [specific method/tool], we achieved [verified outcome].',
                'Evidence Paragraph 2 (Collaboration & Ownership): Beyond core execution, I documented repeatable training guides and partnered across engineering, finance, and client teams so projects finished predictably on schedule.',
                'Closing Call to Action: I welcome the opportunity to discuss how my background can contribute immediately to [Organization Name] goals. Thank you for reviewing my application.',
                'Sincerely, [Candidate Full Name] | Contact Support: ifiok82@gmail.com | WhatsApp: +2348033584736',
              ],
            },
          ],
        }),
      };
    }

    case 4:
      return { productId, fileName, contentType, buffer: makeMarketingKitPdf() };
    case 5:
      return { productId, fileName, contentType, buffer: makeMathPracticePdf() };
    case 6:
      return { productId, fileName, contentType, buffer: makeComputerSkillsPdf() };
    case 7:
      return { productId, fileName, contentType, buffer: makeEntrepreneurshipPdf() };
    case 8:
      return { productId, fileName, contentType, buffer: makeWeb3LearningPdf() };

    case 9: {
      const guidePdf = makeWebsiteGuidePdf();
      const htmlCode = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Business Showcase — Verified Services & Digital Catalog</title>
  <meta name="description" content="Accessible, mobile-first business landing page template from IFIOK DIGITAL." />
  <link rel="stylesheet" href="./styles.css" />
</head>
<body>
  <header class="site-header">
    <div class="container nav-row">
      <a href="#top" class="brand">IFIOK Starter</a>
      <nav aria-label="Main Navigation" class="nav-links">
        <a href="#services">Services</a>
        <a href="#catalog">Catalog</a>
        <a href="#contact">Contact</a>
      </nav>
    </div>
  </header>
  <main id="top" class="container">
    <section class="hero">
      <h1>Build Trust With Clear Offers and Fast Mobile Performance</h1>
      <p>Clean semantic HTML5 and CSS variables ready for portfolio, SME, or educational launches.</p>
      <a href="#contact" class="btn-primary">Request Consultation</a>
    </section>
    <section id="services" class="grid">
      <article class="card"><h2>Structured Advisory</h2><p>Transparent scopes, milestones, and documented deliverables.</p></article>
      <article class="card"><h2>Digital Commerce</h2><p>Fast-loading product cards and clear support terms.</p></article>
      <article class="card"><h2>Mobile Accessibility</h2><p>High-contrast typography and comfortable 44px touch targets.</p></article>
    </section>
  </main>
  <footer id="contact" class="site-footer container">
    <p>Contact: ifiok82@gmail.com | WhatsApp: +2348033584736</p>
  </footer>
</body>
</html>`;
      const cssCode = `:root {
  --brand-navy: #0e1a36;
  --brand-gold: #d97706;
  --surface: #ffffff;
  --bg: #f8fafc;
  --ink: #0f172a;
  --muted: #475569;
}
* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: var(--bg); color: var(--ink); line-height: 1.6; }
.container { max-width: 1120px; margin: 0 auto; padding: 0 1.25rem; }
.site-header { background: var(--surface); border-bottom: 1px solid #e2e8f0; }
.nav-row { display: flex; align-items: center; justify-content: space-between; min-height: 64px; }
.brand { font-weight: 800; color: var(--brand-navy); text-decoration: none; }
.nav-links { display: flex; gap: 1.5rem; }
.nav-links a { color: var(--muted); text-decoration: none; font-weight: 600; }
.hero { padding: 4rem 0 2.5rem; }
.btn-primary { display: inline-block; padding: 0.75rem 1.25rem; background: var(--brand-navy); color: #fff; border-radius: 8px; text-decoration: none; font-weight: 700; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 1.25rem; padding-bottom: 3rem; }
.card { background: var(--surface); border: 1px solid #e2e8f0; border-radius: 12px; padding: 1.5rem; }
.site-footer { border-top: 1px solid #e2e8f0; padding: 2rem 1.25rem; font-size: 0.875rem; color: var(--muted); }`;
      const readme = [
        '# IFIOK Website Starter Kit (v1.0.0)',
        'Contents:',
        '- index.html: Accessible semantic HTML5 landing template',
        '- styles.css: Responsive CSS custom properties layout',
        '- Website_Deployment_SEO_Guide.pdf: 3-page deployment, SEO & accessibility manual',
        'Support: ifiok82@gmail.com | WhatsApp: +2348033584736',
      ].join('\n');
      return {
        productId,
        fileName,
        contentType,
        buffer: buildValidZip([
          { name: 'Website_Deployment_SEO_Guide.pdf', data: guidePdf },
          { name: 'index.html', data: htmlCode },
          { name: 'styles.css', data: cssCode },
          { name: 'README.md', data: readme },
        ]),
      };
    }

    case 10: {
      const rubricPdf = makeTeacherRubricPdf();
      const lessonDocx = buildValidDocx({
        title: 'IFIOK SCHOOL — Editable Lesson Plan Template',
        subtitle: 'Backward-Design Classroom Architecture · Aligned to 22-Point Faculty Standard',
        sections: [
          {
            heading: 'Section 1: Lesson Metadata & Measurable Objectives',
            paragraphs: [
              'Subject / Module: [e.g., Mathematics / Web3 Fundamentals] | Grade / Level: [Beginner / Intermediate] | Duration: [60 Minutes]',
              'Measurable Learning Objective 1: By the end of this session, learners will accurately demonstrate [action verb + observable skill].',
              'Measurable Learning Objective 2: Learners will diagnose and correct [common misconception] using the worked rubric.',
              'Accessibility & Multilingual Accommodations: Key vocabulary translated or glossed clearly; readable high-contrast handouts provided.',
            ],
          },
          {
            heading: 'Section 2: Timed Instructional Flow (60 Minutes)',
            paragraphs: [
              '00–08 min | Activation & Warm-Up Prompt: Connect today concept to real daily experience with 2 quick check-in questions.',
              '08–25 min | Direct Guided Instruction: Walk through core principle with 2 fully worked examples on board/slides.',
              '25–42 min | Guided Collaborative Practice: Learners work in pairs on 3 progressive problems while teacher checks misconceptions.',
              '42–55 min | Independent Mastery Check: Short 3-question exit assessment verifying individual comprehension.',
              '55–60 min | Recap & Preview: Summarize key takeaway and assign targeted 15-minute review exercise.',
            ],
          },
          {
            heading: 'Section 3: Safeguarding & Faculty Reflection Notes',
            paragraphs: [
              'Verify learner privacy boundaries before collecting group work or digital uploads.',
              'Post-Lesson Reflection: Which concept caused the highest friction today, and what follow-up scaffold will address it next class?',
              'IFIOK SCHOOL Support: ifiok82@gmail.com | WhatsApp: +2348033584736',
            ],
          },
        ],
      });
      const gradebookXlsx = buildValidXlsx({
        sheets: [
          {
            name: 'Term_Gradebook',
            rows: [
              ['Learner_ID', 'Cohort', 'Attendance_Pct', 'Homework_30', 'Midterm_30', 'Final_40', 'Total_100', 'Status'],
              ['STU-001', 'Cohort A', 96, 27, 26, 36, 89, 'Honors Pass'],
              ['STU-002', 'Cohort A', 92, 25, 24, 33, 82, 'Pass'],
              ['STU-003', 'Cohort B', 88, 23, 21, 30, 74, 'Pass'],
              ['STU-004', 'Cohort B', 84, 19, 18, 25, 62, 'Needs Coaching'],
            ],
          },
          {
            name: 'Attendance_Log',
            rows: [
              ['Session_Date', 'Module_Topic', 'Present_Count', 'Absent_Count', 'Instructor_Note'],
              ['2026-11-03', 'Module 1 Foundations', 28, 2, 'Shared summary notes with absent learners'],
              ['2026-11-10', 'Module 2 Applied Practice', 29, 1, 'Completed formative exit check'],
              ['2026-11-17', 'Module 3 Assessment Prep', 30, 0, 'Full attendance achieved'],
            ],
          },
        ],
      });
      return {
        productId,
        fileName,
        contentType,
        buffer: buildValidZip([
          { name: 'Grading_Rubric_and_Safeguarding_Guide.pdf', data: rubricPdf },
          { name: 'Editable_Lesson_Plan_Template.docx', data: lessonDocx },
          { name: 'Classroom_Gradebook_Attendance.xlsx', data: gradebookXlsx },
        ]),
      };
    }

    default:
      return null;
  }
}

export function ensurePublicDownloadsExist(): GeneratedProductAsset[] {
  if (!fs.existsSync(PUBLIC_DOWNLOADS_DIR)) {
    fs.mkdirSync(PUBLIC_DOWNLOADS_DIR, { recursive: true });
  }
  const generated: GeneratedProductAsset[] = [];
  for (const product of SEED_MARKET_LISTINGS) {
    const asset = buildProductAssetBuffer(product.id);
    if (!asset) continue;
    const safeFileName = path.basename(asset.fileName);
    const resolvedPath = path.resolve(PUBLIC_DOWNLOADS_DIR, safeFileName);
    if (!resolvedPath.startsWith(PUBLIC_DOWNLOADS_DIR + path.sep)) {
      throw new Error(`Invalid download target path for product ${product.id}`);
    }
    fs.writeFileSync(resolvedPath, asset.buffer);
    generated.push(asset);
  }
  return generated;
}

export function readLockedProductDownload(productId: number): GeneratedProductAsset | null {
  const product = SEED_MARKET_LISTINGS.find((p) => p.id === productId);
  if (!product) return null;
  const safeFileName = path.basename(product.file_original_name || `IFIOK_Product_${product.id}.pdf`);
  const resolvedPath = path.resolve(PUBLIC_DOWNLOADS_DIR, safeFileName);
  if (!resolvedPath.startsWith(PUBLIC_DOWNLOADS_DIR + path.sep)) {
    return null;
  }
  if (fs.existsSync(resolvedPath)) {
    return {
      productId: product.id,
      fileName: safeFileName,
      contentType: getContentTypeForFilename(safeFileName),
      buffer: fs.readFileSync(resolvedPath),
    };
  }
  return buildProductAssetBuffer(productId);
}
