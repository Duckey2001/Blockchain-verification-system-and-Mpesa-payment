import { Request, Response, Express } from 'express';
import multer from 'multer';
import fs from 'fs';
import { getContract, org1, org2 } from '../services/fabricService';
import {
  runPythonOcr,
  saveTempUpload,
  makeCertId,
} from '../services/ocrService';

import {
  saveFullOffchain,
  getOffchainById,
  getOffchainByHash,
} from '../models/certificateModels';
import axios from "axios";
import pool from "../config/database"; // (if not already imported)

//import { File as MulterFile } from 'multer';
export class CertificateController {
  // ========== ISSUE PDF (MULTIPLE FILES) ==========
  static async issuePdf(req: Request, res: Response) {
    console.log("🔥 issuePdf HIT");
    if (!req.files || !(req.files instanceof Array) || req.files.length === 0) {
      return res.status(400).json({ error: 'At least one file is required' });
    }

    const results: any[] = [];

    for (const file of req.files as Express.Multer.File[]) {
      let tempPath: string | null = null;

      try {
        tempPath = await saveTempUpload(file);

        const ocrResult = await runPythonOcr(tempPath);
        const data = ocrResult.data;
        const hash = ocrResult.hash;
        const id = makeCertId('CERT');

        // Dynamically select org based on user
        const mspId = (req.user as any)?.mspId || 'Org1MSP';
        const org = mspId === 'Org2MSP' ? org2 : org1;

        const contract = await getContract(org);
        const onchain = await contract.submitTransaction(
          'IssueCertificateMinimal',
          'ECOL',
          hash
        );

        const offchain = await saveFullOffchain({
          id,
          hash,
          issuerCode: 'ECOL',
          examType: data.examType || 'LGCSE',
          examSession: data.session || data.examSession || '',
          candidateNumber: data.candidateNumber || '',
          certificateNumber: data.certificateNumber || id,
          "fullName": data.fullName || '',
          dateOfBirth: data.dateOfBirth || '',
          dateOfIssue: data.dateOfIssue || new Date().toISOString(),
          resultsJson: Array.isArray(data.results) ? data.results : [],
        });

        results.push({
          success: true,
          id,
          hash,
          issuerCode: 'ECOL',
          file: { name: file.originalname, size: file.size },
          extracted: data,
          offchain,
          onchain: onchain.toString(),
        });
      } catch (err: any) {
        console.error('ISSUE-PDF ERROR:', err);
        results.push({
          success: false,
          file: { name: file.originalname, size: file.size },
          error: err.message || String(err),
        });
      } finally {
        if (tempPath) await fs.promises.unlink(tempPath).catch(() => {});
      }
    }

    res.json({ certificates: results });
  }

  // ========== EXTRACT ONLY ==========
  static async extractCert(req: Request, res: Response) {
    let tempPath: string | null = null;

    try {
      if (!req.file) return res.status(400).json({ error: 'file is required' });

      tempPath = await saveTempUpload(req.file);
      const ocrResult = await runPythonOcr(tempPath);

      res.json({
        success: true,
        file: { name: req.file.originalname, size: req.file.size },
        extracted: ocrResult.data,
        hash: ocrResult.hash,
      });
    } catch (err: any) {
      console.error('EXTRACT-CERT ERROR:', err);
      res.status(500).json({ error: err.message || String(err) });
    } finally {
      if (tempPath) await fs.promises.unlink(tempPath).catch(() => {});
    }
  }

  // ========== EXTRACT AND ISSUE (MULTIPLE FILES) ==========
  static async extractAndIssue(req: Request, res: Response) {
    if (!req.files || !(req.files instanceof Array) || req.files.length === 0) {
      return res.status(400).json({ error: 'At least one file is required' });
    }

    const results: any[] = [];

    for (const file of req.files as Express.Multer.File[]) {
      let tempPath: string | null = null;

      try {
        tempPath = await saveTempUpload(file);
        const ocrResult = await runPythonOcr(tempPath);

        const data = ocrResult.data;
        const hash = ocrResult.hash;
        const id = makeCertId('CERT');

        const mspId = (req.user as any)?.mspId || 'Org1MSP';
        const org = mspId === 'Org2MSP' ? org2 : org1;

        const contract = await getContract(org);
        const onchain = await contract.submitTransaction(
          'IssueCertificateMinimal',
          'ECOL',
          hash
        );

        const offchain = await saveFullOffchain({
          id,
          hash,
          issuerCode: 'ECOL',
          examType: data.examType || 'LGCSE',
          examSession: data.session || data.examSession || '',
          candidateNumber: data.candidateNumber || '',
          certificateNumber: data.certificateNumber || id,
          fullName: data.fullName || '',
          dateOfBirth: data.dateOfBirth || '',
          dateOfIssue: data.dateOfIssue || new Date().toISOString(),
          resultsJson: Array.isArray(data.results) ? data.results : [],
        });

        results.push({
          success: true,
          id,
          hash,
          issuerCode: 'ECOL',
          extracted: data,
          offchain,
          onchain: onchain.toString(),
          file: { name: file.originalname, size: file.size },
        });
      } catch (err: any) {
        console.error('EXTRACT-AND-ISSUE ERROR:', err);
        results.push({
          success: false,
          file: { name: file.originalname, size: file.size },
          error: err.message || String(err),
        });
      } finally {
        if (tempPath) await fs.promises.unlink(tempPath).catch(() => {});
      }
    }

    res.json({ certificates: results });
  }


  
  // ========== VERIFY CERTIFICATE ==========
  static async verifyCertificatePdf(req: Request, res: Response) {
  let tempPath: string | null = null;

  try {
    if (!req.file) {
      return res.status(400).json({
        valid: false,
        message: "No file uploaded"
      });
    }

    tempPath = await saveTempUpload(req.file);

    const ocrResult = await runPythonOcr(tempPath);
    const data = ocrResult.data;
    const hash = ocrResult.hash;

    console.log("OCR HASH:", hash);

    if (!hash) {
      return res.status(400).json({
        valid: false,
        message: "Failed to compute hash"
      });
    }

    const conversationId = Date.now().toString();

    await pool.query(
      `INSERT INTO pending_verifications (hash, file_name, status, "conversation_id")
      VALUES ($1, $2, $3, $4)`,
      [
        hash,
        req.file.originalname,
        "PENDING_PAYMENT",
        conversationId
      ]
    );

    // Trigger M-Pesa payment ONLY
    const paymentResponse = await axios.post("http://localhost:6000/pay", {
      phone: "26657462748",
      amount: 1,
      item: "Certificate Verification",
      conversationId
    });

    // IMPORTANT: STOP HERE
    return res.status(200).json({
      success: true,
      message: "Payment initiated. Complete payment to continue verification.",
      hash,
      conversationId,
      status: "PENDING_PAYMENT",
      payment: paymentResponse.data
    });

  } catch (err: any) {
    console.error("VERIFY-PDF ERROR:", err);
    return res.status(500).json({
      valid: false,
      message: "Verification failed",
      error: err.message || String(err)
    });
  } finally {
    if (tempPath) {
      await fs.promises.unlink(tempPath).catch(() => {});
    }
  }
}

  // ========== VERIFY MULTIPLE PDFs (ONE PAYMENT FOR MANY CERTIFICATES) ==========
  static async verifyMultiplePdf(req: Request, res: Response) {
    if (!req.files || !(req.files instanceof Array) || req.files.length === 0) {
      return res.status(400).json({ error: 'At least one file is required' });
    }

    const conversationId = Date.now().toString();
    const hashes: string[] = [];

    try {
      for (const file of req.files as Express.Multer.File[]) {
        const tempPath = await saveTempUpload(file);
        try {
          const ocrResult = await runPythonOcr(tempPath);
          const hash = ocrResult.hash;
          hashes.push(hash);

          await pool.query(
            `INSERT INTO pending_verifications (hash, file_name, status, "conversation_id") VALUES ($1,$2,$3,$4)`,
            [hash, file.originalname, 'PENDING_PAYMENT', conversationId]
          );
        } finally {
          await fs.promises.unlink(tempPath).catch(() => {});
        }
      }

      // Trigger single payment for all certificates
      const paymentResponse = await axios.post('http://localhost:6000/pay', {
        phone: req.body.phone || '26657462748',
        amount: req.body.amount || 1,
        item: 'Certificates Verification (multiple)',
        conversationId
      });

      return res.json({
        success: true,
        message: 'Payment initiated for multiple certificates',
        conversationId,
        hashes,
        payment: paymentResponse.data
      });
    } catch (err: any) {
      console.error('VERIFY-MULTIPLE ERROR:', err);
      return res.status(500).json({ error: err.message || String(err) });
    }
  }

static async verifyByHash(req: Request, res: Response) {
  try {
    const hashParam = req.params.hash;
    const hash = Array.isArray(hashParam) ? hashParam[0] : hashParam;

    if (!hash) {
      return res.status(400).json({
        valid: false,
        message: "Hash is required"
      });
    }

        // 🔥 NEW: Check payment status first
    const pending = await pool.query(
      `SELECT * FROM pending_verifications WHERE hash = $1 ORDER BY id DESC LIMIT 1`,
      [hash]
    );

    if (pending.rows.length === 0) {
      return res.json({
        valid: false,
        message: "No verification request found"
      });
    }

    const record = pending.rows[0];

    // 🚫 BLOCK if not paid
    if (record.status === "PENDING_PAYMENT") {
      return res.json({
        pending: true,
        message: "Waiting for payment confirmation"
      });
    }

    // ✅ If already verified, return stored result (no blockchain call again)
    if (record.status === "VERIFIED" || record.status === "INVALID") {
      return res.json({
        valid: record.status === "VERIFIED",
        message: record.status === "VERIFIED"
          ? "Certificate is valid"
          : "Certificate is invalid",
        hash
      });
    }


    console.log("🔍 Verifying hash:", hash);

    const mspId = (req.user as any)?.mspId || 'Org2MSP';
    const org = mspId === 'Org1MSP' ? org1 : org2;

    const contract = await getContract(org);

    const resultBuffer = await contract.evaluateTransaction(
      "VerifyCertificate",
      hash
    );

    let txt = resultBuffer.toString().trim();
    let result;

    try {
      if (txt.startsWith("{") || txt.startsWith("[")) {
        result = JSON.parse(txt);
      } else if (/^\d+(,\d+)+$/.test(txt)) {
        const buf = Buffer.from(txt.split(',').map(n => parseInt(n, 10)));
        result = JSON.parse(buf.toString('utf8').trim());
      } else {
        result = { valid: false, reason: txt };
      }
    } catch (err) {
      throw new Error("Invalid response from blockchain");
    }

    res.json({
      valid: result.valid,
      message: result.valid
        ? "Certificate is valid"
        : result.reason || "Certificate invalid",
      hash
    });

  } catch (err: any) {
    console.error("VERIFY HASH ERROR:", err);
    res.status(500).json({
      valid: false,
      message: "Verification failed",
      error: err.message || String(err)
    });
  }
}
static async completeVerification(req: Request, res: Response) {
  try {
    console.log("🔥 COMPLETE VERIFICATION HIT");

    // Accept either single hash OR conversationId for batch verification
    const { hash, conversationId } = req.body;

    if (!hash && !conversationId) {
      return res.status(400).json({ error: 'Hash or conversationId required' });
    }

    const itemsToVerify: { hash: string }[] = [];

    if (conversationId) {
      const { rows } = await pool.query(
        `SELECT * FROM pending_verifications WHERE "conversation_id" = $1 AND status != 'VERIFIED'`,
        [conversationId]
      );
      for (const r of rows) itemsToVerify.push({ hash: r.hash });
    } else if (hash) {
      itemsToVerify.push({ hash });
    }

    if (itemsToVerify.length === 0) {
      return res.json({ success: true, result: [], message: 'Nothing to verify' });
    }

    const results: any[] = [];

    for (const item of itemsToVerify) {
      try {
        const contract = await getContract(org1);
        const resultBuffer = await contract.evaluateTransaction('VerifyCertificate', item.hash);
        let txt = resultBuffer.toString().trim();
        let parsed;
        try {
          if (txt.startsWith('{') || txt.startsWith('[')) parsed = JSON.parse(txt);
          else if (/^\d+(,\d+)+$/.test(txt)) parsed = JSON.parse(Buffer.from(txt.split(',').map(n => parseInt(n,10))).toString('utf8'));
          else parsed = { valid: false, reason: txt };
        } catch (e) {
          parsed = { valid: false, reason: 'Failed to parse blockchain response' };
        }

        // update pending_verifications status
        await pool.query(`UPDATE pending_verifications SET status=$1 WHERE hash=$2`, [parsed.valid ? 'VERIFIED' : 'INVALID', item.hash]);

        results.push({ hash: item.hash, result: parsed });
      } catch (err: any) {
        results.push({ hash: item.hash, error: err.message || String(err) });
      }
    }

    return res.json({ success: true, result: results });

  } catch (err: any) {

    console.error("COMPLETE VERIFY ERROR:", err);

    return res.status(500).json({
      error: err.message
    });

  }
}

}
