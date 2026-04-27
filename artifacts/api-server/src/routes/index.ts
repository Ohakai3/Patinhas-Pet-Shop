import { Router, type IRouter } from "express";
import healthRouter from "./health";
import servicesRouter from "./services";
import bookingsRouter from "./bookings";
import revenueRouter from "./revenue";
import settingsRouter from "./settings";
import storageRouter from "./storage";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(adminRouter);
router.use(servicesRouter);
router.use(bookingsRouter);
router.use(revenueRouter);
router.use(settingsRouter);
router.use(storageRouter);

export default router;
