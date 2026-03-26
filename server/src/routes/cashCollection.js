const express = require("express");
const router = express.Router();
const { sql, pool, poolConnect } = require("../config/db");

const toNumber = (value) => {
  if (value === null || value === undefined || value === "") return 0;
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
};

router.get("/", async (req, res) => {
  try {
    const { from, to, driverId } = req.query;
    await poolConnect;

    const request = pool.request();
    if (from) request.input("from", sql.Date, from);
    if (to) request.input("to", sql.Date, to);
    if (driverId) request.input("driverId", sql.NVarChar(50), driverId);

    const whereParts = [];
    if (from && to) {
      whereParts.push("c.[Date] BETWEEN @from AND @to");
    } else if (from) {
      whereParts.push("c.[Date] >= @from");
    } else if (to) {
      whereParts.push("c.[Date] <= @to");
    }
    if (driverId) {
      whereParts.push("c.DriverId = @driverId");
    }

    const where = whereParts.length ? `WHERE ${whereParts.join(" AND ")}` : "";

    const result = await request.query(`
      SELECT
        c.Id AS id,
        c.DriverId AS driver_id,
        c.[Date] AS date,
        c.TotalUberCollection AS total_uber_collection,
        c.CashCollection AS cash_collection,
        c.Cng AS cng,
        c.DepositOnTid AS deposit_on_tid,
        (ISNULL(c.CashCollection, 0) - ISNULL(c.DepositOnTid, 0) - ISNULL(c.Cng, 0)) AS pending,
        c.CreatedAt AS created_at,
        c.UpdatedAt AS updated_at
      FROM dbo.CashCollections c
      ${where}
      ORDER BY c.[Date] DESC, c.DriverId
    `);

    res.json(result.recordset);
  } catch (err) {
    console.error("Error fetching cash collections:", err);
    res.status(500).json({ message: "Error fetching cash collections" });
  }
});

router.post("/", async (req, res) => {
  try {
    const payload = req.body || {};
    const { driver_id, date } = payload;

    if (!driver_id || !date) {
      return res.status(400).json({ message: "driver_id and date required" });
    }

    await poolConnect;

    const totalUberCollection = toNumber(payload.total_uber_collection);
    const cashCollection = toNumber(payload.cash_collection);
    const depositOnTid = toNumber(payload.deposit_on_tid);
    const cng = Number((totalUberCollection * 0.2).toFixed(2));

    const request = pool.request();
    request.input("driverId", sql.NVarChar(50), driver_id);
    request.input("date", sql.Date, date);
    request.input(
      "totalUberCollection",
      sql.Decimal(18, 2),
      totalUberCollection
    );
    request.input("cashCollection", sql.Decimal(18, 2), cashCollection);
    request.input("depositOnTid", sql.Decimal(18, 2), depositOnTid);
    request.input("cng", sql.Decimal(18, 2), cng);

    const result = await request.query(`
      MERGE dbo.CashCollections AS tgt
      USING (SELECT @driverId AS DriverId, @date AS [Date]) AS src
      ON tgt.DriverId = src.DriverId AND tgt.[Date] = src.[Date]
      WHEN MATCHED THEN
        UPDATE SET
          TotalUberCollection = @totalUberCollection,
          CashCollection = @cashCollection,
          DepositOnTid = @depositOnTid,
          Cng = @cng,
          UpdatedAt = SYSDATETIME()
      WHEN NOT MATCHED THEN
        INSERT (DriverId, [Date], TotalUberCollection, CashCollection, DepositOnTid, Cng, CreatedAt, UpdatedAt)
        VALUES (@driverId, @date, @totalUberCollection, @cashCollection, @depositOnTid, @cng, SYSDATETIME(), SYSDATETIME());

      SELECT
        Id AS id,
        DriverId AS driver_id,
        [Date] AS date,
        TotalUberCollection AS total_uber_collection,
        CashCollection AS cash_collection,
        DepositOnTid AS deposit_on_tid,
        Cng AS cng,
        (ISNULL(CashCollection, 0) - ISNULL(DepositOnTid, 0) - ISNULL(Cng, 0)) AS pending,
        CreatedAt AS created_at,
        UpdatedAt AS updated_at
      FROM dbo.CashCollections
      WHERE DriverId = @driverId AND [Date] = @date;
    `);

    res.status(201).json(result.recordset[0]);
  } catch (err) {
    console.error("Error saving cash collection:", err);
    res.status(500).json({ message: "Error saving cash collection" });
  }
});

module.exports = router;
