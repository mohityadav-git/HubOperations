const express = require("express");
const router = express.Router();
const { sql, pool, poolConnect } = require("../config/db");

router.get("/", async (req, res) => {
  try {
    await poolConnect;

    const { from, to, vehicleId } = req.query;
    const conditions = [];
    const request = pool.request();

    if (from) {
      conditions.push("[Date] >= @from");
      request.input("from", sql.Date, from);
    }
    if (to) {
      conditions.push("[Date] <= @to");
      request.input("to", sql.Date, to);
    }
    if (vehicleId) {
      conditions.push("VehicleId = @vehicleId");
      request.input("vehicleId", sql.NVarChar(50), vehicleId);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const result = await request.query(`
      SELECT
        Id AS id,
        VehicleId AS vehicleId,
        VehicleNumber AS vehicleNumber,
        [Date] AS date,
        Water AS water,
        Umbrella AS umbrella,
        TissueBox AS tissueBox,
        Tissue AS tissue,
        Dangler AS dangler,
        BrandingLogo AS brandingLogo,
        DamageNotes AS damageNotes,
        CreatedAt AS created_at
      FROM dbo.QualityChecks
      ${whereClause}
      ORDER BY [Date] DESC, VehicleNumber
    `);

    res.json(result.recordset);
  } catch (err) {
    console.error("Error fetching quality checks:", err);
    res.status(500).json({ message: "Error fetching quality checks" });
  }
});

router.post("/", async (req, res) => {
  try {
    const {
      vehicleId,
      vehicleNumber,
      date,
      water = false,
      umbrella = false,
      tissueBox = false,
      tissue = false,
      dangler = false,
      brandingLogo = false,
      damageNotes = "",
    } = req.body;

    if (!vehicleId || !vehicleNumber || !date) {
      return res
        .status(400)
        .json({ message: "vehicleId, vehicleNumber, and date are required" });
    }

    await poolConnect;
    const request = pool.request();
    request.input("vehicleId", sql.NVarChar(50), vehicleId);
    request.input("vehicleNumber", sql.NVarChar(30), vehicleNumber);
    request.input("date", sql.Date, date);
    request.input("water", sql.Bit, water ? 1 : 0);
    request.input("umbrella", sql.Bit, umbrella ? 1 : 0);
    request.input("tissueBox", sql.Bit, tissueBox ? 1 : 0);
    request.input("tissue", sql.Bit, tissue ? 1 : 0);
    request.input("dangler", sql.Bit, dangler ? 1 : 0);
    request.input("brandingLogo", sql.Bit, brandingLogo ? 1 : 0);
    request.input("damageNotes", sql.NVarChar(500), damageNotes || null);

    await request.query(`
      INSERT INTO dbo.QualityChecks (
        VehicleId,
        VehicleNumber,
        [Date],
        Water,
        Umbrella,
        TissueBox,
        Tissue,
        Dangler,
        BrandingLogo,
        DamageNotes
      )
      VALUES (
        @vehicleId,
        @vehicleNumber,
        @date,
        @water,
        @umbrella,
        @tissueBox,
        @tissue,
        @dangler,
        @brandingLogo,
        @damageNotes
      )
    `);

    res.status(201).json({ message: "Quality check saved" });
  } catch (err) {
    console.error("Error creating quality check:", err);
    res.status(500).json({ message: "Error creating quality check" });
  }
});

module.exports = router;
