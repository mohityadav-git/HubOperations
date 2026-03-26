import React, { useState } from "react";
import "./App.css";

import Navbar from "./components/Navbar";
import Dashboard from "./components/Dashboard";
import VehicleDashboard from "./components/VehicleDashboard";
import MarkAttendance from "./components/MarkAttendance";
import DriversList from "./components/DriversList";
import Vehicles from "./components/Vehicles";
import Maintenance from "./components/Maintenance";
import Collection from "./components/Collection";
import IssuedItems from "./components/IssuedItems";
import CashCollection from "./components/CashCollection";
import Penalty from "./components/Penalty";
import DriverPayout from "./components/DriverPayout";
import CRM from "./components/CRM";
import QualityCheck from "./components/QualityCheck";

function App() {
  const [activeTab, setActiveTab] = useState("dashboard");

  return (
    <>
      <Navbar activeTab={activeTab} onChangeTab={setActiveTab} />

      {activeTab === "dashboard" && <Dashboard />}
      {activeTab === "vehicle-dashboard" && <VehicleDashboard />}
      {activeTab === "mark" && <MarkAttendance />}
      {activeTab === "drivers" && <DriversList />}
      {activeTab === "vehicles" && <Vehicles />}
      {activeTab === "maintenance" && <Maintenance />}
      {activeTab === "collection" && <Collection />}
      {activeTab === "cash-collection" && <CashCollection />}
      {activeTab === "penalty" && <Penalty />}
      {activeTab === "driver-payout" && <DriverPayout />}
      {activeTab === "issued-items" && <IssuedItems />}
      {activeTab === "crm" && <CRM />}
      {activeTab === "quality-check" && <QualityCheck />}
    </>
  );
}

export default App;
