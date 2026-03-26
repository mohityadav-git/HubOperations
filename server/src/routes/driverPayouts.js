const express = require("express");
const router = express.Router();
const { sql, pool, poolConnect } = require("../config/db");

const toNumber = (value) => {
  if (value === null || value === undefined || value === "") return 0;
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
};

const getSharePercent = (uberEarning) => {
  if (uberEarning > 125000) return 55;
  if (uberEarning > 105000) return 48;
  return 42;
};

const computePayout = (payload) => {
  const uberEarning = toNumber(payload.uberEarning);
  const tripsDone = toNumber(payload.tripsDone);
  const rentalTrips = toNumber(payload.rentalTrips);

  const tripBasedRevenue =
    tripsDone > 200 ? Math.max(0, tripsDone - 200) * 100 : 0;

  const otherRevenue = toNumber(payload.otherRevenue);
  const grossRevenue = uberEarning + otherRevenue + tripBasedRevenue;
  const sharePercent = getSharePercent(uberEarning);
  const driverPartnerShare = (uberEarning * sharePercent) / 100;

  const totalIncome =
    driverPartnerShare +
    toNumber(payload.tip) +
    toNumber(payload.joiningBonus) +
    toNumber(payload.referral) +
    toNumber(payload.attendanceBonus) +
    toNumber(payload.tripIncentive) +
    toNumber(payload.adjustments) +
    tripBasedRevenue +
    otherRevenue;

  const totalDeduction =
    toNumber(payload.trafficChallan) +
    toNumber(payload.uniform) +
    toNumber(payload.securityDeposit) +
    toNumber(payload.accidentalCharges) +
    toNumber(payload.arPenalty) +
    toNumber(payload.dco) +
    toNumber(payload.otherPenalty) +
    toNumber(payload.advance) +
    toNumber(payload.lastMonthNegativeBalance) +
    toNumber(payload.sdHomeAllocation) +
    toNumber(payload.tds) +
    toNumber(payload.dcDircPenalty) +
    toNumber(payload.lessTripPenalty) +
    toNumber(payload.lessLoginHrPenalty);

  const netPayable = totalIncome - totalDeduction;

  const uberCashCollected = toNumber(payload.uberCashCollected);
  const tidDeposited = toNumber(payload.tidDeposited);
  const totalRemainingCash = uberCashCollected - tidDeposited;
  const totalCashWithDriver = totalRemainingCash;

  return {
    tripsDone,
    rentalTrips,
    totalTrips: tripsDone + rentalTrips,
    uberEarning,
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
      whereParts.push("p.FromDate >= @from AND p.ToDate <= @to");
    } else if (from) {
      whereParts.push("p.FromDate >= @from");
    } else if (to) {
      whereParts.push("p.ToDate <= @to");
    }
    if (driverId) {
      whereParts.push("p.DriverId = @driverId");
    }

    const where = whereParts.length ? `WHERE ${whereParts.join(" AND ")}` : "";

    const result = await request.query(`
      SELECT
        p.Id AS id,
        p.DriverId AS driver_id,
        p.FromDate AS from_date,
        p.ToDate AS to_date,
        p.DaysOnline AS days_online,
        p.Rating AS rating,
        p.AcceptanceRate AS acceptance_rate,
        p.CancellationRate AS cancellation_rate,
        p.DcCount AS dc_count,
        p.DircCount AS dirc_count,
        p.TotalLoginHours AS total_login_hours,
        p.TripsDone AS trips_done,
        p.RentalTrips AS rental_trips,
        p.TotalTrips AS total_trips,
        p.UberEarning AS uber_earning,
        p.TripBasedRevenue AS trip_based_revenue,
        p.OtherRevenue AS other_revenue,
        p.GrossRevenue AS gross_revenue,
        p.SharePercent AS share_percent,
        p.DriverPartnerShare AS driver_partner_share,
        p.Tip AS tip,
        p.JoiningBonus AS joining_bonus,
        p.Referral AS referral,
        p.AttendanceBonus AS attendance_bonus,
        p.TripIncentive AS trip_incentive,
        p.Adjustments AS adjustments,
        p.TrafficChallan AS traffic_challan,
        p.Uniform AS uniform,
        p.SecurityDeposit AS security_deposit,
        p.AccidentalCharges AS accidental_charges,
        p.ArPenalty AS ar_penalty,
        p.Dco AS dco,
        p.OtherPenalty AS other_penalty,
        p.Advance AS advance,
        p.LastMonthNegativeBalance AS last_month_negative_balance,
        p.SdHomeAllocation AS sd_home_allocation,
        p.Tds AS tds,
        p.DcDircPenalty AS dc_dirc_penalty,
        p.LessTripPenalty AS less_trip_penalty,
        p.LessLoginHrPenalty AS less_login_hr_penalty,
        p.UberCashCollected AS uber_cash_collected,
        p.ExcessPayoutRecovery AS excess_payout_recovery,
        p.PettyCashAdvanceTaken AS petty_cash_advance_taken,
        p.UpiDeposited AS upi_deposited,
        p.TidDeposited AS tid_deposited,
        p.CashDeposited AS cash_deposited,
        p.TollCredit AS toll_credit,
        p.ParkingCredit AS parking_credit,
        p.MiscCredit AS misc_credit,
        p.Cng AS cng,
        p.FuelUsedHpCard AS fuel_used_hp_card,
        p.CreditAdjustment AS credit_adjustment,
        p.TollRefund AS toll_refund,
        p.DebitAdjustment AS debit_adjustment,
        p.TotalIncome AS total_income,
        p.TotalDeduction AS total_deduction,
        p.NetPayable AS net_payable,
        p.TotalRemainingCash AS total_remaining_cash,
        p.TotalCashWithDriver AS total_cash_with_driver,
        p.CreatedAt AS created_at,
        p.UpdatedAt AS updated_at
      FROM dbo.DriverPayouts p
      ${where}
      ORDER BY p.FromDate DESC, p.DriverId
    `);

    res.json(result.recordset);
  } catch (err) {
    console.error("Error fetching driver payouts:", err);
    res.status(500).json({ message: "Error fetching driver payouts" });
  }
});

router.post("/", async (req, res) => {
  try {
    const payload = req.body || {};
    const { driver_id, from_date, to_date } = payload;

    if (!driver_id || !from_date || !to_date) {
      return res
        .status(400)
        .json({ message: "driver_id, from_date, to_date required" });
    }

    await poolConnect;

    const computed = computePayout({
      uberEarning: payload.uber_earning,
      tripsDone: payload.trips_done,
      rentalTrips: payload.rental_trips,
      otherRevenue: payload.other_revenue,
      tip: payload.tip,
      joiningBonus: payload.joining_bonus,
      referral: payload.referral,
      attendanceBonus: payload.attendance_bonus,
      tripIncentive: payload.trip_incentive,
      adjustments: payload.adjustments,
      trafficChallan: payload.traffic_challan,
      uniform: payload.uniform,
      securityDeposit: payload.security_deposit,
      accidentalCharges: payload.accidental_charges,
      arPenalty: payload.ar_penalty,
      dco: payload.dco,
      otherPenalty: payload.other_penalty,
      advance: payload.advance,
      lastMonthNegativeBalance: payload.last_month_negative_balance,
      sdHomeAllocation: payload.sd_home_allocation,
      tds: payload.tds,
      dcDircPenalty: payload.dc_dirc_penalty,
      lessTripPenalty: payload.less_trip_penalty,
      lessLoginHrPenalty: payload.less_login_hr_penalty,
      uberCashCollected: payload.uber_cash_collected,
      tidDeposited: payload.tid_deposited,
    });

    const request = pool.request();
    request.input("driverId", sql.NVarChar(50), driver_id);
    request.input("fromDate", sql.Date, from_date);
    request.input("toDate", sql.Date, to_date);
    request.input("daysOnline", sql.Int, payload.days_online ?? null);
    request.input("rating", sql.Decimal(4, 2), payload.rating ?? null);
    request.input(
      "acceptanceRate",
      sql.Decimal(5, 2),
      payload.acceptance_rate ?? null
    );
    request.input(
      "cancellationRate",
      sql.Decimal(5, 2),
      payload.cancellation_rate ?? null
    );
    request.input("dcCount", sql.Int, payload.dc_count ?? null);
    request.input("dircCount", sql.Int, payload.dirc_count ?? null);
    request.input(
      "totalLoginHours",
      sql.Decimal(10, 2),
      payload.total_login_hours ?? null
    );
    request.input("tripsDone", sql.Int, computed.tripsDone || null);
    request.input("rentalTrips", sql.Int, computed.rentalTrips || null);
    request.input("totalTrips", sql.Int, computed.totalTrips || null);
    request.input("uberEarning", sql.Decimal(18, 2), computed.uberEarning);
    request.input(
      "tripBasedRevenue",
      sql.Decimal(18, 2),
      computed.tripBasedRevenue
    );
    request.input("otherRevenue", sql.Decimal(18, 2), computed.otherRevenue);
    request.input("grossRevenue", sql.Decimal(18, 2), computed.grossRevenue);
    request.input("sharePercent", sql.Decimal(5, 2), computed.sharePercent);
    request.input(
      "driverPartnerShare",
      sql.Decimal(18, 2),
      computed.driverPartnerShare
    );
    request.input("tip", sql.Decimal(18, 2), payload.tip ?? null);
    request.input(
      "joiningBonus",
      sql.Decimal(18, 2),
      payload.joining_bonus ?? null
    );
    request.input("referral", sql.Decimal(18, 2), payload.referral ?? null);
    request.input(
      "attendanceBonus",
      sql.Decimal(18, 2),
      payload.attendance_bonus ?? null
    );
    request.input(
      "tripIncentive",
      sql.Decimal(18, 2),
      payload.trip_incentive ?? null
    );
    request.input(
      "adjustments",
      sql.Decimal(18, 2),
      payload.adjustments ?? null
    );
    request.input(
      "trafficChallan",
      sql.Decimal(18, 2),
      payload.traffic_challan ?? null
    );
    request.input("uniform", sql.Decimal(18, 2), payload.uniform ?? null);
    request.input(
      "securityDeposit",
      sql.Decimal(18, 2),
      payload.security_deposit ?? null
    );
    request.input(
      "accidentalCharges",
      sql.Decimal(18, 2),
      payload.accidental_charges ?? null
    );
    request.input(
      "arPenalty",
      sql.Decimal(18, 2),
      payload.ar_penalty ?? null
    );
    request.input("dco", sql.Decimal(18, 2), payload.dco ?? null);
    request.input(
      "otherPenalty",
      sql.Decimal(18, 2),
      payload.other_penalty ?? null
    );
    request.input("advance", sql.Decimal(18, 2), payload.advance ?? null);
    request.input(
      "lastMonthNegativeBalance",
      sql.Decimal(18, 2),
      payload.last_month_negative_balance ?? null
    );
    request.input(
      "sdHomeAllocation",
      sql.Decimal(18, 2),
      payload.sd_home_allocation ?? null
    );
    request.input("tds", sql.Decimal(18, 2), payload.tds ?? null);
    request.input(
      "dcDircPenalty",
      sql.Decimal(18, 2),
      payload.dc_dirc_penalty ?? null
    );
    request.input(
      "lessTripPenalty",
      sql.Decimal(18, 2),
      payload.less_trip_penalty ?? null
    );
    request.input(
      "lessLoginHrPenalty",
      sql.Decimal(18, 2),
      payload.less_login_hr_penalty ?? null
    );
    request.input(
      "uberCashCollected",
      sql.Decimal(18, 2),
      payload.uber_cash_collected ?? null
    );
    request.input(
      "excessPayoutRecovery",
      sql.Decimal(18, 2),
      payload.excess_payout_recovery ?? null
    );
    request.input(
      "pettyCashAdvanceTaken",
      sql.Decimal(18, 2),
      payload.petty_cash_advance_taken ?? null
    );
    request.input(
      "upiDeposited",
      sql.Decimal(18, 2),
      payload.upi_deposited ?? null
    );
    request.input(
      "tidDeposited",
      sql.Decimal(18, 2),
      payload.tid_deposited ?? null
    );
    request.input(
      "cashDeposited",
      sql.Decimal(18, 2),
      payload.cash_deposited ?? null
    );
    request.input(
      "tollCredit",
      sql.Decimal(18, 2),
      payload.toll_credit ?? null
    );
    request.input(
      "parkingCredit",
      sql.Decimal(18, 2),
      payload.parking_credit ?? null
    );
    request.input(
      "miscCredit",
      sql.Decimal(18, 2),
      payload.misc_credit ?? null
    );
    request.input("cng", sql.Decimal(18, 2), payload.cng ?? null);
    request.input(
      "fuelUsedHpCard",
      sql.Decimal(18, 2),
      payload.fuel_used_hp_card ?? null
    );
    request.input(
      "creditAdjustment",
      sql.Decimal(18, 2),
      payload.credit_adjustment ?? null
    );
    request.input(
      "tollRefund",
      sql.Decimal(18, 2),
      payload.toll_refund ?? null
    );
    request.input(
      "debitAdjustment",
      sql.Decimal(18, 2),
      payload.debit_adjustment ?? null
    );
    request.input(
      "totalIncome",
      sql.Decimal(18, 2),
      computed.totalIncome
    );
    request.input(
      "totalDeduction",
      sql.Decimal(18, 2),
      computed.totalDeduction
    );
    request.input(
      "netPayable",
      sql.Decimal(18, 2),
      computed.netPayable
    );
    request.input(
      "totalRemainingCash",
      sql.Decimal(18, 2),
      computed.totalRemainingCash
    );
    request.input(
      "totalCashWithDriver",
      sql.Decimal(18, 2),
      computed.totalCashWithDriver
    );

    const result = await request.query(`
      MERGE dbo.DriverPayouts AS tgt
      USING (SELECT @driverId AS DriverId, @fromDate AS FromDate, @toDate AS ToDate) AS src
      ON tgt.DriverId = src.DriverId AND tgt.FromDate = src.FromDate AND tgt.ToDate = src.ToDate
      WHEN MATCHED THEN
        UPDATE SET
          DaysOnline = @daysOnline,
          Rating = @rating,
          AcceptanceRate = @acceptanceRate,
          CancellationRate = @cancellationRate,
          DcCount = @dcCount,
          DircCount = @dircCount,
          TotalLoginHours = @totalLoginHours,
          TripsDone = @tripsDone,
          RentalTrips = @rentalTrips,
          TotalTrips = @totalTrips,
          UberEarning = @uberEarning,
          TripBasedRevenue = @tripBasedRevenue,
          OtherRevenue = @otherRevenue,
          GrossRevenue = @grossRevenue,
          SharePercent = @sharePercent,
          DriverPartnerShare = @driverPartnerShare,
          Tip = @tip,
          JoiningBonus = @joiningBonus,
          Referral = @referral,
          AttendanceBonus = @attendanceBonus,
          TripIncentive = @tripIncentive,
          Adjustments = @adjustments,
          TrafficChallan = @trafficChallan,
          Uniform = @uniform,
          SecurityDeposit = @securityDeposit,
          AccidentalCharges = @accidentalCharges,
          ArPenalty = @arPenalty,
          Dco = @dco,
          OtherPenalty = @otherPenalty,
          Advance = @advance,
          LastMonthNegativeBalance = @lastMonthNegativeBalance,
          SdHomeAllocation = @sdHomeAllocation,
          Tds = @tds,
          DcDircPenalty = @dcDircPenalty,
          LessTripPenalty = @lessTripPenalty,
          LessLoginHrPenalty = @lessLoginHrPenalty,
          UberCashCollected = @uberCashCollected,
          ExcessPayoutRecovery = @excessPayoutRecovery,
          PettyCashAdvanceTaken = @pettyCashAdvanceTaken,
          UpiDeposited = @upiDeposited,
          TidDeposited = @tidDeposited,
          CashDeposited = @cashDeposited,
          TollCredit = @tollCredit,
          ParkingCredit = @parkingCredit,
          MiscCredit = @miscCredit,
          Cng = @cng,
          FuelUsedHpCard = @fuelUsedHpCard,
          CreditAdjustment = @creditAdjustment,
          TollRefund = @tollRefund,
          DebitAdjustment = @debitAdjustment,
          TotalIncome = @totalIncome,
          TotalDeduction = @totalDeduction,
          NetPayable = @netPayable,
          TotalRemainingCash = @totalRemainingCash,
          TotalCashWithDriver = @totalCashWithDriver,
          UpdatedAt = SYSDATETIME()
      WHEN NOT MATCHED THEN
        INSERT (
          DriverId, FromDate, ToDate, DaysOnline, Rating, AcceptanceRate, CancellationRate,
          DcCount, DircCount, TotalLoginHours, TripsDone, RentalTrips, TotalTrips,
          UberEarning, TripBasedRevenue, OtherRevenue, GrossRevenue, SharePercent, DriverPartnerShare,
          Tip, JoiningBonus, Referral, AttendanceBonus, TripIncentive, Adjustments,
          TrafficChallan, Uniform, SecurityDeposit, AccidentalCharges, ArPenalty, Dco, OtherPenalty,
          Advance, LastMonthNegativeBalance, SdHomeAllocation, Tds, DcDircPenalty, LessTripPenalty, LessLoginHrPenalty,
          UberCashCollected, ExcessPayoutRecovery, PettyCashAdvanceTaken, UpiDeposited, TidDeposited, CashDeposited,
          TollCredit, ParkingCredit, MiscCredit, Cng, FuelUsedHpCard, CreditAdjustment, TollRefund, DebitAdjustment,
          TotalIncome, TotalDeduction, NetPayable, TotalRemainingCash, TotalCashWithDriver,
          CreatedAt, UpdatedAt
        )
        VALUES (
          @driverId, @fromDate, @toDate, @daysOnline, @rating, @acceptanceRate, @cancellationRate,
          @dcCount, @dircCount, @totalLoginHours, @tripsDone, @rentalTrips, @totalTrips,
          @uberEarning, @tripBasedRevenue, @otherRevenue, @grossRevenue, @sharePercent, @driverPartnerShare,
          @tip, @joiningBonus, @referral, @attendanceBonus, @tripIncentive, @adjustments,
          @trafficChallan, @uniform, @securityDeposit, @accidentalCharges, @arPenalty, @dco, @otherPenalty,
          @advance, @lastMonthNegativeBalance, @sdHomeAllocation, @tds, @dcDircPenalty, @lessTripPenalty, @lessLoginHrPenalty,
          @uberCashCollected, @excessPayoutRecovery, @pettyCashAdvanceTaken, @upiDeposited, @tidDeposited, @cashDeposited,
          @tollCredit, @parkingCredit, @miscCredit, @cng, @fuelUsedHpCard, @creditAdjustment, @tollRefund, @debitAdjustment,
          @totalIncome, @totalDeduction, @netPayable, @totalRemainingCash, @totalCashWithDriver,
          SYSDATETIME(), SYSDATETIME()
        );

      SELECT
        Id AS id,
        DriverId AS driver_id,
        FromDate AS from_date,
        ToDate AS to_date,
        DaysOnline AS days_online,
        Rating AS rating,
        AcceptanceRate AS acceptance_rate,
        CancellationRate AS cancellation_rate,
        DcCount AS dc_count,
        DircCount AS dirc_count,
        TotalLoginHours AS total_login_hours,
        TripsDone AS trips_done,
        RentalTrips AS rental_trips,
        TotalTrips AS total_trips,
        UberEarning AS uber_earning,
        TripBasedRevenue AS trip_based_revenue,
        OtherRevenue AS other_revenue,
        GrossRevenue AS gross_revenue,
        SharePercent AS share_percent,
        DriverPartnerShare AS driver_partner_share,
        Tip AS tip,
        JoiningBonus AS joining_bonus,
        Referral AS referral,
        AttendanceBonus AS attendance_bonus,
        TripIncentive AS trip_incentive,
        Adjustments AS adjustments,
        TrafficChallan AS traffic_challan,
        Uniform AS uniform,
        SecurityDeposit AS security_deposit,
        AccidentalCharges AS accidental_charges,
        ArPenalty AS ar_penalty,
        Dco AS dco,
        OtherPenalty AS other_penalty,
        Advance AS advance,
        LastMonthNegativeBalance AS last_month_negative_balance,
        SdHomeAllocation AS sd_home_allocation,
        Tds AS tds,
        DcDircPenalty AS dc_dirc_penalty,
        LessTripPenalty AS less_trip_penalty,
        LessLoginHrPenalty AS less_login_hr_penalty,
        UberCashCollected AS uber_cash_collected,
        ExcessPayoutRecovery AS excess_payout_recovery,
        PettyCashAdvanceTaken AS petty_cash_advance_taken,
        UpiDeposited AS upi_deposited,
        TidDeposited AS tid_deposited,
        CashDeposited AS cash_deposited,
        TollCredit AS toll_credit,
        ParkingCredit AS parking_credit,
        MiscCredit AS misc_credit,
        Cng AS cng,
        FuelUsedHpCard AS fuel_used_hp_card,
        CreditAdjustment AS credit_adjustment,
        TollRefund AS toll_refund,
        DebitAdjustment AS debit_adjustment,
        TotalIncome AS total_income,
        TotalDeduction AS total_deduction,
        NetPayable AS net_payable,
        TotalRemainingCash AS total_remaining_cash,
        TotalCashWithDriver AS total_cash_with_driver,
        CreatedAt AS created_at,
        UpdatedAt AS updated_at
      FROM dbo.DriverPayouts
      WHERE DriverId = @driverId AND FromDate = @fromDate AND ToDate = @toDate;
    `);

    res.status(201).json(result.recordset[0]);
  } catch (err) {
    console.error("Error saving driver payout:", err);
    res.status(500).json({ message: "Error saving driver payout" });
  }
});

module.exports = router;
