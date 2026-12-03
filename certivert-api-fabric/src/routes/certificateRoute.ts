import { Router } from 'express';
import { CertificateController } from '../controllers/certificateController';
import { AuthMiddleware } from '../middleware/authMiddleware';
import { upload } from '../services/ocrService';

const router = Router();

// =========================
// CERTIFICATE ISSUANCE
// =========================

// Issue certificate with raw data (if you implement a raw version later)
router.post(
  '/issue',
  AuthMiddleware.verifyToken,
  CertificateController.issuePdf
);

// Issue certificate via PDF upload
router.post(
  '/issue-pdf',
  AuthMiddleware.verifyToken,
  upload.array('certificates'),
  CertificateController.issuePdf
);


// Extract certificate data only (OCR)
router.post(
  '/extract-cert',
  AuthMiddleware.verifyToken,
  upload.single('file'),
  CertificateController.extractCert
);

// Extract + Issue (OCR + Fabric)
router.post(
  '/extract-and-issue',
  AuthMiddleware.verifyToken,
  upload.single('file'),
  CertificateController.extractAndIssue
);

// =========================
// CERTIFICATE VERIFICATION
// =========================

// Verify certificate on-chain by ID + hash
router.get(
  '/verify/:hash',
  AuthMiddleware.verifyToken,
  CertificateController.verifyByHash
);

// Verify uploaded PDF (if implemented)
router.post(
  '/verify-pdf',
  AuthMiddleware.verifyToken,
  upload.single('file'),
  CertificateController.verifyCertificatePdf
);

router.post(
  "/complete-verification",
  CertificateController.completeVerification
);

// Verify multiple uploaded PDFs under one payment (creates one conversationId)
router.post(
  '/verify-multiple',
  AuthMiddleware.verifyToken,
  upload.array('files'),
  CertificateController.verifyMultiplePdf
);
// =========================
// ALLOWLIST & REVOKE (optional)
// =========================

// Add allowed university MSPs (if implemented)
// router.post(
//   '/allowlist',
//   AuthMiddleware.verifyToken,
//   CertificateController.addAllowlist
// );

// Revoke certificate (if implemented)
// router.post(
//   '/revoke',
//   AuthMiddleware.verifyToken,
//   CertificateController.revokeCertificate
// );

// Get off-chain certificate by ID (if implemented)
// router.get(
//   '/certificates/:id',
//   AuthMiddleware.verifyToken,
//   CertificateController.getOffchainCertificate
// );

export const certificateRouter = router;