import { useEffect, useState, useMemo } from "react";
import * as XLSX from "xlsx";
import SearchableSelect from "./SearchableSelect";

import {
  fetchDrivers,
  fetchVehicles,
  fetchAttendance,
  fetchCashCollections,
  upsertAttendance,
  updateDriver,
} from "../localData";

function MarkAttendance() {
  const [drivers, setDrivers] = useState([]);
  const [vehicles, setVehicles] = useState([]);

  const [statuses, setStatuses] = useState({});
  const [date, setDate] = useState(() => {
    const d = new Date();
    return d.toISOString().slice(0, 10);
  });

  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [exporting, setExporting] = useState(false);

  const [attendance, setAttendance] = useState([]);
  const [blacklistedDrivers, setBlacklistedDrivers] = useState(() => new Set());
  const [pendingByDriver, setPendingByDriver] = useState({});

  const [search, setSearch] = useState("");

  const [statusFilter, setStatusFilter] = useState({
    present: false,
    pwc: false,
    leave: false,
  });

  useEffect(() => {
    const load = async () => {
      try {
        const [dList, vList, aList] = await Promise.all([
          fetchDrivers(),
          fetchVehicles(),
          fetchAttendance(),
        ]);

        const normalizedDrivers = (dList || []).map((d) => ({
          isActive: d.isActive !== undefined ? d.isActive : true,
          ...d,
        }));
        setDrivers(normalizedDrivers);
        setVehicles(vList || []);
        setAttendance(aList || []);

        const initialStatuses = {};
        normalizedDrivers.forEach((d) => {
          initialStatuses[d.id] = "leave";
        });
        setStatuses(initialStatuses);
      } catch (err) {
        console.error(err);
        alert("Failed to load attendance data from server.");
      }
    };

    load();
  }, []);

  const VEHICLE_LIST = useMemo(
    () =>
      (vehicles || [])
        .map((v) => v.vehicleNumber)
        .filter(Boolean),
    [vehicles]
  );

  useEffect(() => {
    const map = {};
    drivers.forEach((d) => (map[d.id] = "leave"));

    attendance.forEach((row) => {
      if ((row.date || "").slice(0, 10) === date) {
        map[row.driver_id] = row.status;
      }
    });

    setStatuses(map);
  }, [date, attendance, drivers]);

  useEffect(() => {
    const loadCash = async () => {
      const selected = new Date(date);
      if (Number.isNaN(selected.getTime())) return;
      const prev = new Date(selected);
      prev.setDate(prev.getDate() - 1);
      const day = prev.toISOString().slice(0, 10);

      try {
        const rows = await fetchCashCollections({ from: day, to: day });
        const blocked = new Set();
        const pendingMap = {};
        (rows || []).forEach((row) => {
          const totalUber = Number(row.total_uber_collection || 0);
          if (!Number.isFinite(totalUber) || totalUber <= 0) return;
          const cashCollection = Number(row.cash_collection || 0);
          const depositOnTid = Number(row.deposit_on_tid || 0);
          const hold = cashCollection - depositOnTid;
          const pending = cashCollection - depositOnTid - totalUber * 0.2;
          if (hold > totalUber * 0.3) {
            blocked.add(row.driver_id);
            pendingMap[row.driver_id] = pending;
          }
        });
        setBlacklistedDrivers(blocked);
        setPendingByDriver(pendingMap);
      } catch (err) {
        console.error(err);
      }
    };

    loadCash();
  }, [date]);

  const summary = useMemo(() => {
    let present = 0;
    let pwc = 0;
    let leave = 0;

    drivers.forEach((d) => {
      const s = statuses[d.id] || "leave";
      if (s === "present") present += 1;
      else if (s === "pwc") pwc += 1;
      else leave += 1;
    });

    return {
      total: drivers.length,
      present,
      pwc,
      leave,
    };
  }, [drivers, statuses]);

  const filteredDrivers = useMemo(() => {
    const q = search.toLowerCase().trim();

    const activeStatuses = Object.entries(statusFilter)
      .filter(([, checked]) => checked)
      .map(([key]) => key);

    return drivers.filter((d) => {
      const currentStatus = (statuses[d.id] || "leave").toLowerCase();

      if (
        activeStatuses.length > 0 &&
        !activeStatuses.includes(currentStatus)
      ) {
        return false;
      }

      if (!q) return true;

      return (
        (d.name || "").toLowerCase().includes(q) ||
        (d.id || "").toLowerCase().includes(q) ||
        (d.phoneNumber || "").toLowerCase().includes(q) ||
        (d.assignedVehicle || "").toLowerCase().includes(q)
      );
    });
  }, [drivers, statuses, search, statusFilter]);

  const setStatus = (driverId, status) => {
    const driver = drivers.find((d) => d.id === driverId);
    if (!driver) return;

    if (driver.isActive === false) {
      alert("This driver is inactive. You cannot change attendance status.");
      return;
    }

    if (status === "pwc" && !driver.assignedVehicle) {
      alert("PWC can only be marked for drivers who have an assigned vehicle.");
      return;
    }

    setStatuses((prev) => ({ ...prev, [driverId]: status }));

    const now = new Date().toISOString();

    setAttendance((prev) => {
      const updated = [...prev];

      const idx = updated.findIndex(
        (row) =>
          row.driver_id === driverId &&
          (row.date || "").slice(0, 10) === date
      );

      if (idx === -1) {
        updated.push({
          id: `${driverId}-${date}`,
          driver_id: driverId,
          driver_name: driver?.name || "",
          phone_number: driver?.phoneNumber || "",
          assigned_vehicle: driver?.assignedVehicle || "",
          date,
          status,
          created_at: now,
        });
      } else {
        updated[idx] = {
          ...updated[idx],
          status,
          assigned_vehicle: driver?.assignedVehicle || "",
          created_at: now,
        };
      }

      return updated;
    });

    upsertAttendance({
      driver_id: driverId,
      date,
      status,
      assigned_vehicle: driver?.assignedVehicle || "",
    }).catch((err) => {
      console.error(err);
      alert("Failed to save attendance. Please retry.");
    });
  };

  const isVehicleAssignedToOther = (vehicle, currentDriverId) => {
    if (!vehicle) return false;
    return drivers.some(
      (d) => d.id !== currentDriverId && d.assignedVehicle === vehicle
    );
  };

  const handleVehicleChange = (driverId, newVehicle) => {
    const driver = drivers.find((d) => d.id === driverId);
    if (driver && driver.isActive === false) {
      alert("Cannot assign vehicle to an inactive driver.");
      return;
    }

    if (newVehicle && isVehicleAssignedToOther(newVehicle, driverId)) {
      alert(`Vehicle ${newVehicle} is already assigned to another driver.`);
      return;
    }

    updateDriver(driverId, { assignedVehicle: newVehicle || null })
      .then(() => {
        setDrivers((prev) =>
          prev.map((d) =>
            d.id === driverId ? { ...d, assignedVehicle: newVehicle || "" } : d
          )
        );

        setAttendance((prevAtt) =>
          prevAtt.map((row) =>
            row.driver_id === driverId
              ? { ...row, assigned_vehicle: newVehicle || "" }
              : row
          )
        );
      })
      .catch((err) => {
        console.error(err);
        alert("Failed to update vehicle assignment.");
      });
  };

  const handleExport = () => {
    if (!fromDate || !toDate) {
      alert("Please select From and To dates.");
      return;
    }

    if (fromDate > toDate) {
      alert("From date cannot be after To date.");
      return;
    }

    try {
      setExporting(true);

      const filtered = attendance.filter((row) => {
        const d = (row.date || "").slice(0, 10);
        return d >= fromDate && d <= toDate;
      });

      if (!filtered.length) {
        alert("No attendance found in selected date range.");
        return;
      }

      const dateRange = [];
      for (
        let d = new Date(fromDate);
        d <= new Date(toDate);
        d.setDate(d.getDate() + 1)
      ) {
        dateRange.push(d.toISOString().slice(0, 10));
      }

      const detailRows = filtered.map((row) => ({
        "Driver ID": row.driver_id,
        "Driver Name": row.driver_name,
        "Phone Number": row.phone_number,
        Vehicle: row.assigned_vehicle || "",
        Date: (row.date || "").slice(0, 10),
        Status: row.status.toUpperCase(),
        "Updated At": new Date(row.created_at).toLocaleString(),
      }));

      const rowsByDriver = drivers.map((d) => {
        const base = {
          "Driver ID": d.id,
          "Driver Name": d.name,
          "Phone Number": d.phoneNumber || "",
          Vehicle: d.assignedVehicle || "",
        };

        dateRange.forEach((dt) => {
          const row = filtered.find(
            (r) => r.driver_id === d.id && (r.date || "").slice(0, 10) === dt
          );
          base[dt] = row ? row.status.toUpperCase() : "";
        });

        return base;
      });

      const wb = XLSX.utils.book_new();
      const wsDetail = XLSX.utils.json_to_sheet(detailRows);
      XLSX.utils.book_append_sheet(wb, wsDetail, "Detail");

      const wsMatrix = XLSX.utils.json_to_sheet(rowsByDriver);
      XLSX.utils.book_append_sheet(wb, wsMatrix, "By Date");

      XLSX.writeFile(wb, `attendance_${fromDate}_to_${toDate}.xlsx`);
    } finally {
      setExporting(false);
    }
  };

  const toggleStatusFilter = (statusKey) => {
    setStatusFilter((prev) => ({
      ...prev,
      [statusKey]: !prev[statusKey],
    }));
  };

  return (
    <>
      <h2 className="page-title">Mark Attendance</h2>

      <div
        style={{
          display: "flex",
          gap: 16,
          flexWrap: "wrap",
          alignItems: "stretch",
          marginBottom: 16,
        }}
      >
        <div className="card" style={{ flex: "1 1 260px" }}>
          <div className="form-grid">
            <div className="form-field">
              <label className="form-label">Attendance Date</label>
              <input
                type="date"
                className="form-input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
          </div>

          <div
            style={{ marginTop: 6, fontSize: "0.8rem", color: "#6b7280" }}
          >
            Clicking <strong>PWC / Present / Leave</strong> auto-saves the
            status for this date. PWC is only allowed when a vehicle is
            assigned.
          </div>

          <div className="attendance-summary">
            <div className="attendance-summary-item">
              <span className="attendance-summary-label">Total</span>
              <span className="attendance-summary-value">
                {summary.total}
              </span>
            </div>
            <div className="attendance-summary-item attendance-summary-present">
              <span className="attendance-summary-label">Present</span>
              <span className="attendance-summary-value">
                {summary.present}
              </span>
            </div>
            <div className="attendance-summary-item attendance-summary-pwc">
              <span className="attendance-summary-label">PWC</span>
              <span className="attendance-summary-value">
                {summary.pwc}
              </span>
            </div>
            <div className="attendance-summary-item attendance-summary-leave">
              <span className="attendance-summary-label">Leave</span>
              <span className="attendance-summary-value">
                {summary.leave}
              </span>
            </div>
          </div>
        </div>

        <div className="card" style={{ flex: "1 1 260px" }}>
          <div className="form-grid">
            <div className="form-field">
              <label className="form-label">Export From</label>
              <input
                type="date"
                className="form-input"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Export To</label>
              <input
                type="date"
                className="form-input"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
              />
            </div>
          </div>

          <div className="btn-row">
            <button
              className="btn btn-outline"
              onClick={handleExport}
              disabled={exporting}
            >
              {exporting ? "Exporting..." : "Export Excel"}
            </button>
          </div>
        </div>
      </div>

      <div className="card">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 16,
            marginBottom: 10,
            alignItems: "flex-end",
          }}
        >
          <div className="form-field" style={{ maxWidth: 280 }}>
            <label className="form-label">Search Driver</label>
            <input
              type="text"
              className="form-input"
              placeholder="Type name, ID, phone, vehicle..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span className="form-label">Filter by Status</span>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 10,
                fontSize: "0.8rem",
              }}
            >
              <label style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <input
                  type="checkbox"
                  checked={statusFilter.present}
                  onChange={() => toggleStatusFilter("present")}
                />
                Present
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <input
                  type="checkbox"
                  checked={statusFilter.pwc}
                  onChange={() => toggleStatusFilter("pwc")}
                />
                PWC
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <input
                  type="checkbox"
                  checked={statusFilter.leave}
                  onChange={() => toggleStatusFilter("leave")}
                />
                Leave
              </label>
              <span style={{ fontSize: "0.7rem", color: "#9ca3af" }}>
                (If none selected, all statuses are shown)
              </span>
            </div>
          </div>
        </div>

        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: 40 }}>#</th>
                <th>ID</th>
                <th>Name</th>
                <th>Phone</th>
                <th>Vehicle</th>
                <th style={{ width: 260 }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {!drivers.length ? (
                <tr className="empty-row">
                  <td colSpan={6}>No drivers found.</td>
                </tr>
              ) : !filteredDrivers.length ? (
                <tr className="empty-row">
                  <td colSpan={6}>No drivers match the search/filter.</td>
                </tr>
              ) : (
                filteredDrivers.map((driver, index) => {
                  const currentStatus = statuses[driver.id] || "leave";

                  const rowClass =
                    currentStatus === "present"
                      ? "row-present"
                      : currentStatus === "pwc"
                      ? "row-pwc"
                      : "row-leave";

                  const hasVehicle = !!driver.assignedVehicle;
                  const isInactive = driver.isActive === false;
                  const isBlacklisted = blacklistedDrivers.has(driver.id);
                  const pendingAmount = pendingByDriver[driver.id];

                  return (
                    <tr key={driver.id} className={rowClass}>
                      <td>
                        <span className="badge">{index + 1}</span>
                      </td>
                      <td>{driver.id}</td>
                      <td>
                        {driver.name}{" "}
                        {isInactive && (
                          <span
                            className="badge"
                            style={{
                              marginLeft: 6,
                              backgroundColor: "#fee2e2",
                              color: "#b91c1c",
                            }}
                          >
                            Inactive
                          </span>
                        )}
                      </td>
                      <td>{driver.phoneNumber || "-"}</td>

                      <td>
                        {isInactive ? (
                          <div
                            style={{
                              fontSize: "0.78rem",
                              color: "#9ca3af",
                              padding: "6px 8px",
                            }}
                          >
                            Vehicle assign disabled (inactive)
                          </div>
                        ) : (
                          <SearchableSelect
                            value={driver.assignedVehicle || ""}
                            onChange={(val) =>
                              handleVehicleChange(driver.id, val)
                            }
                            options={VEHICLE_LIST}
                            disabledOptions={VEHICLE_LIST.filter((v) =>
                              isVehicleAssignedToOther(v, driver.id)
                            )}
                            placeholder="Select vehicle"
                          />
                        )}
                      </td>

                      <td>
                        <div className="status-pill-row">
                          {isBlacklisted ? (
                            <button
                              type="button"
                              disabled
                              className="status-pill status-pill-active-blacklisted"
                            >
                              Cash Pending{Number.isFinite(pendingAmount) ? `: ${pendingAmount.toFixed(2)}` : ""}
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={!hasVehicle || isInactive}
                                className={
                                  "status-pill " +
                                  (currentStatus === "pwc"
                                    ? "status-pill-active-pwc"
                                    : "")
                                }
                                onClick={() => setStatus(driver.id, "pwc")}
                              >
                                PWC
                              </button>

                              <button
                                type="button"
                                disabled={isInactive}
                                className={
                                  "status-pill " +
                                  (currentStatus === "present"
                                    ? "status-pill-active-present"
                                    : "")
                                }
                                onClick={() => setStatus(driver.id, "present")}
                              >
                                Present
                              </button>

                              <button
                                type="button"
                                disabled={isInactive}
                                className={
                                  "status-pill " +
                                  (currentStatus === "leave"
                                    ? "status-pill-active-leave"
                                    : "")
                                }
                                onClick={() => setStatus(driver.id, "leave")}
                              >
                                Leave
                              </button>
                            </>
                          )}
                        </div>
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

export default MarkAttendance;
