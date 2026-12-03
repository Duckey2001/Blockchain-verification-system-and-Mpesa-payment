import { Router } from 'express';
import { AuthMiddleware } from '../middleware/authMiddleware';
import { AdminController } from '../controllers/adminController';
import { AnalyticsController } from '../controllers/analyticsController';

const router = Router();

// ====================
// USER MANAGEMENT
// ====================
router.get('/pending/institutions', AuthMiddleware.verifyToken, AdminController.getPendingInstitutions);
router.get('/pending/admins', AuthMiddleware.verifyToken, AdminController.getPendingAdmins);
router.get('/pending/ecol', AuthMiddleware.verifyToken, AdminController.getPendingEcolUsers);

router.get('/institutions', AuthMiddleware.verifyToken, AdminController.getAllInstitutions);
router.get('/admins', AuthMiddleware.verifyToken, AdminController.getAllAdmins);
router.get('/ecol', AuthMiddleware.verifyToken, AdminController.getAllEcolUsers);
router.get('/counts', AuthMiddleware.verifyToken, AdminController.getCounts);
router.get('/activity', AuthMiddleware.verifyToken, AnalyticsController.getActivityLog);

// ====================
// APPROVAL ACTIONS
// ====================
router.put('/approve/institution/:id', AuthMiddleware.verifyToken, AdminController.approveInstitution);
router.put('/reject/institution/:id', AuthMiddleware.verifyToken, AdminController.rejectInstitution);

router.put('/approve/admin/:id', AuthMiddleware.verifyToken, AdminController.approveAdmin);
router.put('/reject/admin/:id', AuthMiddleware.verifyToken, AdminController.rejectAdmin);

router.put('/approve/user/:id', AuthMiddleware.verifyToken, AdminController.approveUser);
router.put('/reject/user/:id', AuthMiddleware.verifyToken, AdminController.rejectUser);

export const adminRouter = router;