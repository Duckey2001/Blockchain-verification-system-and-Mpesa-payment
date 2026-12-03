import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { spawn } from 'child_process';
import multer from 'multer';

export interface OCRResult {
  data: Record<string, any>;
  hash: string;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB max
});

/**
 * Save uploaded file temporarily
 */
export async function saveTempUpload(file: Express.Multer.File): Promise<string> {
  const ext = path.extname(file.originalname || '') || '.pdf';
  const tempName = `cert-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
  const tempPath = path.join(__dirname, tempName);
  await fs.promises.writeFile(tempPath, file.buffer);
  return tempPath;
}

/**
 * Compute SHA256 hash of a buffer
 */
export function sha256Hex(buf: Buffer): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

/**
 * Generate a certificate ID
 */
export function makeCertId(prefix = 'CERT'): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp =
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-` +
    `${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  const rand = crypto.randomBytes(3).toString('hex');
  return `${prefix}-${stamp}-${rand}`;
}

/**
 * Run the OCR Python script to extract text from PDF
 */
export function runPythonOcr(filePath: string): Promise<OCRResult> {
  return new Promise((resolve, reject) => {
    const scriptPath = path.join(__dirname, '../parse_cert.py');

    const py = spawn('/home/chris/Blockchain-Project/ocr-env/bin/python3', [scriptPath, filePath], {
      env: {
        ...process.env,
        PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK: 'True',
        PYTHONWARNINGS: 'ignore',
        GLOG_minloglevel: '3',
      },
    });

    let stdout = '';
    let stderr = '';

    py.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    py.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    py.on('close', (code) => {
      if (code !== 0) {
        return reject(new Error(`Python exited with code ${code}. ${stderr}`));
      }

      const trimmed = stdout.trim();
      const start = trimmed.indexOf('{');
      const end = trimmed.lastIndexOf('}');

      // if (start === -1 || end === -1) {
      //   return reject(new Error(`No JSON found in Python output. stdout: ${stdout}`));
      // }
      console.log("PYTHON RAW OUTPUT:", stdout);

      const jsonText = trimmed.slice(start, end + 1);

      try {
        const parsed = JSON.parse(jsonText);
        if (parsed.error) return reject(new Error(parsed.error));
        resolve({
          data: parsed.fields || parsed.data || {},
          hash: parsed.hash || parsed.fieldsHash || '',
        });
      } catch (err) {
        reject(new Error(`Failed to parse Python JSON. stdout: ${stdout}. stderr: ${stderr}`));
      }
    });

    py.on('error', (err) => reject(err));
  });
}

export { upload };