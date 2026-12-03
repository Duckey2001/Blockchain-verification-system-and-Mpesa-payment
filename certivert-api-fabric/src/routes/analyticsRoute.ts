import { Router } from 'express';
import { AuthMiddleware } from '../middleware/authMiddleware';
import { AnalyticsController } from '../controllers/analyticsController';

const router = Router();
console.log("📊 Analytics routes loaded");
// ====================
// DASHBOARD METRICS
// ====================
router.get('/counts', AuthMiddleware.verifyToken, AnalyticsController.getCounts);
router.get('/summary', AuthMiddleware.verifyToken, AnalyticsController.getAnalyticsSummary);

// ====================
// TRENDS
// ====================
router.get('/trends', AuthMiddleware.verifyToken, AnalyticsController.getAnalyticsTrends);
router.get('/weekly-trends', AuthMiddleware.verifyToken, AnalyticsController.getEcolTrends);

// ====================
// INSTITUTION INSIGHTS
// ====================
router.get('/top-institutions', AuthMiddleware.verifyToken, AnalyticsController.getTopInstitutions);

// ====================
// ECOL DASHBOARD
// ====================
router.get('/ecol/stats', AuthMiddleware.verifyToken, AnalyticsController.getEcolStats);
router.get('/ecol/history', AuthMiddleware.verifyToken, AnalyticsController.getEcolHistory);
router.get('/ecol/trends', AuthMiddleware.verifyToken, AnalyticsController.getEcolTrends);
//router.get('/ecol/certificate/:id', AuthMiddleware.verifyToken, AnalyticsController.getCertificateById);

// ====================
// ACTIVITY
// ====================
router.get('/activity', AuthMiddleware.verifyToken, AnalyticsController.getActivityLog);

export const analyticsRouter = router;