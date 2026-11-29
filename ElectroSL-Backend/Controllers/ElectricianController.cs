using System.Security.Claims;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using ElectroSL_Backend.Data;
using ElectroSL_Backend.DTOs.Electrician;
using ElectroSL_Backend.Models;
using ElectroSL_Backend.Services;
using ElectroSL_Backend.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace ElectroSL_Backend.Controllers;

[Route("api/[controller]")]
[Route("api/ElectricianProfile")]
[ApiController]
public class ElectricianController : ControllerBase
{
    private readonly ElectroSLDbContext _context;
    private readonly IDocumentStorageService _documentStorageService;
    private readonly INotificationService _notificationService;
    private readonly IConfiguration _configuration;

    public ElectricianController(
        ElectroSLDbContext context,
        IDocumentStorageService documentStorageService,
        INotificationService notificationService,
        IConfiguration configuration)
    {
        _context = context;
        _documentStorageService = documentStorageService;
        _notificationService = notificationService;
        _configuration = configuration;
    }

    [AllowAnonymous]
    [HttpGet("available")]
    public async Task<IActionResult> GetAvailableElectricians([FromQuery] double? lat, [FromQuery] double? lng)
    {
        var profiles = await _context.ElectricianProfiles
            .AsNoTracking()
            .Include(p => p.User)
            .Where(p => p.VerificationStatus == "Approved"
                && p.IsApprovedByAdmin
                && p.IsOnline
                && p.User != null
                && p.User.IsActive
                && p.User.AccountStatus == "Active")
            .ToListAsync();

        var techIds = profiles.Select(p => p.UserId).ToList();
        var reviewsByTech = await _context.Reviews
            .AsNoTracking()
            .Where(r => techIds.Contains(r.ElectricianId))
            .GroupBy(r => r.ElectricianId)
            .Select(g => new
            {
                ElectricianId = g.Key,
                Avg = Math.Round(g.Average(x => (double)x.Rating), 1),
                Count = g.Count()
            })
            .ToDictionaryAsync(x => x.ElectricianId);

        var items = profiles
            .Select(p =>
            {
                reviewsByTech.TryGetValue(p.UserId, out var revStats);
                return new
                {
                    profileId = p.ProfileId,
                    userId = p.UserId,
                    name = p.User.Name,
                    phone = p.User.Phone,
                    specialization = string.IsNullOrWhiteSpace(p.Specialization) ? "General Electrical Service" : p.Specialization,
                    permanentDistrict = p.User.PermanentDistrict,
                    technicalSkillRating = p.TechnicalSkillRating,
                    averageCustomerRating = revStats?.Avg ?? 0.0,
                    customerReviewsCount = revStats?.Count ?? 0,
                    isOnline = p.IsOnline,
                    currentLat = p.CurrentLat,
                    currentLng = p.CurrentLng
                };
            })
            .OrderByDescending(x => x.technicalSkillRating ?? 0)
            .ThenByDescending(x => x.averageCustomerRating)
            .ToList();

        return Ok(items);
    }

    [HttpGet("{id}/status")]
    public async Task<IActionResult> GetStatus(int id)
    {
        var profile = await _context.ElectricianProfiles
            .Include(p => p.User)
            .FirstOrDefaultAsync(p => p.UserId == id || p.ProfileId == id);

        if (profile == null)
        {
            return NotFound(new { message = $"Electrician profile not found for ID {id}." });
        }

        var latestSimulatorResult = await _context.SimulatorResults
            .Where(s => s.ElectricianId == profile.UserId)
            .OrderByDescending(s => s.AttemptDate)
            .FirstOrDefaultAsync();

        return Ok(new
        {
            profileId = profile.ProfileId,
            userId = profile.UserId,
            name = profile.User?.Name ?? string.Empty,
            email = profile.User?.Email ?? string.Empty,
            phone = profile.User?.Phone ?? string.Empty,
            address = profile.User?.Address ?? string.Empty,
            accountStatus = profile.User?.AccountStatus ?? "Active",
            isActive = profile.User?.IsActive ?? true,
            suspensionReason = profile.User?.SuspensionReason,
            specialization = profile.Specialization,
            verificationStatus = profile.VerificationStatus,
            isApproved = profile.IsApprovedByAdmin,
            rejectionReason = profile.RejectionReason,
            hasNic = !string.IsNullOrWhiteSpace(profile.NicDocumentUrl) && _documentStorageService.DocumentExists(profile.NicDocumentUrl),
            hasNvq = !string.IsNullOrWhiteSpace(profile.NvqCertificateUrl) && _documentStorageService.DocumentExists(profile.NvqCertificateUrl),
            simulatorPassed = latestSimulatorResult?.IsPassed ?? false,
            simulatorScore = latestSimulatorResult?.TotalScore ?? 0,
            isOnline = profile.IsOnline,
            currentLat = profile.CurrentLat,
            currentLng = profile.CurrentLng,
            technicalSkillRating = profile.TechnicalSkillRating,
            technicalSkillAssessmentNote = profile.TechnicalSkillAssessmentNote,
            technicalSkillRatedAt = profile.TechnicalSkillRatedAtUtc
        });
    }

    [HttpGet("{id}/public-profile")]
    public async Task<IActionResult> GetPublicProfile(int id)
    {
        var profile = await _context.ElectricianProfiles
            .Include(p => p.User)
            .FirstOrDefaultAsync(p => p.UserId == id || p.ProfileId == id);

        if (profile == null)
        {
            return NotFound(new { message = $"Electrician profile not found for ID {id}." });
        }

        var completedJobsCount = await _context.Jobs
            .CountAsync(j => j.ElectricianId == profile.UserId && j.Status == "Completed");

        var reviews = await _context.Reviews
            .AsNoTracking()
            .Include(r => r.Job)
            .Where(r => r.ElectricianId == profile.UserId)
            .OrderByDescending(r => r.ReviewId)
            .ToListAsync();

        double averageCustomerRating = reviews.Any() ? Math.Round(reviews.Average(r => (double)r.Rating), 1) : 0.0;

        var recentReviews = reviews.Take(10).Select(r => new
        {
            reviewId = r.ReviewId,
            jobId = r.JobId,
            jobType = r.Job?.JobType ?? "Electrical Service",
            rating = r.Rating,
            comment = r.Comment,
            completedAt = r.Job?.CompletedAt ?? r.Job?.CreatedAt
        }).ToList();

        return Ok(new
        {
            profileId = profile.ProfileId,
            userId = profile.UserId,
            name = profile.User?.Name ?? "Technician",
            email = profile.User?.Email ?? string.Empty,
            phone = profile.User?.Phone ?? string.Empty,
            address = profile.User?.Address ?? string.Empty,
            accountStatus = profile.User?.AccountStatus ?? "Active",
            specialization = profile.Specialization,
            verificationStatus = profile.VerificationStatus,
            isApproved = profile.IsApprovedByAdmin,
            isOnline = profile.IsOnline,
            currentLat = profile.CurrentLat,
            currentLng = profile.CurrentLng,
            // Admin Technical Skill Level (1-5, or null if not yet assessed)
            technicalSkillRating = profile.TechnicalSkillRating,
            technicalSkillAssessmentNote = profile.TechnicalSkillAssessmentNote,
            technicalSkillRatedAt = profile.TechnicalSkillRatedAtUtc,
            // Separate customer ratings
            averageCustomerRating = averageCustomerRating,
            customerReviewsCount = reviews.Count,
            completedJobsCount = completedJobsCount,
            recentReviews
        });
    }

    [HttpGet("status/{id}")]
    public async Task<IActionResult> GetCertificateStatus(int id)
    {
        var profile = await _context.ElectricianProfiles
            .FirstOrDefaultAsync(p => p.UserId == id || p.ProfileId == id);

        if (profile == null)
        {
            return Ok(new
            {
                hasUploadedCertificates = false,
                verificationStatus = "None"
            });
        }

        return Ok(new
        {
            hasUploadedCertificates = !string.IsNullOrWhiteSpace(profile.NvqCertificateUrl) && !string.IsNullOrWhiteSpace(profile.NicDocumentUrl),
            verificationStatus = profile.VerificationStatus
        });
    }

    // Update electrician's live GPS location (used on signup, login, and manual refresh)
    [HttpPut("location")]
    [HttpPut("{id}/location")]
    public async Task<IActionResult> UpdateCurrentLocation(int? id, [FromBody] UpdateLocationDto dto)
    {
        if (!ModelState.IsValid)
        {
            return BadRequest(ModelState);
        }

        var tokenUserId = GetCurrentUserId();
        var targetId = id ?? (dto.UserId > 0 ? dto.UserId : tokenUserId);

        if (targetId <= 0)
        {
            return BadRequest(new { message = "A valid electrician userId or profileId is required." });
        }

        var profile = await _context.ElectricianProfiles
            .FirstOrDefaultAsync(p => p.UserId == targetId || p.ProfileId == targetId);

        if (profile == null)
        {
            return NotFound(new { message = $"Electrician profile not found for ID {targetId}." });
        }

        profile.CurrentLat = dto.Lat;
        profile.CurrentLng = dto.Lng;
        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Current location updated successfully.",
            userId = profile.UserId,
            profileId = profile.ProfileId,
            lat = profile.CurrentLat,
            lng = profile.CurrentLng
        });
    }

    [HttpPost("{id}/documents")]
    [Consumes("multipart/form-data")]
    public async Task<IActionResult> UploadDocuments(
        int id,
        [FromForm] UploadDocumentsFormDto dto)
    {
        var profile = await _context.ElectricianProfiles
            .FirstOrDefaultAsync(p => p.UserId == id || p.ProfileId == id);

        if (profile == null)
        {
            return NotFound(new { message = $"Electrician profile not found for ID {id}." });
        }

        if (dto?.NicDocument == null && dto?.NvqCertificate == null)
        {
            return BadRequest(new { message = "At least one document (NIC or NVQ certificate) must be provided." });
        }

        try
        {
            if (dto.NicDocument != null && dto.NicDocument.Length > 0)
            {
                var nicFileName = await _documentStorageService.SaveDocumentAsync(dto.NicDocument, "nic");
                profile.NicDocumentUrl = nicFileName;
            }

            if (dto.NvqCertificate != null && dto.NvqCertificate.Length > 0)
            {
                var nvqFileName = await _documentStorageService.SaveDocumentAsync(dto.NvqCertificate, "nvq");
                profile.NvqCertificateUrl = nvqFileName;
            }

            if (profile.VerificationStatus == "Rejected")
            {
                profile.VerificationStatus = "Pending";
                profile.RejectionReason = null;
            }

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Documents uploaded and secured successfully.",
                nicUploaded = !string.IsNullOrWhiteSpace(profile.NicDocumentUrl),
                nvqUploaded = !string.IsNullOrWhiteSpace(profile.NvqCertificateUrl),
                verificationStatus = profile.VerificationStatus
            });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Failed to upload documents: {ex.Message}" });
        }
    }

    [HttpPost("{id}/toggle-status")]
    public async Task<IActionResult> ToggleOnlineStatus(int id, [FromBody] bool isOnline)
    {
        var profile = await _context.ElectricianProfiles
            .FirstOrDefaultAsync(p => p.UserId == id || p.ProfileId == id);

        if (profile == null)
        {
            return NotFound(new { message = $"Electrician profile not found for ID {id}." });
        }

        if (isOnline && (profile.VerificationStatus != "Approved" || !profile.IsApprovedByAdmin))
        {
            return BadRequest(new
            {
                message = profile.VerificationStatus == "Revoked"
                    ? "Cannot go online: Your electrician accreditation has been revoked. Revoked technicians cannot become active or receive job assignments."
                    : "Cannot go online: Only accredited and approved electricians can become active and receive job assignments.",
                verificationStatus = profile.VerificationStatus,
                isApproved = profile.IsApprovedByAdmin
            });
        }

        var electricianUser = await _context.Users.FirstOrDefaultAsync(u => u.UserId == profile.UserId);
        if (isOnline && (electricianUser == null || !electricianUser.IsActive || electricianUser.AccountStatus != "Active"))
        {
            return BadRequest(new
            {
                message = $"Cannot go online: Your account is {electricianUser?.AccountStatus?.ToLowerInvariant() ?? "inactive"}. Inactive or suspended technicians cannot become active or receive job assignments.",
                accountStatus = electricianUser?.AccountStatus ?? "Inactive"
            });
        }

        profile.IsOnline = isOnline;
        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = $"Electrician {id} is now {(isOnline ? "Online" : "Offline")}",
            isOnline = profile.IsOnline,
            verificationStatus = profile.VerificationStatus
        });
    }

    [HttpGet("{id}/wallet")]
    public async Task<IActionResult> GetWallet(int id)
    {
        var profile = await _context.ElectricianProfiles
            .Include(p => p.User)
            .FirstOrDefaultAsync(p => p.UserId == id || p.ProfileId == id);

        if (profile == null)
        {
            return NotFound(new { message = $"Electrician profile not found for ID {id}." });
        }

        var transactions = await _context.WalletTransactions
            .Where(wt => wt.ElectricianProfileId == profile.ProfileId)
            .OrderByDescending(wt => wt.CreatedAtUtc)
            .Take(50)
            .Select(wt => new
            {
                wt.TransactionId,
                wt.JobId,
                wt.Amount,
                wt.BalanceBefore,
                wt.BalanceAfter,
                wt.CommissionDebtBefore,
                wt.CommissionDebtAfter,
                wt.CommissionDebtRecovered,
                TransactionType = wt.TransactionType.ToString(),
                wt.Description,
                wt.CreatedAtUtc
            })
            .ToListAsync();

        var payoutRecords = await _context.TechnicianPayoutRecords
            .AsNoTracking()
            .Where(pr => pr.ElectricianProfileId == profile.ProfileId)
            .OrderByDescending(pr => pr.DisbursedAtUtc)
            .Take(25)
            .Select(pr => new
            {
                pr.PayoutId,
                pr.Amount,
                pr.BankName,
                pr.AccountNumberMasked,
                pr.BankTransferReference,
                pr.DisbursedAtUtc,
                pr.IsReversed,
                pr.AdminNotes
            })
            .ToListAsync();

        var payoutRequestsRaw = await _context.TechnicianPayoutRequests
            .AsNoTracking()
            .Where(req => req.ElectricianProfileId == profile.ProfileId)
            .OrderByDescending(req => req.RequestedAtUtc)
            .Take(25)
            .ToListAsync();

        var activePayoutRecords = payoutRecords.Where(pr => !pr.IsReversed).ToList();
        var payoutRequests = payoutRequestsRaw.Select(req =>
        {
            var matchedRecord = activePayoutRecords.FirstOrDefault(pr =>
                pr.PayoutId == req.SettledPayoutRecordId ||
                (pr.DisbursedAtUtc >= req.RequestedAtUtc && Math.Abs(pr.Amount - req.Amount) < 0.01m));

            return new
            {
                req.PayoutRequestId,
                req.Amount,
                req.BankName,
                req.AccountNumberMasked,
                req.Notes,
                Status = matchedRecord != null ? "Disbursed" : req.Status,
                SettledPayoutRecordId = matchedRecord?.PayoutId ?? req.SettledPayoutRecordId,
                BankTransferReference = matchedRecord?.BankTransferReference,
                req.RequestedAtUtc
            };
        }).ToList();

        decimal minPayoutAmount = _configuration.GetValue<decimal>("FinancialSettings:MinPayoutAmount", 1000.00m);
        decimal availablePayoutBalance = profile.OutstandingCommissionDebt > 0
            ? 0m
            : Math.Max(0m, profile.AppWalletBalance);

        return Ok(new
        {
            profileId = profile.ProfileId,
            userId = profile.UserId,
            technicianName = profile.User.Name,
            currentWalletBalance = profile.AppWalletBalance,
            outstandingCommissionDebt = profile.OutstandingCommissionDebt,
            availablePayoutBalance = availablePayoutBalance,
            minPayoutAmount = minPayoutAmount,
            isPayoutLocked = profile.OutstandingCommissionDebt > 0,
            isNegativeBalance = profile.AppWalletBalance < 0,
            transactions,
            payoutRecords,
            payoutRequests
        });
    }

    [Authorize(Roles = "Electrician")]
    [HttpPost("{id}/payout-request")]
    public async Task<IActionResult> RequestPayout(int id, [FromBody] ElectricianPayoutRequestDto dto)
    {
        if (dto == null)
        {
            return BadRequest(new { message = "Payout request payload is required." });
        }

        var tokenUserId = GetCurrentUserId();
        var profile = await _context.ElectricianProfiles
            .Include(p => p.User)
            .FirstOrDefaultAsync(p => p.UserId == id || p.ProfileId == id);

        if (profile == null)
        {
            return NotFound(new { message = $"Electrician profile not found for ID {id}." });
        }

        if (tokenUserId <= 0 || tokenUserId != profile.UserId)
        {
            return StatusCode(403, new { message = "You can only submit payout requests for your own wallet." });
        }

        if (profile.User == null || !profile.User.IsActive || profile.User.AccountStatus != "Active")
        {
            return BadRequest(new { message = "Your account must be active to request a payout." });
        }

        if (profile.OutstandingCommissionDebt > 0)
        {
            return BadRequest(new
            {
                message = $"Payouts locked under Zero-Debt Gate: You have LKR {profile.OutstandingCommissionDebt:N2} in outstanding cash commission debt. Settle via future digital jobs first."
            });
        }

        decimal minPayoutAmount = _configuration.GetValue<decimal>("FinancialSettings:MinPayoutAmount", 1000.00m);
        decimal availableBalance = Math.Max(0m, profile.AppWalletBalance);

        if (dto.Amount < minPayoutAmount)
        {
            return BadRequest(new
            {
                message = $"Minimum payout request amount is LKR {minPayoutAmount:N2}."
            });
        }

        if (dto.Amount > availableBalance)
        {
            return BadRequest(new
            {
                message = $"Requested amount (LKR {dto.Amount:N2}) exceeds your available withdrawable balance of LKR {availableBalance:N2}."
            });
        }

        if (string.IsNullOrWhiteSpace(dto.BankName))
        {
            return BadRequest(new { message = "Bank name is required." });
        }

        string rawAccount = Regex.Replace(dto.AccountNumber ?? string.Empty, @"[\s-]+", string.Empty);
        if (rawAccount.Length < 4)
        {
            return BadRequest(new { message = "Please provide a valid bank account reference (last 4+ digits)." });
        }

        string maskedAccount = $"****{rawAccount.Substring(rawAccount.Length - 4)}";

        var payoutRequest = new TechnicianPayoutRequest
        {
            ElectricianProfileId = profile.ProfileId,
            Amount = Math.Round(dto.Amount, 2, MidpointRounding.AwayFromZero),
            BankName = dto.BankName.Trim(),
            AccountNumberMasked = maskedAccount,
            Notes = string.IsNullOrWhiteSpace(dto.Notes) ? "Electrician wallet payout request" : dto.Notes.Trim(),
            Status = "Pending",
            RequestedAtUtc = DateTime.UtcNow
        };

        _context.TechnicianPayoutRequests.Add(payoutRequest);
        await _context.SaveChangesAsync();

        try
        {
            var adminIds = await _context.Users
                .AsNoTracking()
                .Where(u => u.Role == "Admin" && u.IsActive && u.AccountStatus == "Active")
                .Select(u => u.UserId)
                .ToListAsync();

            foreach (var adminId in adminIds)
            {
                await _notificationService.SendNotificationAsync(
                    adminId,
                    "New Payout Request",
                    $"{profile.User.Name} (Profile #{profile.ProfileId}) requested LKR {payoutRequest.Amount:N2} payout to {payoutRequest.BankName} ({maskedAccount}). Record transfer in Finance -> Payout Management.",
                    "PayoutRequest");
            }
        }
        catch
        {
            // Do not fail submitted payout request if notification push fails
        }

        return StatusCode(201, new
        {
            message = $"Payout request #{payoutRequest.PayoutRequestId} for LKR {payoutRequest.Amount:N2} submitted to Administration ({payoutRequest.BankName} {maskedAccount}).",
            payoutRequestId = payoutRequest.PayoutRequestId,
            amount = payoutRequest.Amount,
            bankName = payoutRequest.BankName,
            accountNumberMasked = payoutRequest.AccountNumberMasked,
            status = payoutRequest.Status,
            requestedAtUtc = payoutRequest.RequestedAtUtc
        });
    }

    private int GetCurrentUserId()
    {
        var idClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value
            ?? User.FindFirst("sub")?.Value
            ?? User.FindFirst("userId")?.Value;
        return int.TryParse(idClaim, out int userId) ? userId : 0;
    }
}

public class ElectricianPayoutRequestDto
{
    public decimal Amount { get; set; }
    public string BankName { get; set; } = string.Empty;
    public string AccountNumber { get; set; } = string.Empty;
    public string? Notes { get; set; }
}