import { Router, type IRouter } from "express";
import healthRouter from "./health";
import conversationsRouter from "./conversations";
import messagesRouter from "./messages";
import modelsRouter from "./models";
import foldersRouter from "./folders";
import settingsRouter from "./settings";
import statsRouter from "./stats";
import filesRouter from "./files";
import chatRouter from "./chat";
import generateRouter from "./generate";

const router: IRouter = Router();

router.use(healthRouter);
router.use(conversationsRouter);
router.use(messagesRouter);
router.use(modelsRouter);
router.use(foldersRouter);
router.use(settingsRouter);
router.use(statsRouter);
router.use(filesRouter);
router.use(chatRouter);
router.use(generateRouter);

export default router;
