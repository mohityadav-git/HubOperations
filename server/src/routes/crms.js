const express = require("express");
const router = express.Router();
const { sql, pool, poolConnect } = require("../config/db");

router.get("/", async (_req, res) => {
  try {
    await poolConnect;
    const result = await pool.request().query(`
      SELECT
        Id AS id,
        Name AS name,
        PhoneNumber AS phoneNumber,
        IsActive AS isActive,
        CreatedAt AS created_at
      FROM dbo.Crms
      ORDER BY Name
    `);

    res.json(result.recordset);
  } catch (err) {
    console.error("Error fetching CRMs:", err);
    res.status(500).json({ message: "Error fetching CRMs" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { id, name, phoneNumber, isActive = true } = req.body;
    if (!id || !name) {
      return res.status(400).json({ message: "id and name required" });
    }

    await poolConnect;
    const request = pool.request();
    request.input("id", sql.NVarChar(50), id);
    request.input("name", sql.NVarChar(100), name);
    request.input("phoneNumber", sql.NVarChar(20), phoneNumber || null);
    request.input("isActive", sql.Bit, isActive ? 1 : 0);

    await request.query(`
      INSERT INTO dbo.Crms (Id, Name, PhoneNumber, IsActive)
      VALUES (@id, @name, @phoneNumber, @isActive)
    `);

    res.status(201).json({ message: "CRM created" });
  } catch (err) {
    console.error("Error creating CRM:", err);
    res.status(500).json({ message: "Error creating CRM" });
  }
});

router.patch("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, phoneNumber, isActive } = req.body;

    await poolConnect;
    const request = pool.request();
    request.input("id", sql.NVarChar(50), id);
    request.input("name", sql.NVarChar(100), name || null);
    request.input("phoneNumber", sql.NVarChar(20), phoneNumber || null);
    request.input(
      "isActive",
      sql.Bit,
      typeof isActive === "boolean" ? (isActive ? 1 : 0) : null
    );

    await request.query(`
      UPDATE dbo.Crms
      SET
        Name = COALESCE(@name, Name),
        PhoneNumber = COALESCE(@phoneNumber, PhoneNumber),
        IsActive = COALESCE(@isActive, IsActive)
      WHERE Id = @id
    `);

    res.json({ message: "CRM updated" });
  } catch (err) {
    console.error("Error updating CRM:", err);
    res.status(500).json({ message: "Error updating CRM" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    await poolConnect;
    await pool
      .request()
      .input("id", sql.NVarChar(50), req.params.id)
      .query(`DELETE FROM dbo.Crms WHERE Id = @id`);

    res.json({ message: "CRM deleted" });
  } catch (err) {
    console.error("Error deleting CRM:", err);
    res.status(500).json({ message: "Error deleting CRM" });
  }
});

module.exports = router;
