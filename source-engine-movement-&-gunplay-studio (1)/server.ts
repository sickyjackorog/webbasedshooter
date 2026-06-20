import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { robloxScripts } from "./src/robloxCode";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // API Route to fetch the secure Roblox Luau scripts if validated
  app.post("/api/roblox-scripts", (req, res) => {
    const { passkey } = req.body;
    
    const validKeys = [
      "SICKYJACK",
      "KINETIC",
      "ROBLOX_SECURE_LUA_PASS_",
      "SICKYKEY",
      "ADMIN",
      "ADMIN123"
    ];
    
    const cleanKey = String(passkey || "").trim().toUpperCase();
    
    if (validKeys.includes(cleanKey)) {
      res.json({
        status: "success",
        scripts: robloxScripts
      });
    } else {
      res.status(403).json({
        status: "error",
        message: "AUTHENTICATION BYPASS REFUSED: Secure Luau scripts cannot be fetched without standard developer credentials."
      });
    }
  });

  // Serve static files / Vite middleware
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
