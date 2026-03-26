const NAV_LINKS = [
  { key: "dashboard", label: "Dashboard" },
  { key: "vehicle-dashboard", label: "Vehicle Dashboard" },
  { key: "mark", label: "Attendance" },
  { key: "drivers", label: "Drivers" },
  { key: "vehicles", label: "Vehicles" },
  { key: "maintenance", label: "Maintenance" },
  { key: "collection", label: "Collection" },
  { key: "cash-collection", label: "Cash Collection" },
  { key: "penalty", label: "Penalty" },
  { key: "driver-payout", label: "Driver Payout" },
  { key: "issued-items", label: "Issued Items" },
  { key: "crm", label: "CRM" },
  { key: "quality-check", label: "Quality Check" },
];

function Navbar({ activeTab, onChangeTab }) {
  return (
    <div className="navbar">
      <div className="navbar-inner">
        <div className="nav-brand">
          <div className="nav-avatar">HB</div>
          <div>
            <div className="nav-title">Fleet Pro</div>
            <div className="nav-subtitle">Operations control</div>
          </div>
        </div>

        <div className="nav-links">
          {NAV_LINKS.map((link) => (
            <button
              key={link.key}
              className={`nav-link ${
                activeTab === link.key ? "nav-link-active" : ""
              }`}
              onClick={() => onChangeTab(link.key)}
            >
              {link.label}
            </button>
          ))}
        </div>

        <div className="nav-status">
          <span className="nav-status-dot" />
          Live
        </div>
      </div>
    </div>
  );
}

export default Navbar;
