import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { fetchCrms, fetchVehicles } from "../localData";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Legend,
  Cell,
  LabelList,
} from "recharts";

const STATUS_LABELS = {
  on_road: "On Road",
  in_hub: "In Hub",
  maintenance: "Maintenance",
  dco: "DCO",
  home_operated: "Home Operated",
};

const STATUS_COLORS = ["#2563eb", "#16a34a", "#f97316", "#7c3aed", "#0ea5e9"];

function VehicleDashboard() {
  const [vehicles, setVehicles] = useState([]);
  const [fromEmployee, setFromEmployee] = useState("");
  const [toEmployee, setToEmployee] = useState("");
  const [crms, setCrms] = useState([]);
  const [crmFilter, setCrmFilter] = useState("all");

  useEffect(() => {
    const load = async () => {
      try {
        const [list, crmList] = await Promise.all([
          fetchVehicles(),
          fetchCrms(),
        ]);
        setVehicles(list || []);
        setCrms(crmList || []);
      } catch (err) {
        console.error(err);
        alert("Failed to load vehicle dashboard data.");
      }
    };

    load();
  }, []);

  const filteredVehicles = useMemo(() => {
    if (crmFilter === "all") return vehicles;
    if (crmFilter === "unassigned") {
      return vehicles.filter((v) => !v.crmId);
    }
    return vehicles.filter((v) => v.crmId === crmFilter);
  }, [vehicles, crmFilter]);

  const statusCounts = useMemo(() => {
    const counts = {
      total: filteredVehicles.length,
      on_road: 0,
      in_hub: 0,
      maintenance: 0,
      dco: 0,
      home_operated: 0,
    };

    filteredVehicles.forEach((v) => {
      const key = v.status || "in_hub";
      counts[key] = (counts[key] || 0) + 1;
    });

    return counts;
  }, [filteredVehicles]);

  const chartData = useMemo(() => {
    return Object.entries(STATUS_LABELS).map(([key, label]) => ({
      status: label,
      value: statusCounts[key] || 0,
    }));
  }, [statusCounts]);

  const handleHandover = () => {
    if (!fromEmployee.trim() || !toEmployee.trim()) {
      alert("Please enter both From and To employee names.");
      return;
    }

    if (!vehicles.length) {
      alert("No vehicles available to include in the handover.");
      return;
    }

    const now = new Date();
    const handoverRows = vehicles.map((v, index) => ({
      "#": index + 1,
      Vehicle: v.vehicleNumber,
      Status: STATUS_LABELS[v.status || "in_hub"] || "In Hub",
      "PDF Name": v.pdfName || "",
      "Assigned Driver": v.assignedDriver || "",
    }));

    const meta = [
      { Field: "From", Value: fromEmployee.trim() },
      { Field: "To", Value: toEmployee.trim() },
      { Field: "Date/Time", Value: now.toLocaleString() },
      { Field: "Total Vehicles", Value: vehicles.length },
      { Field: "On Road", Value: statusCounts.on_road || 0 },
      { Field: "In Hub", Value: statusCounts.in_hub || 0 },
      { Field: "Maintenance", Value: statusCounts.maintenance || 0 },
      { Field: "DCO", Value: statusCounts.dco || 0 },
      { Field: "Home Operated", Value: statusCounts.home_operated || 0 },
    ];

    const wb = XLSX.utils.book_new();
    const wsMeta = XLSX.utils.json_to_sheet(meta);
    XLSX.utils.book_append_sheet(wb, wsMeta, "Handover Info");

    const ws = XLSX.utils.json_to_sheet(handoverRows);
    XLSX.utils.book_append_sheet(wb, ws, "Vehicles");

    XLSX.writeFile(
      wb,
      `vehicle_handover_${fromEmployee.trim()}_to_${toEmployee
        .trim()
        .replace(/\s+/g, "_")}.xlsx`
    );
  };

  return (
    <>
      <h2 className="page-title">Vehicle Dashboard</h2>

      <div className="vehicle-dashboard-grid">
        <div className="veh-count veh-total">
          <span className="veh-label">Total</span>
          <span className="veh-value">{statusCounts.total}</span>
        </div>
        <div className="veh-count veh-onroad">
          <span className="veh-label">On Road</span>
          <span className="veh-value">{statusCounts.on_road}</span>
        </div>
        <div className="veh-count veh-inhub">
          <span className="veh-label">In Hub</span>
          <span className="veh-value">{statusCounts.in_hub}</span>
        </div>
        <div className="veh-count veh-maintenance">
          <span className="veh-label">Maintenance</span>
          <span className="veh-value">{statusCounts.maintenance}</span>
        </div>
        <div className="veh-count veh-dco">
          <span className="veh-label">DCO</span>
          <span className="veh-value">{statusCounts.dco}</span>
        </div>
        <div className="veh-count veh-home">
          <span className="veh-label">Home Operated</span>
          <span className="veh-value">{statusCounts.home_operated}</span>
        </div>
      </div>

      <div className="card" style={{ border: "none", boxShadow: "none" }}>
        <div className="chart-title">Status Overview</div>
        <div className="chart-subtitle">Current vehicle counts by status</div>
        {filteredVehicles.length === 0 ? (
          <div className="chart-empty">No vehicles found.</div>
        ) : (
          <div style={{ width: "100%", height: 340, marginTop: 8 }}>
            <ResponsiveContainer>
              <BarChart
                data={chartData}
                margin={{ top: 10, right: 16, left: 0, bottom: 10 }}
              >
                <XAxis dataKey="status" />
                <YAxis
                  allowDecimals={false}
                  domain={[0, (dataMax) => dataMax + 200]}
                />
                <Legend />
                <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                  {chartData.map((_, idx) => (
                    <Cell
                      key={idx}
                      fill={STATUS_COLORS[idx % STATUS_COLORS.length]}
                    />
                  ))}
                  <LabelList dataKey="value" position="top" />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="card">
        <div className="form-grid">
          <div className="form-field">
            <label className="form-label">CRM Filter</label>
            <select
              className="form-select"
              value={crmFilter}
              onChange={(e) => setCrmFilter(e.target.value)}
            >
              <option value="all">All CRMs</option>
              <option value="unassigned">Unassigned</option>
              {crms.map((crm) => (
                <option key={crm.id} value={crm.id}>
                  {crm.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div style={{ fontSize: "0.8rem", color: "#6b7280", marginTop: 8 }}>
          Dashboard stats and chart update based on CRM selection.
        </div>
      </div>

      <div className="card">
        <div className="form-grid">
          <div className="form-field">
            <label className="form-label">From Employee</label>
            <input
              className="form-input"
              value={fromEmployee}
              onChange={(e) => setFromEmployee(e.target.value)}
              placeholder="Employee handing over"
            />
          </div>
          <div className="form-field">
            <label className="form-label">To Employee</label>
            <input
              className="form-input"
              value={toEmployee}
              onChange={(e) => setToEmployee(e.target.value)}
              placeholder="Employee receiving handover"
            />
          </div>
        </div>
        <div className="btn-row">
          <button className="btn btn-primary" onClick={handleHandover}>
            Generate Handover
          </button>
        </div>
        <div style={{ fontSize: "0.8rem", color: "#6b7280", marginTop: 8 }}>
          Generates an Excel handover file with current vehicle list and status.
        </div>
      </div>
    </>
  );
}

export default VehicleDashboard;
