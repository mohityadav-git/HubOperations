import { useEffect, useMemo, useState } from "react";
import {
  fetchDrivers,
  fetchDriverPayouts,
  upsertDriverPayout,
} from "../localData";

function DriverPayout() {
  const [drivers, setDrivers] = useState([]);
  const [entries, setEntries] = useState({});
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1)
      .toISOString()
      .slice(0, 10);
  });
  const [toDate, setToDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth() + 1, 0)
      .toISOString()
      .slice(0, 10);
  });
  const [loading, setLoading] = useState(false);
  const [expandedId, setExpandedId] = useState("");
  const [savingId, setSavingId] = useState("");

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
        alert("Failed to load drivers for payout.");
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const loadPayouts = async (range = { from: fromDate, to: toDate }) => {
    setLoading(true);
    try {
      const payouts = await fetchDriverPayouts(range);
      const map = {};
      (payouts || []).forEach((p) => {
        map[p.driver_id] = { ...p };
      });
      setEntries(map);
    } catch (err) {
      console.error(err);
      alert("Failed to load payouts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (fromDate && toDate) {
      loadPayouts();
    }
  }, []);

  const handleEntryChange = (driverId, field, value) => {
    setEntries((prev) => ({
      ...prev,
      [driverId]: {
        ...(prev[driverId] || {}),
        [field]: value,
      },
    }));
  };

  const rows = useMemo(() => {
    const q = search.toLowerCase().trim();
    return drivers.filter((d) => {
      if (!q) return true;
      return (
        (d.id || "").toLowerCase().includes(q) ||
        (d.name || "").toLowerCase().includes(q) ||
        (d.phoneNumber || "").toLowerCase().includes(q)
      );
    });
  }, [drivers, search]);

  const getNumber = (value) => {
    const num = Number(value);
    return Number.isFinite(num) ? num : 0;
  };

  const computeDerived = (entry) => {
    const uberEarning = getNumber(entry.uber_earning);
    const tripsDone = getNumber(entry.trips_done);
    const rentalTrips = getNumber(entry.rental_trips);
    const tripBasedRevenue =
      tripsDone > 200 ? Math.max(0, tripsDone - 200) * 100 : 0;
    const otherRevenue = getNumber(entry.other_revenue);
    const grossRevenue = uberEarning + otherRevenue + tripBasedRevenue;
    const sharePercent =
      uberEarning > 125000 ? 55 : uberEarning > 105000 ? 48 : 42;
    const driverPartnerShare = (uberEarning * sharePercent) / 100;

    const totalIncome =
      driverPartnerShare +
      getNumber(entry.tip) +
      getNumber(entry.joining_bonus) +
      getNumber(entry.referral) +
      getNumber(entry.attendance_bonus) +
      getNumber(entry.trip_incentive) +
      getNumber(entry.adjustments) +
      tripBasedRevenue +
      otherRevenue;

    const totalDeduction =
      getNumber(entry.traffic_challan) +
      getNumber(entry.uniform) +
      getNumber(entry.security_deposit) +
      getNumber(entry.accidental_charges) +
      getNumber(entry.ar_penalty) +
      getNumber(entry.dco) +
      getNumber(entry.other_penalty) +
      getNumber(entry.advance) +
      getNumber(entry.last_month_negative_balance) +
      getNumber(entry.sd_home_allocation) +
      getNumber(entry.tds) +
      getNumber(entry.dc_dirc_penalty) +
      getNumber(entry.less_trip_penalty) +
      getNumber(entry.less_login_hr_penalty);

    const netPayable = totalIncome - totalDeduction;
    const totalRemainingCash =
      getNumber(entry.uber_cash_collected) - getNumber(entry.tid_deposited);
    const totalCashWithDriver = totalRemainingCash;

    return {
      uberEarning,
      tripsDone,
      rentalTrips,
      totalTrips: tripsDone + rentalTrips,
      tripBasedRevenue,
      otherRevenue,
      grossRevenue,
      sharePercent,
      driverPartnerShare,
      totalIncome,
      totalDeduction,
      netPayable,
      totalRemainingCash,
      totalCashWithDriver,
    };
  };

  const totals = useMemo(() => {
    let payoutTotal = 0;
    let remainingCashTotal = 0;
    rows.forEach((driver) => {
      const entry = entries[driver.id] || {};
      const derived = computeDerived(entry);
      payoutTotal += derived.netPayable;
      remainingCashTotal += derived.totalRemainingCash;
    });
    return { payoutTotal, remainingCashTotal };
  }, [rows, entries]);

  const handleSave = async (driverId) => {
    if (!fromDate || !toDate) {
      alert("Select a From and To date first.");
      return;
    }

    setSavingId(driverId);
    try {
      const entry = entries[driverId] || {};
      const payload = {
        driver_id: driverId,
        from_date: fromDate,
        to_date: toDate,
        days_online: entry.days_online || null,
        rating: entry.rating || null,
        acceptance_rate: entry.acceptance_rate || null,
        cancellation_rate: entry.cancellation_rate || null,
        dc_count: entry.dc_count || null,
        dirc_count: entry.dirc_count || null,
        total_login_hours: entry.total_login_hours || null,
        trips_done: entry.trips_done || null,
        rental_trips: entry.rental_trips || null,
        uber_earning: entry.uber_earning || null,
        other_revenue: entry.other_revenue || null,
        tip: entry.tip || null,
        joining_bonus: entry.joining_bonus || null,
        referral: entry.referral || null,
        attendance_bonus: entry.attendance_bonus || null,
        trip_incentive: entry.trip_incentive || null,
        adjustments: entry.adjustments || null,
        traffic_challan: entry.traffic_challan || null,
        uniform: entry.uniform || null,
        security_deposit: entry.security_deposit || null,
        accidental_charges: entry.accidental_charges || null,
        ar_penalty: entry.ar_penalty || null,
        dco: entry.dco || null,
        other_penalty: entry.other_penalty || null,
        advance: entry.advance || null,
        last_month_negative_balance: entry.last_month_negative_balance || null,
        sd_home_allocation: entry.sd_home_allocation || null,
        tds: entry.tds || null,
        dc_dirc_penalty: entry.dc_dirc_penalty || null,
        less_trip_penalty: entry.less_trip_penalty || null,
        less_login_hr_penalty: entry.less_login_hr_penalty || null,
        uber_cash_collected: entry.uber_cash_collected || null,
        excess_payout_recovery: entry.excess_payout_recovery || null,
        petty_cash_advance_taken: entry.petty_cash_advance_taken || null,
        upi_deposited: entry.upi_deposited || null,
        tid_deposited: entry.tid_deposited || null,
        cash_deposited: entry.cash_deposited || null,
        toll_credit: entry.toll_credit || null,
        parking_credit: entry.parking_credit || null,
        misc_credit: entry.misc_credit || null,
        cng: entry.cng || null,
        fuel_used_hp_card: entry.fuel_used_hp_card || null,
        credit_adjustment: entry.credit_adjustment || null,
        toll_refund: entry.toll_refund || null,
        debit_adjustment: entry.debit_adjustment || null,
      };

      const saved = await upsertDriverPayout(payload);
      setEntries((prev) => ({
        ...prev,
        [driverId]: {
          ...prev[driverId],
          ...saved,
        },
      }));
    } catch (err) {
      console.error(err);
      alert("Failed to save payout.");
    } finally {
      setSavingId("");
    }
  };

  const handleApplyFilters = () => {
    if (!fromDate || !toDate) {
      alert("Select both From and To dates.");
      return;
    }
    if (fromDate > toDate) {
      alert("From date cannot be after To date.");
      return;
    }
    loadPayouts({ from: fromDate, to: toDate });
  };

  return (
    <>
      <h2 className="page-title">Driver Payout</h2>

      <div className="card">
        <div className="form-grid">
          <div className="form-field">
            <label className="form-label">From</label>
            <input
              type="date"
              className="form-input"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label className="form-label">To</label>
            <input
              type="date"
              className="form-input"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label className="form-label">Search</label>
            <input
              type="text"
              className="form-input"
              placeholder="Search by UUID, name, phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="form-field" style={{ alignSelf: "flex-end" }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={handleApplyFilters}
              disabled={loading}
            >
              {loading ? "Loading..." : "Apply Filters"}
            </button>
          </div>
        </div>
        <div className="crm-filter-hint">
          Date range is saved with each payout entry.
        </div>
      </div>

      <div className="card">
        <div className="crm-stats-row">
          <div className="crm-stat">
            <div className="crm-stat-label">Total Payout</div>
            <div className="crm-stat-value">{totals.payoutTotal}</div>
            <div className="crm-stat-sub">Current view</div>
          </div>
          <div className="crm-stat">
            <div className="crm-stat-label">Remaining Cash</div>
            <div className="crm-stat-value">{totals.remainingCashTotal}</div>
            <div className="crm-stat-sub">Uber cash - TID deposit</div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>UUID</th>
                <th>Name</th>
                <th>Phone Number</th>
                <th>Net Payable</th>
                <th>Remaining Cash</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {!rows.length ? (
                <tr className="empty-row">
                  <td colSpan={6}>
                    {loading ? "Loading..." : "No drivers found."}
                  </td>
                </tr>
              ) : (
                rows.map((driver) => {
                  const entry = entries[driver.id] || {};
                  const derived = computeDerived(entry);
                  const isExpanded = expandedId === driver.id;

                  return (
                    <>
                      <tr key={driver.id}>
                        <td>{driver.id}</td>
                        <td>{driver.name}</td>
                        <td>{driver.phoneNumber || "-"}</td>
                        <td style={{ fontWeight: 700 }}>{derived.netPayable}</td>
                        <td style={{ fontWeight: 700 }}>
                          {derived.totalRemainingCash}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-outline btn-compact"
                            onClick={() =>
                              setExpandedId(isExpanded ? "" : driver.id)
                            }
                          >
                            {isExpanded ? "Hide" : "View"}
                          </button>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr>
                          <td colSpan={6}>
                            <div
                              style={{
                                padding: "12px 4px",
                                display: "grid",
                                gap: 16,
                              }}
                            >
                              <div className="form-grid">
                                <div className="form-field">
                                  <label className="form-label">Days Online</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.days_online || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "days_online",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">Rating</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.rating || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "rating",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">
                                    Acceptance Rate (%)
                                  </label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.acceptance_rate || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "acceptance_rate",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">
                                    Cancellation Rate (%)
                                  </label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.cancellation_rate || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "cancellation_rate",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">DC Count</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.dc_count || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "dc_count",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">DIRC Count</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.dirc_count || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "dirc_count",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">
                                    Total Login Hours
                                  </label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.total_login_hours || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "total_login_hours",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                              </div>
                              <div className="form-grid">
                                <div className="form-field">
                                  <label className="form-label">Trips Done</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.trips_done || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "trips_done",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">Rental Trips</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.rental_trips || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "rental_trips",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">Total Trips</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={derived.totalTrips}
                                    disabled
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">Uber Earning</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.uber_earning || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "uber_earning",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">
                                    Trip Based Revenue
                                  </label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={derived.tripBasedRevenue}
                                    disabled
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">Other Revenue</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.other_revenue || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "other_revenue",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">
                                    Share % (auto)
                                  </label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={derived.sharePercent}
                                    disabled
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">
                                    Driver Partner Share
                                  </label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={derived.driverPartnerShare}
                                    disabled
                                  />
                                </div>
                              </div>
                              <div className="form-grid">
                                <div className="form-field">
                                  <label className="form-label">TIP</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.tip || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "tip",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">Joining Bonus</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.joining_bonus || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "joining_bonus",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">Referral</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.referral || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "referral",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">Attendance Bonus</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.attendance_bonus || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "attendance_bonus",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">Trip Incentive</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.trip_incentive || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "trip_incentive",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">Adjustments</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.adjustments || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "adjustments",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                              </div>
                              <div className="form-grid">
                                <div className="form-field">
                                  <label className="form-label">
                                    Traffic Challan
                                  </label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.traffic_challan || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "traffic_challan",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">Uniform</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.uniform || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "uniform",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">
                                    Security Deposit
                                  </label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.security_deposit || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "security_deposit",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">
                                    Accidental Charges
                                  </label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.accidental_charges || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "accidental_charges",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">AR Penalty</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.ar_penalty || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "ar_penalty",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">DCO</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.dco || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "dco",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">Other Penalty</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.other_penalty || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "other_penalty",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">Advance</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.advance || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "advance",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">
                                    Last Month Negative Balance
                                  </label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.last_month_negative_balance || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "last_month_negative_balance",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">
                                    SD Home Allocation
                                  </label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.sd_home_allocation || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "sd_home_allocation",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">TDS (1%)</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.tds || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "tds",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">
                                    DC + DIRC Penalty
                                  </label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.dc_dirc_penalty || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "dc_dirc_penalty",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">
                                    Less Trip Penalty
                                  </label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.less_trip_penalty || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "less_trip_penalty",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">
                                    Less Login Hr Penalty
                                  </label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.less_login_hr_penalty || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "less_login_hr_penalty",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                              </div>
                              <div className="form-grid">
                                <div className="form-field">
                                  <label className="form-label">
                                    Uber Cash Collected
                                  </label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.uber_cash_collected || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "uber_cash_collected",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">
                                    Excess Payout Recovery
                                  </label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.excess_payout_recovery || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "excess_payout_recovery",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">
                                    Petty Cash Advance Taken
                                  </label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.petty_cash_advance_taken || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "petty_cash_advance_taken",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">UPI Deposited</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.upi_deposited || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "upi_deposited",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">TID Deposited</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.tid_deposited || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "tid_deposited",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">Cash Deposited</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.cash_deposited || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "cash_deposited",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">Toll Credit</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.toll_credit || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "toll_credit",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">Parking Credit</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.parking_credit || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "parking_credit",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">Misc Credit</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.misc_credit || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "misc_credit",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">CNG</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.cng || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "cng",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">
                                    Fuel Used by HP Card
                                  </label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.fuel_used_hp_card || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "fuel_used_hp_card",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">
                                    Credit Adjustment
                                  </label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.credit_adjustment || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "credit_adjustment",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">Toll Refund</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.toll_refund || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "toll_refund",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">Debit Adjustment</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={entry.debit_adjustment || ""}
                                    onChange={(e) =>
                                      handleEntryChange(
                                        driver.id,
                                        "debit_adjustment",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                              </div>
                              <div className="form-grid">
                                <div className="form-field">
                                  <label className="form-label">Total Income</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={derived.totalIncome}
                                    disabled
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">Total Deduction</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={derived.totalDeduction}
                                    disabled
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">Net Payable</label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={derived.netPayable}
                                    disabled
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">
                                    Total Remaining Cash
                                  </label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={derived.totalRemainingCash}
                                    disabled
                                  />
                                </div>
                                <div className="form-field">
                                  <label className="form-label">
                                    Total Cash With Driver
                                  </label>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={derived.totalCashWithDriver}
                                    disabled
                                  />
                                </div>
                              </div>

                              <div className="btn-row">
                                <button
                                  type="button"
                                  className="btn btn-primary"
                                  onClick={() => handleSave(driver.id)}
                                  disabled={savingId === driver.id}
                                >
                                  {savingId === driver.id ? "Saving..." : "Save Payout"}
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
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

export default DriverPayout;
