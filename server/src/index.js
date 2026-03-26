const express = require("express");
const cors = require("cors");
require("dotenv").config();

const driversRoute = require("./routes/drivers");
const attendanceRoute = require("./routes/attendance");
const vehiclesRoute = require("./routes/vehicles");
const kmLogsRoute = require("./routes/kmLogs");
const itemsRoute = require("./routes/items");
const driverPayoutsRoute = require("./routes/driverPayouts");
const cashCollectionRoute = require("./routes/cashCollection");
const crmsRoute = require("./routes/crms");
const qualityChecksRoute = require("./routes/qualityChecks");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: "10mb" }));

app.use((req, res, next) => {
  const connectSrc = new Set([
    "'self'",
    `http://localhost:${PORT}`,
    "http://localhost:5173",
    "ws://localhost:5173",
  ]);

  if (process.env.CLIENT_ORIGIN) {
    connectSrc.add(process.env.CLIENT_ORIGIN);
  }

  res.setHeader(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      `connect-src ${Array.from(connectSrc).join(" ")}`,
      "img-src 'self' data:",
      "style-src 'self' 'unsafe-inline'",
      "script-src 'self'",
    ].join("; ")
  );

  next();
});

app.use("/api/drivers", driversRoute);
app.use("/api/attendance", attendanceRoute);
app.use("/api/vehicles", vehiclesRoute);
app.use("/api/km-logs", kmLogsRoute);
app.use("/api/items", itemsRoute);
app.use("/api/driver-payouts", driverPayoutsRoute);
app.use("/api/cash-collection", cashCollectionRoute);
app.use("/api/crms", crmsRoute);
app.use("/api/quality-checks", qualityChecksRoute);

app.get("/.well-known/appspecific/com.chrome.devtools.json", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/", (req, res) => {
  res.send("Hub Management API is running");
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
