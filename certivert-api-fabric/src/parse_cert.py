import sys
import json
import hashlib
import logging
import warnings
import os
import re

warnings.filterwarnings("ignore")
os.environ["PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK"] = "True"
os.environ["GLOG_minloglevel"] = "3"
os.environ["PYTHONWARNINGS"] = "ignore"

from paddleocr import PaddleOCR

logging.getLogger().setLevel(logging.ERROR)
logging.getLogger("ppocr").setLevel(logging.ERROR)

if len(sys.argv) < 2:
    print(json.dumps({"error": "Usage: python3 parse_cert.py <file_path>"}))
    sys.exit(1)

file_path = sys.argv[1]

NOISE_PATTERNS = re.compile(
    r"^(COMMITMENT TO STANDARDS|OPPORTUNITIES|&|INATIONS COUNCL|"
    r"NS COUNCA|UNCHL|OFLE|GOTH|LOFLE|Ecor|Ra|Os|COL|THO|XAM|"
    r"DO|CO|DF|NS|ES|OF|is|to|fv|nn|[a-zA-Z]{1,2}|\d{1,2})$"
)

def is_noise(line):
    return bool(NOISE_PATTERNS.match(line.strip()))

def is_grade(line):
    return bool(re.match(r"^[A-Ga-g]\([A-Ga-g]\)$", line.strip()))

def clean_lines(lines):
    return [l.strip() for l in lines if l.strip() and not is_noise(l.strip())]

def extract_certificate_fields(lines):
    data = {
        "examType": None,
        "fullName": None,
        "dateOfBirth": None,
        "candidateNumber": None,
        "certificateNumber": None,
        "dateOfIssue": None,
        "centreName": None,
        "session": None,
        "results": []
    }

    raw = [l.strip() for l in lines]

    # --- Exam Type ---
    text_upper = " ".join(raw).upper()

    if (
        "LESOTHO" in text_upper and
        "CERTIFICATE" in text_upper and
        "SECONDARY" in text_upper
    ):
        data["examType"] = "LESOTHO GENERAL CERTIFICATE OF SECONDARY EDUCATION"

    # --- Centre Name ---
    for i, line in enumerate(raw):
        if line.lower() == "at":
            centre_parts = []
            for j in range(i + 1, min(i + 4, len(raw))):
                if raw[j].lower() == "in":
                    break
                if not is_noise(raw[j]):
                    centre_parts.append(raw[j])
            if centre_parts:
                data["centreName"] = " ".join(centre_parts)

            for j in range(i + 1, min(i + 6, len(raw))):
                if raw[j].lower() == "in":
                    if j + 1 < len(raw):
                        data["session"] = raw[j + 1].strip()
                    break
            break

    # --- Full Name ---
    for i, line in enumerate(raw):
        if re.match(r"^NAME[:\s]*$", line, re.IGNORECASE):
            for j in range(i + 1, min(i + 3, len(raw))):
                if raw[j] and not is_noise(raw[j]):
                    data["fullName"] = raw[j]
                    break
            break

        name_match = re.match(r"^NAME[:\s]+(.+)$", line, re.IGNORECASE)
        if name_match:
            data["fullName"] = name_match.group(1).strip()
            break

    # --- Date of Birth ---
    for i, line in enumerate(raw):
        dob_match = re.search(r"BIRTH[:\s]+(.*)", line, re.IGNORECASE)
        if dob_match:
            dob_val = dob_match.group(1).strip()
            if dob_val:
                data["dateOfBirth"] = dob_val
            else:
                if i + 1 < len(raw):
                    data["dateOfBirth"] = raw[i + 1].strip()
            break

    # --- Bottom fields ---
    for line in raw:
        m = re.search(r"Candidate\s*No[:\s]*([\w/]+)", line, re.IGNORECASE)
        if m:
            data["candidateNumber"] = m.group(1).strip()

        m = re.search(r"Certificate\s*Number[:\s]*([\w]+)", line, re.IGNORECASE)
        if m:
            data["certificateNumber"] = m.group(1).strip()

        m = re.search(r"Date\s*Of\s*Issue[:\s]*(.*)", line, re.IGNORECASE)
        if m:
            data["dateOfIssue"] = m.group(1).strip()

    # --- Results (REMOVED qualification) ---
    subject_idx = None
    for i, line in enumerate(raw):
        if re.match(r"^SUBJECT\s*$", line, re.IGNORECASE):
            subject_idx = i
            break

    if subject_idx is not None:
        i = subject_idx + 1

        if i < len(raw) and raw[i].upper() == "RESULT":
            i += 1

        pending_subject = None

        while i < len(raw):
            line = raw[i]

            if re.search(r"number of subjects|Candidate\s*No|Certificate\s*Number|Date\s*Of\s*Issue", line, re.IGNORECASE):
                break

            if is_noise(line):
                i += 1
                continue

            if is_grade(line):
                if pending_subject:
                    data["results"].append({
                        "subject": pending_subject,
                        "grade": line.upper()
                    })
                    pending_subject = None
                i += 1
            else:
                pending_subject = line
                i += 1

    return data


def extract_statement_fields(lines):
    raw = [l.strip() for l in lines]

    def find_value_by_label(label, offset=1):
        for i, line in enumerate(raw):
            if line.lower() == label.lower():
                pos = i + offset
                if pos < len(raw):
                    return raw[pos]
        return None

    data = {
        "examType": None,
        "fullName": find_value_by_label("Candidate Name", 3),
        "dateOfBirth": find_value_by_label("Date of Birth", 3),
        "candidateNumber": find_value_by_label("Centre/Candidate Number", 3),
        "certificateNumber": None,
        "dateOfIssue": None,
        "centreName": find_value_by_label("Centre Name", 2),
        "session": find_value_by_label("Session", 2),
        "results": []
    }

    i = 0
    while i < len(raw) - 3:
        qual = raw[i].upper()
        if qual == "LOCSE":
            qual = "LGCSE"

        syllabus_code = raw[i + 1]
        subject = raw[i + 2]
        grade = raw[i + 3]

        if qual in ("LGCSE", "IGCSE") and syllabus_code.isdigit() and "(" in grade and ")" in grade:
            data["results"].append({
                "subject": subject,
                "grade": grade
            })
            i += 4
        else:
            i += 1

    return data


try:
    ocr = PaddleOCR(
        use_doc_orientation_classify=False,
        use_doc_unwarping=False,
        use_textline_orientation=False,
        lang="en"
    )

    result = ocr.predict(file_path)
    lines = []
    for page in result:
        lines.extend(page.get("rec_texts", []))

    doc_text = " ".join(lines).lower()
    if "candidate named below" in doc_text or "this is to certify" in doc_text:
        data = extract_certificate_fields(lines)
    else:
        data = extract_statement_fields(lines)

    canonical = json.dumps(data, sort_keys=True, separators=(",", ":"))
    hash_value = hashlib.sha256(canonical.encode("utf-8")).hexdigest()

    output = {
        "data": data,
        "hash": hash_value
    }

    print(json.dumps(output, ensure_ascii=False, indent=2))

except Exception as e:
    print(json.dumps({"error": str(e)}))
    sys.exit(1)