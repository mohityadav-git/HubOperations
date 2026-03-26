import { useEffect, useMemo, useState } from "react";
import { createQualityCheck, fetchQualityChecks, fetchVehicles } from "../localData";

function QualityCheck() {
  const [vehicles, setVehicles] = useState([]);
  const [checks, setChecks] = useState([]);
  const [vehicleId, setVehicleId] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [damageNotes, setDamageNotes] = useState("");

  const [water, setWater] = useState(false);
  const [umbrella, setUmbrella] = useState(false);
  const [tissueBox, setTissueBox] = useState(false);
  const [tissue, setTissue] = useState(false);
  const [dangler, setDangler] = useState(false);
  const [brandingLogo, setBrandingLogo] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const [vehicleList, qcList] = await Promise.all([
          fetchVehicles(),
          fetchQualityChecks(),
        ]);
        setVehicles(vehicleList || []);
        setChecks(qcList || []);
      } catch (err) {
        console.error(err);
        alert("Failed to load quality checks.");
      }
    };

    load();
  }, []);

  const vehicleMap = useMemo(() => {
    const map = new Map();
    vehicles.forEach((v) => map.set(v.id, v));
    return map;
  }, [vehicles]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!vehicleId) return alert("Please select a vehicle.");
    if (!date) return alert("Date required.");

    const vehicle = vehicleMap.get(vehicleId);
    if (!vehicle) return alert("Invalid vehicle selected.");

    const payload = {
      vehicleId,
      vehicleNumber: vehicle.vehicleNumber,
      date,
      water,
      umbrella,
      tissueBox,
      tissue,
      dangler,
      brandingLogo,
      damageNotes: damageNotes.trim(),
    };

    try {
      await createQualityCheck(payload);
      setChecks((prev) => [
        {
          ...payload,
          id: `qc-${Date.now()}`,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      setVehicleId("");
      setDamageNotes("");
      setWater(false);
      setUmbrella(false);
      setTissueBox(false);
      setTissue(false);
      setDangler(false);
      setBrandingLogo(false);
    } catch (err) {
      console.error(err);
      alert("Failed to save quality check.");
    }
  };

  return (
    <>
      <h2 className="page-title">Quality Check</h2>

      <div className="card">
        <form className="quality-form" onSubmit={handleSubmit}>
          <div className="form-field">
            <label className="form-label">Vehicle *</label>
            <select
              className="form-select"
              value={vehicleId}
              onChange={(e) => setVehicleId(e.target.value)}
            >
              <option value="">Select vehicle</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.vehicleNumber}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">Date *</label>
            <input
              className="form-input"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          <div className="quality-checklist">
            <div className="quality-checklist-title">Checklist</div>
            <label className="quality-check">
              <input
                type="checkbox"
                checked={water}
                onChange={(e) => setWater(e.target.checked)}
              />
              <span>Water</span>
            </label>
            <label className="quality-check">
              <input
                type="checkbox"
                checked={umbrella}
                onChange={(e) => setUmbrella(e.target.checked)}
              />
              <span>Umbrella</span>
            </label>
            <label className="quality-check">
              <input
                type="checkbox"
                checked={tissueBox}
                onChange={(e) => setTissueBox(e.target.checked)}
              />
              <span>Tissue Box</span>
            </label>
            <label className="quality-check">
              <input
                type="checkbox"
                checked={tissue}
                onChange={(e) => setTissue(e.target.checked)}
              />
              <span>Tissue</span>
            </label>
            <label className="quality-check">
              <input
                type="checkbox"
                checked={dangler}
                onChange={(e) => setDangler(e.target.checked)}
              />
              <span>Dangler</span>
            </label>
            <label className="quality-check">
              <input
                type="checkbox"
                checked={brandingLogo}
                onChange={(e) => setBrandingLogo(e.target.checked)}
              />
              <span>Branding Logo</span>
            </label>
          </div>

          <div className="form-field quality-damage">
            <label className="form-label">Damage Notes</label>
            <textarea
              className="form-input"
              value={damageNotes}
              onChange={(e) => setDamageNotes(e.target.value)}
              placeholder="Any damage observed"
              rows={3}
            />
          </div>

          <div className="form-field quality-submit">
            <button className="btn btn-primary">Save Check</button>
          </div>
        </form>
      </div>

      <div className="card">
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>#</th>
                <th>Date</th>
                <th>Vehicle</th>
                <th>Water</th>
                <th>Umbrella</th>
                <th>Tissue Box</th>
                <th>Tissue</th>
                <th>Dangler</th>
                <th>Branding</th>
                <th>Damage</th>
              </tr>
            </thead>
            <tbody>
              {!checks.length ? (
                <tr className="empty-row">
                  <td colSpan="10">No quality checks yet.</td>
                </tr>
              ) : (
                checks.map((c, index) => (
                  <tr key={c.id || index}>
                    <td>{index + 1}</td>
                    <td>{c.date}</td>
                    <td>{c.vehicleNumber}</td>
                    <td>{c.water ? "Yes" : "No"}</td>
                    <td>{c.umbrella ? "Yes" : "No"}</td>
                    <td>{c.tissueBox ? "Yes" : "No"}</td>
                    <td>{c.tissue ? "Yes" : "No"}</td>
                    <td>{c.dangler ? "Yes" : "No"}</td>
                    <td>{c.brandingLogo ? "Yes" : "No"}</td>
                    <td>{c.damageNotes || "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

export default QualityCheck;
