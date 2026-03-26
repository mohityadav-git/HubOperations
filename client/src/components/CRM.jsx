import { useEffect, useMemo, useState } from "react";
import {
  fetchCrms,
  createCrm,
  updateCrm,
  deleteCrm,
  fetchVehicles,
  updateVehicle,
} from "../localData";

function CRM() {
  const [crms, setCrms] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [activeCrmId, setActiveCrmId] = useState("all");

  const [name, setName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [crmList, vehicleList] = await Promise.all([
          fetchCrms(),
          fetchVehicles(),
        ]);
        setCrms(crmList || []);
        setVehicles(vehicleList || []);
      } catch (err) {
        console.error(err);
        alert("Failed to load CRM data.");
      }
    };

    load();
  }, []);

  const crmMap = useMemo(() => {
    const map = new Map();
    crms.forEach((c) => map.set(c.id, c));
    return map;
  }, [crms]);

  const filteredVehicles = useMemo(() => {
    if (activeCrmId === "all") return vehicles;
    if (activeCrmId === "unassigned") {
      return vehicles.filter((v) => !v.crmId);
    }
    return vehicles.filter((v) => v.crmId === activeCrmId);
  }, [vehicles, activeCrmId]);

  const stats = useMemo(() => {
    const total = vehicles.length;
    const assigned = vehicles.filter((v) => v.crmId).length;
    const unassigned = total - assigned;
    return { total, assigned, unassigned };
  }, [vehicles]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name.trim()) return alert("CRM name required");

    const payload = {
      id: `crm-${Date.now()}`,
      name: name.trim(),
      phoneNumber: phoneNumber.trim() || null,
      isActive,
    };

    try {
      await createCrm(payload);
      setCrms((prev) => [...prev, payload]);
      setName("");
      setPhoneNumber("");
      setIsActive(true);
    } catch (err) {
      console.error(err);
      alert("Failed to create CRM.");
    }
  };

  const handleDelete = async (crmId) => {
    if (!window.confirm("Delete this CRM? Assigned vehicles will be unassigned.")) {
      return;
    }

    try {
      await deleteCrm(crmId);
      setCrms((prev) => prev.filter((c) => c.id !== crmId));
      setVehicles((prev) =>
        prev.map((v) => (v.crmId === crmId ? { ...v, crmId: null } : v))
      );
      if (activeCrmId === crmId) setActiveCrmId("all");
    } catch (err) {
      console.error(err);
      alert("Failed to delete CRM.");
    }
  };

  const handleToggleActive = async (crmId, nextValue) => {
    try {
      await updateCrm(crmId, { isActive: nextValue });
      setCrms((prev) =>
        prev.map((c) => (c.id === crmId ? { ...c, isActive: nextValue } : c))
      );
    } catch (err) {
      console.error(err);
      alert("Failed to update CRM.");
    }
  };

  const handleAssign = async (vehicleId, crmId) => {
    try {
      await updateVehicle(vehicleId, { crmId: crmId || null });
      setVehicles((prev) =>
        prev.map((v) => (v.id === vehicleId ? { ...v, crmId } : v))
      );
    } catch (err) {
      console.error(err);
      alert("Failed to assign CRM.");
    }
  };

  return (
    <>
      <div className="crm-toolbar">
        <div>
          <h2 className="page-title">CRM Assignment</h2>
          <div className="crm-subtitle">
            Assign each vehicle to exactly one CRM employee.
          </div>
        </div>
      </div>

      <div className="card">
        <form className="form-grid" onSubmit={handleCreate}>
          <div className="form-field">
            <label className="form-label">CRM Name *</label>
            <input
              className="form-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="CRM full name"
              required
            />
          </div>
          <div className="form-field">
            <label className="form-label">Phone</label>
            <input
              className="form-input"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="Optional"
            />
          </div>
          <div className="form-field">
            <label className="form-label">Active</label>
            <select
              className="form-select"
              value={isActive ? "yes" : "no"}
              onChange={(e) => setIsActive(e.target.value === "yes")}
            >
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </div>
          <div className="form-field" style={{ alignSelf: "flex-end" }}>
            <button className="btn btn-primary">Add CRM</button>
          </div>
        </form>
      </div>

      <div className="card">
        <div className="crm-pill-row">
          <button
            className={`crm-pill ${
              activeCrmId === "all" ? "crm-pill-active" : ""
            }`}
            onClick={() => setActiveCrmId("all")}
          >
            All Vehicles
          </button>
          <button
            className={`crm-pill ${
              activeCrmId === "unassigned" ? "crm-pill-active" : ""
            }`}
            onClick={() => setActiveCrmId("unassigned")}
          >
            Unassigned
          </button>
          {crms.map((crm) => (
            <button
              key={crm.id}
              className={`crm-pill ${
                activeCrmId === crm.id ? "crm-pill-active" : ""
              }`}
              onClick={() => setActiveCrmId(crm.id)}
            >
              {crm.name}
            </button>
          ))}
        </div>
        <div className="crm-filter-hint">
          Filter assignments by CRM to review workload distribution.
        </div>
      </div>

      <div className="crm-stats-row">
        <div className="crm-stat">
          <div className="crm-stat-label">Total Vehicles</div>
          <div className="crm-stat-value">{stats.total}</div>
          <div className="crm-stat-sub">Across all CRMs</div>
        </div>
        <div className="crm-stat">
          <div className="crm-stat-label">Assigned</div>
          <div className="crm-stat-value">{stats.assigned}</div>
          <div className="crm-stat-sub">Vehicles mapped to a CRM</div>
        </div>
        <div className="crm-stat">
          <div className="crm-stat-label">Unassigned</div>
          <div className="crm-stat-value">{stats.unassigned}</div>
          <div className="crm-stat-sub">Need a CRM owner</div>
        </div>
      </div>

      <div className="card">
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>#</th>
                <th>Vehicle</th>
                <th>Status</th>
                <th>Assigned CRM</th>
                <th>CRM Active</th>
              </tr>
            </thead>
            <tbody>
              {!filteredVehicles.length ? (
                <tr className="empty-row">
                  <td colSpan="5">No vehicles found.</td>
                </tr>
              ) : (
                filteredVehicles.map((vehicle, index) => {
                  const crm = vehicle.crmId ? crmMap.get(vehicle.crmId) : null;
                  return (
                    <tr key={vehicle.id}>
                      <td>{index + 1}</td>
                      <td>{vehicle.vehicleNumber}</td>
                      <td>{vehicle.status}</td>
                      <td>
                        <select
                          className="form-select"
                          value={vehicle.crmId || ""}
                          onChange={(e) =>
                            handleAssign(vehicle.id, e.target.value || null)
                          }
                        >
                          <option value="">Unassigned</option>
                          {crms.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        {crm ? (
                          <div className="btn-row">
                            <span className="badge">
                              {crm.isActive ? "Active" : "Inactive"}
                            </span>
                            <button
                              className="btn btn-outline btn-compact"
                              onClick={() =>
                                handleToggleActive(crm.id, !crm.isActive)
                              }
                            >
                              {crm.isActive ? "Disable" : "Enable"}
                            </button>
                            <button
                              className="btn btn-danger btn-compact"
                              onClick={() => handleDelete(crm.id)}
                            >
                              Delete
                            </button>
                          </div>
                        ) : (
                          "—"
                        )}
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

export default CRM;
