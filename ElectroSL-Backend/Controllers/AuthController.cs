using ElectroSL_Backend.Data;
using ElectroSL_Backend.DTOs.Auth;
using ElectroSL_Backend.Models;
using ElectroSL_Backend.Services.Interfaces;
using ElectroSL_Backend.Utilities;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Hosting;
using System.Collections.Generic;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace ElectroSL_Backend.Controllers;

[Route("api/[controller]")]
[ApiController]
public class AuthController : ControllerBase
{
    private readonly IAuthService _authService;
    private readonly IDocumentStorageService _documentStorageService;
    private readonly IMediaStorageService _mediaStorageService;
    private readonly ElectroSLDbContext _context;
    private readonly IWebHostEnvironment _environment;

    public AuthController(
        IAuthService authService,
        IDocumentStorageService documentStorageService,
        IMediaStorageService mediaStorageService,
        ElectroSLDbContext context,
        IWebHostEnvironment environment)
    {
        _authService = authService;
        _documentStorageService = documentStorageService;
        _mediaStorageService = mediaStorageService;
        _context = context;
        _environment = environment;
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginDto dto)
    {
        if (dto == null ||
            string.IsNullOrWhiteSpace(dto.Email) ||
            string.IsNullOrWhiteSpace(dto.Password))
        {
            return BadRequest(new
            {
                message = "Email and password are required."
            });
        }

        try
        {
            var authResult = await _authService.LoginAsync(dto.Email, dto.Password);

            if (authResult == null)
            {
                return Unauthorized(new
                {
                    message = "Invalid email or password."
                });
            }

            return Ok(authResult);
        }
        catch (AccountStatusException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new
            {
                message = ex.Message,
                accountStatus = ex.Status,
                suspensionReason = ex.Reason
            });
        }
    }

    
    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterDto dto)
    {
        if (dto == null ||
            string.IsNullOrWhiteSpace(dto.Email) ||
            string.IsNullOrWhiteSpace(dto.Password))
        {
            return BadRequest(new
            {
                message = "Name, email and password are required."
            });
        }

        var result = await _authService.RegisterUserAsync(dto);

        if (result == null)
        {
            return BadRequest(new
            {
                message = "A user with this email already exists."
            });
        }

        return Ok(new
        {
            success = true,
            userId = result.User.UserId,
            message = "Registration successful."
        });
    }


    
    [HttpPost("register-electrician")]
    [Consumes("multipart/form-data")]
    public async Task<IActionResult> RegisterElectrician([FromForm] RegisterElectricianFormDto dto)
    {
        if (dto == null)
        {
            return BadRequest(new { message = "Registration payload is required." });
        }

        if (!ModelState.IsValid)
        {
            return ValidationProblem(ModelState);
        }

        var normalizedFullName = dto.FullName.Trim();
        if (!Regex.IsMatch(normalizedFullName, @"^[A-Za-z]+(?: [A-Za-z]+)*$"))
        {
            return BadRequest(new
            {
                message = "Full name may contain letters and single spaces between words only."
            });
        }

        var normalizedNic = (dto.NicNumber ?? string.Empty).Trim().ToUpperInvariant();
        if (!Regex.IsMatch(normalizedNic, @"^(?:\d{12}|\d{9}[VX])$"))
        {
            return BadRequest(new
            {
                message = "NIC must be either 12 digits (e.g., 200019854762) or 9 digits followed by V or X (e.g., 981234567V)."
            });
        }

        var compactPhone = Regex.Replace((dto.Phone ?? string.Empty).Trim(), @"\s+", string.Empty);
        var phoneMatch = Regex.Match(compactPhone, @"^(?:\+94|94)?(\d{9})$");
        if (!phoneMatch.Success)
        {
            return BadRequest(new
            {
                message = "Phone number must be +94 followed by 9 digits (e.g., +94771234567)."
            });
        }
        var normalizedPhone = $"+94{phoneMatch.Groups[1].Value}";

        var additionalFiles = dto.AdditionalQualificationFiles?
            .Where(f => f != null)
            .ToList() ?? new List<IFormFile>();

        if (additionalFiles.Count > 5)
        {
            return BadRequest(new
            {
                message = "You can upload a maximum of 5 additional qualification documents."
            });
        }

        var normalizedEmail = dto.Email.Trim().ToLowerInvariant();

        var exists = await _context.Users
            .AnyAsync(u => u.Email.ToLower() == normalizedEmail);

        if (exists)
        {
            return BadRequest(new
            {
                message = "An account with this email address already exists."
            });
        }

        string nvqStorageKey = string.Empty;
        string nicStorageKey = string.Empty;
        var additionalStorageKeys = new List<string>();

        try
        {
            if (dto.Certificate != null && dto.Certificate.Length > 0)
            {
                nvqStorageKey =
                    await _documentStorageService.SaveDocumentAsync(
                        dto.Certificate,
                        "nvq");
            }

            if (dto.NicDocument != null && dto.NicDocument.Length > 0)
            {
                nicStorageKey =
                    await _documentStorageService.SaveDocumentAsync(
                        dto.NicDocument,
                        "nic");
            }

            foreach (var extraFile in additionalFiles)
            {
                if (extraFile.Length == 0)
                {
                    throw new InvalidOperationException("One or more additional qualification files are empty.");
                }

                var key = await _mediaStorageService.SaveQualificationDocumentAsync(extraFile, "qual");
                additionalStorageKeys.Add(key);
            }
        }
        catch (InvalidOperationException ex)
        {
            CleanupSavedRegistrationFiles(nvqStorageKey, nicStorageKey, additionalStorageKeys);
            return BadRequest(new { message = ex.Message });
        }
        catch (Exception)
        {
            CleanupSavedRegistrationFiles(nvqStorageKey, nicStorageKey, additionalStorageKeys);
            return StatusCode(500, new
            {
                message = "Document processing failed. Please verify file formats and try again."
            });
        }

        var user = new User
        {
            Name = normalizedFullName,
            Email = normalizedEmail,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password),
            Role = "Electrician",
            Phone = normalizedPhone,
            CreatedAt = DateTime.UtcNow
        };

        try
        {
            await using var transaction = await _context.Database.BeginTransactionAsync();

            _context.Users.Add(user);
            await _context.SaveChangesAsync();

            var otpCode = await _authService.GenerateOtpAsync(user.UserId);

            if (otpCode == null)
            {
                await transaction.RollbackAsync();
                CleanupSavedRegistrationFiles(nvqStorageKey, nicStorageKey, additionalStorageKeys);
                return StatusCode(500, new
                {
                    message = "Failed to generate OTP."
                });
            }

            var profile = new ElectricianProfile
            {
                UserId = user.UserId,
                Specialization = string.IsNullOrWhiteSpace(dto.Qualification)
                    ? "General Electrician"
                    : dto.Qualification.Trim(),
                NicNumber = normalizedNic,
                NvqCertificateUrl = nvqStorageKey,
                NicDocumentUrl = nicStorageKey,
                AdditionalQualificationUrlsJson = JsonSerializer.Serialize(additionalStorageKeys),
                VerificationStatus = "Pending"
            };

            _context.ElectricianProfiles.Add(profile);
            await _context.SaveChangesAsync();
            await transaction.CommitAsync();

            var response = new Dictionary<string, object>
            {
                ["success"] = true,
                ["userId"] = user.UserId,
                ["profileId"] = profile.ProfileId,
                ["nicNumber"] = profile.NicNumber,
                ["phone"] = user.Phone,
                ["additionalQualificationCount"] = additionalStorageKeys.Count,
                ["message"] =
                    "Electrician registration submitted successfully. Please verify your phone number. Your application is pending admin review."
            };

            if (_environment.IsDevelopment())
            {
                response["dummyOtp"] = otpCode;
            }

            return Ok(response);
        }
        catch
        {
            CleanupSavedRegistrationFiles(nvqStorageKey, nicStorageKey, additionalStorageKeys);
            throw;
        }
    }

    private void CleanupSavedRegistrationFiles(string nvqStorageKey, string nicStorageKey, IEnumerable<string> additionalStorageKeys)
    {
        if (!string.IsNullOrWhiteSpace(nvqStorageKey))
        {
            _documentStorageService.DeleteDocument(nvqStorageKey);
        }

        if (!string.IsNullOrWhiteSpace(nicStorageKey))
        {
            _documentStorageService.DeleteDocument(nicStorageKey);
        }

        foreach (var key in additionalStorageKeys)
        {
            _mediaStorageService.DeleteProtectedFile(key);
        }
    }


    [HttpPost("verify-otp")]
    public async Task<IActionResult> VerifyOtp([FromBody] VerifyOtpDto dto)
    {
        if (dto == null ||
            dto.UserId <= 0 ||
            string.IsNullOrWhiteSpace(dto.OtpCode))
        {
            return BadRequest(new
            {
                message = "Valid user ID and OTP code are required."
            });
        }

       var success = await _authService.VerifyOtpAsync(dto.UserId, dto.OtpCode);

        if (!success)
        {
            return BadRequest(new
            {
                message = "Invalid or expired OTP."
            });
        }

        return Ok(new
        {
            success = true,
            message = "OTP verified successfully."
        });
    }
}