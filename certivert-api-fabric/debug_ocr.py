import paddleocr
import re
from paddleocr import PaddleOCR

# Initialize PaddleOCR
ocr = PaddleOCR(use_angle_cls=True, lang='en')

# Run OCR on the image
image_path = 'Sample Black and White.jpeg'
result = ocr.ocr(image_path, cls=True)

# Extract all text lines
lines = []
for line in result[0]:
    text = line[1][0].strip()
    if text:
        lines.append(text)

print("Raw OCR Output:")
for line in lines:
    print(line)

print("\n" + "="*50 + "\n")

# Join all text for easier searching
full_text = ' '.join(lines)

# ── Helper parsers ──────────────────────────────────────────────────────────

def find_line_after_keyword(keyword, lines):
    """Return the line immediately after the one containing keyword."""
    kw = keyword.lower()
    for i, line in enumerate(lines):
        if kw in line.lower() and i + 1 < len(lines):
            return lines[i + 1].strip()
    return None

def extract_inline(pattern, text, group=1):
    m = re.search(pattern, text, re.IGNORECASE)
    return m.group(group).strip() if m else None

# ── 1. Exam Type ────────────────────────────────────────────────────────────
exam_type = None
for line in lines:
    if 'CERTIFICATE' in line.upper() and ('SECONDARY' in line.upper() or 'GENERAL' in line.upper()):
        exam_type = line.strip()
        break

# ── 2. Full Name ─────────────────────────────────────────────────────────────
full_name = extract_inline(r'NAME[:\s]+([A-Z\s]+)', full_text)

# ── 3. Date of Birth ─────────────────────────────────────────────────────────
date_of_birth = extract_inline(
    r'DATE\s+OF\s+BIRTH[:\s]+(\d{1,2}\s+\w+\s+\d{4})', full_text
)

# ── 4. Candidate Number ───────────────────────────────────────────────────────
candidate_number = extract_inline(
    r'Candidate\s+No[:\s]+([A-Z0-9/]+)', full_text
)

# ── 5. Centre Name ────────────────────────────────────────────────────────────
centre_name = None
for i, line in enumerate(lines):
    if line.strip().upper() in ('AT', 'AT:') or re.match(r'^at$', line.strip(), re.IGNORECASE):
        if i + 1 < len(lines):
            centre_name = lines[i + 1].strip()
            break
if not centre_name:
    centre_name = extract_inline(r'\bat\b\s+([A-Z\s]+(?:HIGH|SCHOOL|COLLEGE)[A-Z\s]*)', full_text)

# ── 6. Session ────────────────────────────────────────────────────────────────
session = extract_inline(
    r'((?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4})',
    full_text
)

# ── 7. Results ────────────────────────────────────────────────────────────────
results = {}
grade_pattern = re.compile(r'([A-Z][A-Z\s]+?)\s+([A-E]\([a-e]\))\s*$')
# Known subjects to help anchor detection
known_subjects = [
    'PHYSICAL SCIENCE', 'SESOTHO', 'ENGLISH LANGUAGE', 'MATHEMATICS',
    'DEVELOPMENT STUDIES', 'ACCOUNTING', 'RELIGIOUS STUDIES',
    'BIOLOGY', 'CHEMISTRY', 'PHYSICS', 'GEOGRAPHY', 'HISTORY',
    'AGRICULTURE', 'COMMERCE', 'ECONOMICS', 'FRENCH', 'ZULU'
]

for line in lines:
    # Try inline subject + grade on same line
    m = grade_pattern.match(line.strip())
    if m:
        subject = m.group(1).strip()
        grade   = m.group(2).strip()
        results[subject] = grade
        continue

    # Try matching known subjects with grade anywhere on the line
    upper = line.upper()
    for subj in known_subjects:
        if subj in upper:
            gm = re.search(r'([A-E]\([a-e]\))', line)
            if gm:
                results[subj] = gm.group(1)
            break

# ── 8. Certificate Number ─────────────────────────────────────────────────────
certificate_number = extract_inline(
    r'Certificate\s+Number[:\s]+([A-Z0-9]+)', full_text
)

# ── 9. Date of Issue ──────────────────────────────────────────────────────────
date_of_issue = extract_inline(
    r'Date\s+Of\s+Issue[:\s]+(\d{1,2}(?:st|nd|rd|th)?\s+\w+\s+\d{4})', full_text
)

# ── Output ────────────────────────────────────────────────────────────────────
extracted_data = {
    "exam_type":          exam_type,
    "full_name":          full_name,
    "date_of_birth":      date_of_birth,
    "candidate_number":   candidate_number,
    "centre_name":        centre_name,
    "session":            session,
    "results":            results,
    "certificate_number": certificate_number,
    "date_of_issue":      date_of_issue,
}

print("Extracted Certificate Data:")
print("="*50)
for key, value in extracted_data.items():
    if key == "results":
        print(f"results:")
        for subject, grade in value.items():
            print(f"    {subject}: {grade}")
    else:
        print(f"{key}: {value}")