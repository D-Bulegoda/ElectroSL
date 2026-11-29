namespace ElectroSL_Backend.DTOs.Admin;

public class ApplicationListItemDto
{
    public int ProfileId { get; set; }
    public int UserId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string NicNumber { get; set; } = string.Empty;
    public string Specialization { get; set; } = string.Empty;
    public string VerificationStatus { get; set; } = string.Empty;
    public string NvqCertificateUrl { get; set; } = string.Empty;
    public string NicDocumentUrl { get; set; } = string.Empty;
    public bool HasNvqCertificate { get; set; }
    public bool HasNicDocument { get; set; }
    public bool SimulatorPassed { get; set; }
    public int SimulatorScore { get; set; }
    public int? TechnicalSkillRating { get; set; }
    public DateTime CreatedAt { get; set; }
}
