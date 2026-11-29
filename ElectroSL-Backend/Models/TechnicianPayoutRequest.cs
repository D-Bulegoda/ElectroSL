using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ElectroSL_Backend.Models;

public class TechnicianPayoutRequest
{
    [Key]
    public int PayoutRequestId { get; set; }

    public int ElectricianProfileId { get; set; }

    [Column(TypeName = "decimal(18,2)")]
    public decimal Amount { get; set; }

    [MaxLength(100)]
    public string BankName { get; set; } = string.Empty;

    [MaxLength(30)]
    public string AccountNumberMasked { get; set; } = string.Empty;

    [MaxLength(500)]
    public string Notes { get; set; } = string.Empty;

    [MaxLength(30)]
    public string Status { get; set; } = "Pending"; // Pending | Disbursed

    public int? SettledPayoutRecordId { get; set; }

    public DateTime RequestedAtUtc { get; set; } = DateTime.UtcNow;

    [ForeignKey("ElectricianProfileId")]
    public virtual ElectricianProfile ElectricianProfile { get; set; } = null!;
}
