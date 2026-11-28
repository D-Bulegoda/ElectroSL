using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Http;

namespace ElectroSL_Backend.DTOs.Auth;

public class RegisterElectricianFormDto
{
    [Required(ErrorMessage = "Full name is required.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "Full name must be between 2 and 100 characters.")]
    [RegularExpression(@"^[A-Za-z]+(?:\s+[A-Za-z]+)*$", ErrorMessage = "Full name must contain letters and single spaces between words only.")]
    public string FullName { get; set; } = string.Empty;

    [Required(ErrorMessage = "NIC number is required.")]
    [RegularExpression(@"^(?:\d{12}|\d{9}[VvXx])$", ErrorMessage = "NIC must be either 12 digits or 9 digits followed by V or X.")]
    public string NicNumber { get; set; } = string.Empty;

    [Required(ErrorMessage = "Email is required.")]
    [EmailAddress(ErrorMessage = "A valid email address is required.")]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "Password is required.")]
    [MinLength(6, ErrorMessage = "Password must be at least 6 characters.")]
    public string Password { get; set; } = string.Empty;

    [Required(ErrorMessage = "Phone number is required.")]
    [RegularExpression(@"^(?:\+94|94)?\d{9}$", ErrorMessage = "Phone number must be +94 followed by 9 digits.")]
    public string Phone { get; set; } = string.Empty;

    public string? Address { get; set; }
    public string? Qualification { get; set; }
    public int? ExperienceYears { get; set; }
    public IFormFile? Certificate { get; set; }
    public IFormFile? NicDocument { get; set; }
    public List<IFormFile>? AdditionalQualificationFiles { get; set; }
}
