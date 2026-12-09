import { Router } from "express";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  applyFeatherSerialConnectionType,
  enableFeatherCtSwap,
  getFeatherSerialTargets,
  scanFeatherSerialInventory,
  SERIAL_CONNECTION_TYPES,
} from "./featherSerialService";

const router = Router();

function credentials(body: { username?: string; sshPassword?: string; sudoPassword?: string } | undefined) {
  const read = (name: string) => {
    const directory = process.env.CREDENTIALS_DIRECTORY;
    if (!directory) return undefined;
    try {
      return readFileSync(join(directory, name), "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      return undefined;
    }
  };
  const override = typeof body?.sshPassword === "string" && body.sshPassword.length > 0;
  const sshPassword = override ? body?.sshPassword : read("feather-ssh");
  return {
    username: body?.username || "moxa",
    sshPassword,
    sudoPassword: body?.sudoPassword || (override ? sshPassword : read("feather-sudo") || sshPassword),
  };
}

router.get("/targets", (_req, res) => {
  const targets = getFeatherSerialTargets();
  res.json({ success: true, generatedAt: new Date().toISOString(), count: targets.length, targets });
});

router.post("/scan", async (req, res) => {
  try {
    const rows = await scanFeatherSerialInventory(credentials(req.body), Array.isArray(req.body?.targetIps) ? req.body.targetIps : undefined);
    res.json({ success: true, scannedAt: new Date().toISOString(), count: rows.length, rows });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error?.message || String(error) });
  }
});

router.post("/apply", async (req, res) => {
  try {
    const desired = String(req.body?.desired || "").toLowerCase();
    const targetIps = Array.isArray(req.body?.targetIps) ? req.body.targetIps.map(String) : [];
    if (!SERIAL_CONNECTION_TYPES.includes(desired as any)) return res.status(400).json({ success: false, error: "desired must be rxtx, pjc, or rodbus" });
    if (req.body?.confirmed !== true) return res.status(400).json({ success: false, error: "Explicit confirmation is required." });
    const result = await applyFeatherSerialConnectionType({
      credentials: credentials(req.body),
      targetIps,
      desired: desired as any,
      requestedBy: req.body?.requestedBy || "local-prizm",
    });
    res.json({ success: result.results.every(row => row.success), ...result });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error?.message || String(error) });
  }
});

router.post("/ct-swap", async (req, res) => {
  try {
    if (req.body?.confirmed !== true) return res.status(400).json({ success: false, error: "Explicit confirmation is required." });
    const result = await enableFeatherCtSwap({
      credentials: credentials(req.body),
      targetIps: Array.isArray(req.body?.targetIps) ? req.body.targetIps.map(String) : [],
    });
    res.json({success:true, ...result});
  } catch (error: any) {
    res.status(400).json({success:false, error:error?.message || String(error)});
  }
});

export default router;
