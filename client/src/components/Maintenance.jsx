import { useEffect, useMemo, useState } from "react";
import { fetchVehicles, updateVehicle } from "../localData";

function Maintenance() {
  const [vehicles, setVehicles] = useState([]);
  const [search, setSearch] = useState("");
  const [edits, setEdits] = useState({});

  useEffect(() => {
    const load = async () => {
      try {
        const list = await fetchVehicles();
        setVehicles(list || []);
      } catch (err) {
        console.error(err);
        alert("Failed to load vehicles for maintenance.");
      }
    };

    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return (vehicles || [])
      .filter((v) => (v.status || "") === "maintenance")
      .filter((v) => {
        if (!q) return true;
        return (v.vehicleNumber || "").toLowerCase().includes(q);
      });
  }, [vehicles, search]);

  const fileToDataUrl = (file) => {
    return new Promise((resolve, reject) => {
      if (!file) return resolve(null);
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });
  };

  const openDataUrl = (d) => {
    if (!d) return;
    const win = window.open();
    win.document.write(
      `<iframe src="${d}" style="width:100%;height:100%;border:0;"></iframe>`
    );
  };

  const handleChange = (id, field, value) => {
    setEdits((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] || {}),
        [field]: value,
      },
    }));
  };

  const handleSave = async (vehicle) => {
    const next = edits[vehicle.id] || {};
    try {
      const jobCardDataUrl = await fileToDataUrl(next.jobCardFile);
      const payload = {
        maintenanceReason:
          typeof next.maintenanceReason === "string"
            ? next.maintenanceReason
            : vehicle.maintenanceReason || "",
        maintenanceEta: next.maintenanceEta ?? vehicle.maintenanceEta ?? null,
        jobCardDataUrl,
        jobCardName: next.jobCardFile?.name || "",
      };

      await updateVehicle(vehicle.id, payload);

      setVehicles((prev) =>
        prev.map((v) =>
          v.id === vehicle.id
            ? {
                ...v,
                maintenanceReason: payload.maintenanceReason,
                maintenanceEta: payload.maintenanceEta,
                jobCardUrl: payload.jobCardDataUrl || v.jobCardUrl,
                jobCardName: payload.jobCardName || v.jobCardName,
              }
            : v
        )
      );

      setEdits((prev) => {
        const copy = { ...prev };
        delete copy[vehicle.id];
        return copy;
      });
    } catch (err) {
      console.error(err);
      alert("Failed to update maintenance details.");
    }
  };

  return (
    <>
      <h2 className="page-title">Maintenance</h2>

      <div className="card" style={{ padding: "16px" }}>
        <input
          type="text"
          className="form-input"
          placeholder="Search by vehicle number..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="card">
        {!filtered.length ? (
          <p style={{ fontSize: "0.9rem", color: "#6b7280" }}>
            No vehicles currently under maintenance.
          </p>
        ) : (
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Vehicle</th>
                  <th>Reason</th>
                  <th>ETA</th>
                  <th>Job Card</th>
                  <th>Update</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((v, index) => (
                  <tr key={v.id}>
                    <td>{index + 1}</td>
                    <td>{v.vehicleNumber}</td>
                    <td>
                      <input
                        className="form-input"
                        value={
                          edits[v.id]?.maintenanceReason ??
                          v.maintenanceReason ??
                          ""
                        }
                        onChange={(e) =>
                          handleChange(v.id, "maintenanceReason", e.target.value)
                        }
                        placeholder="Reason for maintenance"
                      />
                    </td>
                    <td>
                      <input
                        type="datetime-local"
                        className="form-input"
                        value={
                          edits[v.id]?.maintenanceEta ??
                          (v.maintenanceEta || "").slice(0, 16)
                        }
                        onChange={(e) =>
                          handleChange(v.id, "maintenanceEta", e.target.value)
                        }
                      />
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <input
                          className="form-input"
                          type="file"
                          accept="application/pdf,image/*"
                          onChange={(e) =>
                            handleChange(v.id, "jobCardFile", e.target.files[0])
                          }
                        />
                        {v.jobCardUrl && (
                          <button
                            className="btn btn-outline"
                            onClick={() => openDataUrl(v.jobCardUrl)}
                          >
                            View
                          </button>
                        )}
                      </div>
                    </td>
                    <td>
                      <button
                        className="btn btn-primary"
                        onClick={() => handleSave(v)}
                      >
                        Save
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

export default Maintenance;
