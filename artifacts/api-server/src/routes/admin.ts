import { Router, type IRouter } from "express";
import { issueAdminToken, checkAdminPassword, verifyAdminToken } from "../lib/adminAuth";

const router: IRouter = Router();

router.post("/admin/login", (req, res) => {
  const body = req.body as { password?: unknown } | undefined;
  const password = typeof body?.password === "string" ? body.password : "";
  if (!password) {
    res.status(400).json({ error: "Senha obrigatoria" });
    return;
  }
  if (!checkAdminPassword(password)) {
    res.status(401).json({ error: "Senha incorreta" });
    return;
  }
  const token = issueAdminToken();
  res.json({ token });
});

router.get("/admin/me", (req, res) => {
  const auth = req.header("authorization");
  const token = auth?.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : null;
  if (!token || !verifyAdminToken(token)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  res.json({ ok: true });
});

export default router;
