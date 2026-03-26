import { useEffect, useMemo, useRef, useState } from "react";
import { fetchDrivers, fetchCashCollections, upsertCashCollection } from "../localData";

function CashCollection() {
  const [drivers, setDrivers] = useState([]);
  const [entries, setEntries] = useState({});
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [date, setDate] = useState(() => {
    const d = new Date();
    return d.toISOString().slice(0, 10);
  });
  const saveTimers = useRef({});

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const list = await fetchDrivers();
        const normalized = (list || []).map((d) => ({
          isActive: d.isActive !== undefined ? d.isActive : true,
          ...d,
        }));
        setDrivers(normalized);
      } catch (err) {
        console.error(err);
        alert("Failed to load drivers for cash collection.");
      }

      try {
        const cashRows = await fetchCashCollections({ from: date, to: date });
        const map = {};
        (cashRows || []).forEach((row) => {
          map[row.driver_id] = {
            ...row,
            totalUberCollection: row.total_uber_collection,
            cashCollection: row.cash_collection,
            depositOnTid: row.deposit_on_tid,
            cng: row.cng,
            pending: row.pending,
          };
        });
        setEntries(map);
      } catch (err) {
        console.error(err);
        alert("Failed to load cash collection data.");
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [date]);

  const scheduleSave = (driverId, nextEntry) => {
    if (saveTimers.current[driverId]) {
      clearTimeout(saveTimers.current[driverId]);
    }
    saveTimers.current[driverId] = setTimeout(async () => {
      try {
        const totalUberCollection = getNumber(nextEntry.totalUberCollection);
        const cashCollection = getNumber(nextEntry.cashCollection);
        const depositOnTid = getNumber(nextEntry.depositOnTid);
        const payload = {
          driver_id: driverId,
          date,
          total_uber_collection: totalUberCollection,
          cash_collection: cashCollection,
          deposit_on_tid: depositOnTid,
        };
        const saved = await upsertCashCollection(payload);
        setEntries((prev) => ({
          ...prev,
          [driverId]: {
            ...prev[driverId],
            ...saved,
          },
        }));
      } catch (err) {
        console.error(err);
        alert("Failed to save cash collection.");
      }
    }, 600);
  };

  const rows = useMemo(() => {
    const q = search.toLowerCase().trim();
    return drivers.filter((d) => {
      if (!q) return true;
      return (
        (d.id || "").toLowerCase().includes(q) ||
        (d.name || "").toLowerCase().includes(q) ||
        (d.assignedVehicle || "").toLowerCase().includes(q)
      );
    });
  }, [drivers, search]);

  const getNumber = (value) => {
    const num = Number(value);
    return Number.isFinite(num) ? num : 0;
  };

  return (
    <>
      <h2 className="page-title">Cash Collection</h2>

      <div className="card" style={{ marginBottom: 14 }}>
        <div className="form-grid">
          <div className="form-field" style={{ maxWidth: 220 }}>
            <label className="form-label">Date</label>
            <input
              type="date"
              className="form-input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: "16px" }}>
        <input
          type="text"
          className="form-input"
          placeholder="Search by UUID, name, vehicle..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="card">
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>UUID</th>
                <th>Name</th>
                <th>Mobile</th>
                <th>Vehicle</th>
                <th>Total Uber Collection</th>
                <th>Cash Collection</th>
                <th>CNG</th>
                <th>Deposit On TID</th>
                <th>Pending</th>
              </tr>
            </thead>
            <tbody>
              {!rows.length ? (
                <tr className="empty-row">
                  <td colSpan={9}>
                    {loading ? "Loading..." : "No drivers found."}
                  </td>
                </tr>
              ) : (
                rows.map((driver, index) => {
                  const entry = entries[driver.id] || {};
                  const totalUber = getNumber(entry.totalUberCollection);
                  const cashCollection = getNumber(entry.cashCollection);
                  const depositOnTid = getNumber(entry.depositOnTid);
                  const cng = totalUber * 0.2;
                  const pending = cashCollection - depositOnTid - cng;

                  return (
                    <tr key={driver.id}>
                      <td>{driver.id}</td>
                      <td>{driver.name}</td>
                      <td>{driver.phoneNumber || "-"}</td>
                      <td>{driver.assignedVehicle || "-"}</td>
                      <td>
                        <input
                          type="number"
                          className="form-input"
                          value={entry.totalUberCollection ?? ""}
                          onChange={(e) =>
                            setEntries((prev) => {
                              const next = {
                                ...(prev[driver.id] || {}),
                                totalUberCollection: e.target.value,
                              };
                              const updated = { ...prev, [driver.id]: next };
                              scheduleSave(driver.id, next);
                              return updated;
                            })
                          }
                          placeholder="0"
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          className="form-input"
                          value={entry.cashCollection ?? ""}
                          onChange={(e) =>
                            setEntries((prev) => {
                              const next = {
                                ...(prev[driver.id] || {}),
                                cashCollection: e.target.value,
                              };
                              const updated = { ...prev, [driver.id]: next };
                              scheduleSave(driver.id, next);
                              return updated;
                            })
                          }
                          placeholder="0"
                        />
                      </td>
                      <td>
                        <div style={{ fontWeight: 700 }}>
                          {Number.isFinite(cng) ? cng.toFixed(2) : "0"}
                        </div>
                      </td>
                      <td>
                        <input
                          type="number"
                          className="form-input"
                          value={entry.depositOnTid ?? ""}
                          onChange={(e) =>
                            setEntries((prev) => {
                              const next = {
                                ...(prev[driver.id] || {}),
                                depositOnTid: e.target.value,
                              };
                              const updated = { ...prev, [driver.id]: next };
                              scheduleSave(driver.id, next);
                              return updated;
                            })
                          }
                          placeholder="0"
                        />
                      </td>
                      <td style={{ fontWeight: 700, color: pending < 0 ? "#b91c1c" : "#0f172a" }}>
                        {Number.isFinite(pending) ? pending.toFixed(2) : "0"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

export default CashCollection;
