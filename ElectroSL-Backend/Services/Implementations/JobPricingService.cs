using ElectroSL_Backend.Models;

namespace ElectroSL_Backend.Services.Implementations;

public class JobPricingService
{
    private readonly DistanceCalculationService _distanceService;

    private const decimal MaintenanceBaseFee = 1200m;
    private const decimal RepairBaseFee = 1500m;
    private const decimal InstallationBaseFee = 2000m;
    private const decimal DefaultBaseFee = 1200m;
    private const decimal EmergencySurcharge = 1000m;


    private const decimal RatePerKm = 100m;
    private const decimal RatePerHour = 500m;

    public JobPricingService(DistanceCalculationService distanceService)
    {
        _distanceService = distanceService;
    }

    public (decimal TotalLabourAmount, string BreakdownNotes) CalculateAutoLabourFee(
        Job job,
        ElectricianProfile? electricianProfile,
        DateTime workStartUtc,
        DateTime workEndUtc)
    {
    
        var normalizedType = (job.JobType ?? string.Empty).Trim().ToLowerInvariant();
        decimal baseFee = normalizedType switch
        {
            "maintenance" => MaintenanceBaseFee,
            "repair" => RepairBaseFee,
            "installation" => InstallationBaseFee,
            _ => DefaultBaseFee
        };

        decimal emergencyFee = job.IsEmergency ? EmergencySurcharge : 0m;


        double distanceKm = 0;
        if (electricianProfile != null &&
            job.LocationLat != 0 && job.LocationLng != 0 &&
            electricianProfile.CurrentLat != 0 && electricianProfile.CurrentLng != 0)
        {
            distanceKm = Math.Round(
                _distanceService.CalculateDistance(
                    job.LocationLat,
                    job.LocationLng,
                    electricianProfile.CurrentLat,
                    electricianProfile.CurrentLng), 2);
        }
        decimal distanceFee = Math.Round((decimal)distanceKm * RatePerKm, 2);


        double totalHours = (workEndUtc - workStartUtc).TotalHours;
        if (totalHours < 0) totalHours = 0;


        double billableHours = Math.Max(1.0, Math.Round(totalHours, 2));
        decimal hourlyFee = Math.Round((decimal)billableHours * RatePerHour, 2);


        decimal totalLabour = Math.Round(baseFee + emergencyFee + distanceFee + hourlyFee, 2);

        string notes =
            $"Auto-Calculated: Base ({job.JobType}: LKR {baseFee:N2})" +
            (emergencyFee > 0 ? $" + Emergency (LKR {emergencyFee:N2})" : "") +
            $" + Distance ({distanceKm:F2} km × LKR {RatePerKm}: LKR {distanceFee:N2})" +
            $" + Work Time ({billableHours:F2} hrs × LKR {RatePerHour}: LKR {hourlyFee:N2})";

        return (totalLabour, notes);
    }
}