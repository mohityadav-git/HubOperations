const express = require("express");
const router = express.Router();
const { sql, pool, poolConnect } = require("../config/db");

router.get("/", async (_req, res) => {
  try {
    await poolConnect;
    const result = await pool.request().query(`
      SELECT
        v.Id AS id,
        v.VehicleNumber AS vehicleNumber,
        v.Status AS status,
        v.PdfUrl AS pdfUrl,
        v.PdfName AS pdfName,
        v.MaintenanceReason AS maintenanceReason,
        v.MaintenanceEta AS maintenanceEta,
        v.JobCardUrl AS jobCardUrl,
        v.JobCardName AS jobCardName,
        v.Photos AS photos,
        v.CrmId AS crmId,
        c.Name AS crmName,
        v.CreatedAt AS created_at
      FROM dbo.Vehicles v
      LEFT JOIN dbo.Crms c ON c.Id = v.CrmId
      ORDER BY v.VehicleNumber
    `);

    const rows = result.recordset.map((row) => ({
      ...row,
      photos: row.photos ? JSON.parse(row.photos) : {},
    }));

    res.json(rows);
  } catch (err) {
    console.error("Error fetching vehicles:", err);
    res.status(500).json({ message: "Error fetching vehicles" });
  }
});

router.post("/", async (req, res) => {
  try {
    const {
      id,
      vehicleNumber,
      status = "in_hub",
      pdfDataUrl,
      pdfName,
      maintenanceReason,
      maintenanceEta,
      jobCardDataUrl,
      jobCardName,
      crmId,
      photos = {},
    } = req.body;

    if (!id || !vehicleNumber) {
      return res.status(400).json({ message: "id and vehicleNumber required" });
    }

    await poolConnect;
    const request = pool.request();
    request.input("id", sql.NVarChar(50), id);
    request.input("vehicleNumber", sql.NVarChar(30), vehicleNumber.toUpperCase());
    request.input("status", sql.NVarChar(20), status);
    request.input("pdfUrl", sql.NVarChar(sql.MAX), pdfDataUrl || null);
    request.input("pdfName", sql.NVarChar(200), pdfName || null);
    request.input(
      "maintenanceReason",
      sql.NVarChar(300),
      maintenanceReason || null
    );
    request.input("maintenanceEta", sql.DateTime2, maintenanceEta || null);
    request.input("jobCardUrl", sql.NVarChar(sql.MAX), jobCardDataUrl || null);
    request.input("jobCardName", sql.NVarChar(200), jobCardName || null);
    request.input("crmId", sql.NVarChar(50), crmId || null);
    request.input("photos", sql.NVarChar(sql.MAX), JSON.stringify(photos || {}));

    await request.query(`
      INSERT INTO dbo.Vehicles (
        Id,
        VehicleNumber,
        Status,
        PdfUrl,
        PdfName,
        MaintenanceReason,
        MaintenanceEta,
        JobCardUrl,
        JobCardName,
        Photos,
        CrmId
      )
      VALUES (
        @id,
        @vehicleNumber,
        @status,
        @pdfUrl,
        @pdfName,
        @maintenanceReason,
        @maintenanceEta,
        @jobCardUrl,
        @jobCardName,
        @photos,
        @crmId
      )
    `);

    res.status(201).json({ message: "Vehicle created" });
  } catch (err) {
    console.error("Error creating vehicle:", err);
    res.status(500).json({ message: "Error creating vehicle" });
  }
});

router.patch("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const {
      status,
      pdfDataUrl,
      pdfName,
      maintenanceReason,
      maintenanceEta,
      jobCardDataUrl,
      jobCardName,
      crmId,
      photos,
    } = req.body;

    const crmIdProvided = Object.prototype.hasOwnProperty.call(req.body, "crmId");

    await poolConnect;
    const request = pool.request();
    request.input("id", sql.NVarChar(50), id);
    request.input("status", sql.NVarChar(20), status || null);
    request.input("pdfUrl", sql.NVarChar(sql.MAX), pdfDataUrl || null);
    request.input("pdfName", sql.NVarChar(200), pdfName || null);
    request.input(
      "maintenanceReason",
      sql.NVarChar(300),
      maintenanceReason || null
    );
    request.input("maintenanceEta", sql.DateTime2, maintenanceEta || null);
    request.input("jobCardUrl", sql.NVarChar(sql.MAX), jobCardDataUrl || null);
    request.input("jobCardName", sql.NVarChar(200), jobCardName || null);
    request.input("crmId", sql.NVarChar(50), crmId || null);
    request.input("crmIdProvided", sql.Bit, crmIdProvided ? 1 : 0);
    request.input(
      "photos",
      sql.NVarChar(sql.MAX),
      photos ? JSON.stringify(photos) : null
    );

    await request.query(`
      UPDATE dbo.Vehicles
      SET
        Status = COALESCE(@status, Status),
        PdfUrl = COALESCE(@pdfUrl, PdfUrl),
        PdfName = COALESCE(@pdfName, PdfName),
        MaintenanceReason = COALESCE(@maintenanceReason, MaintenanceReason),
        MaintenanceEta = COALESCE(@maintenanceEta, MaintenanceEta),
        JobCardUrl = COALESCE(@jobCardUrl, JobCardUrl),
        JobCardName = COALESCE(@jobCardName, JobCardName),
        CrmId = CASE WHEN @crmIdProvided = 1 THEN @crmId ELSE CrmId END,
        Photos = COALESCE(@photos, Photos)
      WHERE Id = @id
    `);

    res.json({ message: "Vehicle updated" });
  } catch (err) {
    console.error("Error updating vehicle:", err);
    res.status(500).json({ message: "Error updating vehicle" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    await poolConnect;
    await pool
      .request()
      .input("id", sql.NVarChar(50), req.params.id)
      .query(`DELETE FROM dbo.Vehicles WHERE Id = @id`);

    res.json({ message: "Vehicle deleted" });
  } catch (err) {
    console.error("Error deleting vehicle:", err);
    res.status(500).json({ message: "Error deleting vehicle" });
  }
});

module.exports = router;
