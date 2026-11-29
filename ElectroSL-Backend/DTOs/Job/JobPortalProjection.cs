using ElectroSL_Backend.Models;

namespace ElectroSL_Backend.DTOs.Job;

public static class JobPortalProjection
{
    public static JobPortalDto ToPortalDto(this Models.Job j, int callerUserId, string callerRole)
    {
        bool hasAssignedElectrician = j.ElectricianId.HasValue && j.Electrician != null;
        var electricianUser = hasAssignedElectrician ? j.Electrician : null;
        var electricianProfile = electricianUser?.ElectricianProfile;

        return new JobPortalDto
        {
            JobId = j.JobId,
            CustomerId = j.CustomerId,
            ElectricianId = hasAssignedElectrician ? j.ElectricianId : null,
            JobType = j.JobType,
            Description = j.Description,
            Title = j.IsEmergency ? $"🚨 {j.JobType} (Emergency)" : j.JobType,
            Category = j.JobType,
            Address = !string.IsNullOrWhiteSpace(j.Description)
                ? j.Description
                : $"GPS ({j.LocationLat:F4}, {j.LocationLng:F4})",
            LocationLat = j.LocationLat,
            LocationLng = j.LocationLng,
            IsEmergency = j.IsEmergency,
            Status = j.Status,
            CreatedAt = j.CreatedAt,
            AssignedAt = j.AssignedAt,
            StartedAt = j.StartedAt,
            CompletedAt = j.CompletedAt,
            AgreedLabourAmount = j.AgreedLabourAmount,
            StartOTP = (callerRole == "Customer" && j.CustomerId == callerUserId) ? j.StartOTP : null,
            HasReview = j.Review != null,
            HasPayment = j.PaymentTransaction != null,
            TotalPaid = j.PaymentTransaction?.TotalAmount ?? 0m,
            EquipmentClaimsCount = j.JobUsedEquipments?.Count ?? 0,
            CustomerName = j.Customer?.Name,
            CustomerPhone = j.Customer?.Phone,
            CustomerAddress = j.Customer?.Address,
            ElectricianName = electricianUser?.Name,
            ElectricianPhone = electricianUser?.Phone,
            ElectricianEmail = electricianUser?.Email,
            ElectricianSpecialization = electricianProfile?.Specialization,
            ElectricianSkillRating = electricianProfile?.TechnicalSkillRating,
            ElectricianVerified = hasAssignedElectrician
                ? (electricianProfile?.IsApprovedByAdmin ?? false)
                : null,
            ElectricianLat = electricianProfile?.CurrentLat,
            ElectricianLng = electricianProfile?.CurrentLng,
        };
    }
}

public class JobPortalDto
{
    public int JobId { get; set; }
    public int CustomerId { get; set; }
    public int? ElectricianId { get; set; }
    public string JobType { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public double LocationLat { get; set; }
    public double LocationLng { get; set; }
    public bool IsEmergency { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public DateTime? AssignedAt { get; set; }
    public DateTime? StartedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
    public decimal? AgreedLabourAmount { get; set; }
    public string? StartOTP { get; set; }
    public bool HasReview { get; set; }
    public bool HasPayment { get; set; }
    public decimal TotalPaid { get; set; }
    public int EquipmentClaimsCount { get; set; }
    public string? CustomerName { get; set; }
    public string? CustomerPhone { get; set; }
    public string? CustomerAddress { get; set; }
    public string? ElectricianName { get; set; }
    public string? ElectricianPhone { get; set; }
    public string? ElectricianEmail { get; set; }
    public string? ElectricianSpecialization { get; set; }
    public int? ElectricianSkillRating { get; set; }
    public bool? ElectricianVerified { get; set; }
    public double? ElectricianLat { get; set; }
    public double? ElectricianLng { get; set; }
}
