import express from "express";
import { createServer as createHttpServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import path from "path";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

const JWT_SECRET = process.env.JWT_SECRET || "guardian-swarm-secret-key-2026";

async function startServer() {
  const app = express();
  const httpServer = createHttpServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
    },
  });

  app.use(express.json());

  // Mock Database
  const users: any[] = [];
  const disasters: any[] = [
    { id: 1, type: "Flood", location: "Kerala", severity: "High", status: "Active", lat: 10.8505, lng: 76.2711, timestamp: new Date().toISOString() },
    { id: 2, type: "Wildfire", location: "Uttarakhand", severity: "Medium", status: "Predicted", lat: 30.0668, lng: 79.0193, timestamp: new Date().toISOString() },
  ];
  const drones: any[] = Array.from({ length: 12 }, (_, i) => ({
    id: `DRONE-${i + 1}`,
    status: Math.random() > 0.2 ? "Active" : "Charging",
    battery: Math.floor(Math.random() * 100),
    lat: 10.8505 + (Math.random() - 0.5) * 0.1,
    lng: 76.2711 + (Math.random() - 0.5) * 0.1,
  }));

  // Auth Middleware
  const authenticateToken = (req: any, res: any, next: any) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.sendStatus(401);

    jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
      if (err) return res.sendStatus(403);
      req.user = user;
      next();
    });
  };

  // API Routes
  app.post("/api/auth/register", async (req, res) => {
    const { email, password, name } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = { id: Date.now(), email, password: hashedPassword, name };
    users.push(user);
    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET);
    res.json({ token, user: { id: user.id, email: user.email, name: user.name } });
  });

  app.post("/api/auth/login", async (req, res) => {
    const { email, password } = req.body;
    const user = users.find(u => u.email === email);
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: "Invalid credentials" });
    }
    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET);
    res.json({ token, user: { id: user.id, email: user.email, name: user.name } });
  });

  app.get("/api/disasters", (req, res) => {
    res.json(disasters);
  });

  app.get("/api/drones", (req, res) => {
    res.json(drones);
  });

  // Socket.io for real-time updates
  io.on("connection", (socket) => {
    console.log("Client connected:", socket.id);
    
    // Simulate real-time drone movement
    const interval = setInterval(() => {
      drones.forEach(d => {
        if (d.status === "Active") {
          d.lat += (Math.random() - 0.5) * 0.001;
          d.lng += (Math.random() - 0.5) * 0.001;
          d.battery = Math.max(0, d.battery - 0.1);
        }
      });
      socket.emit("drone_update", drones);
    }, 2000);

    socket.on("disconnect", () => {
      clearInterval(interval);
      console.log("Client disconnected");
    });
  });

  // Vite middleware for development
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

  const PORT = 3000;
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
