using System.ComponentModel.DataAnnotations;

namespace ElectroSL_Backend.DTOs.Auth;

public class UpdateUserProfileDto
{
    [Required(ErrorMessage = "Full name is required.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "Full name must be between 2 and 100 characters.")]
    public string Name { get; set; } = string.Empty;

    [Required(ErrorMessage = "Email is required.")]
    [EmailAddress(ErrorMessage = "A valid email address is required.")]
    [StringLength(150)]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "Phone number is required.")]
    [RegularExpression(@"^(?:\+94|94|0)?\d{9}$", ErrorMessage = "Phone number must be +94 followed by 9 digits (e.g. +94771234567 or 0771234567).")]
    public string Phone { get; set; } = string.Empty;

    [StringLength(300)]
    public string? Address { get; set; }

    [StringLength(80)]
    public string? PermanentDistrict { get; set; }

    [StringLength(100)]
    public string? Specialization { get; set; }
}
