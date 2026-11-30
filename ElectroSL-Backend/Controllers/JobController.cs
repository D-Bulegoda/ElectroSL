using System.Security.Claims;
using System.Security.Cryptography;
using ElectroSL_Backend.Data;
using ElectroSL_Backend.DTOs.Job;
using ElectroSL_Backend.Models;
using ElectroSL_Backend.Services.Implementations;
using ElectroSL_Backend.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ElectroSL_Backend.Controllers;

[Route("api/[controller]")]
[ApiController]
public class JobController : ControllerBase
{
    private readonly IJobService _jobService;
    private readonly IDocumentStorageService _documentStorageService;
    private readonly ElectroSLDbContext _context;
    private readonly JobPricingService _pricingService;

    public JobController(
        IJobService jobService,
        IDocumentStorageService documentStorageService,
        ElectroSLDbContext context,
        JobPricingService pricingService)
    {
        _jobService = jobService;
        _documentStorageService = documentStorageService;
        _context = context;
        _pricingService = pricingService;
    }

    // 1. Customer creates a new job (direct open dispatch, no bidding)
    [Authorize(Roles = "Customer")]
    [HttpPost("create")]
    public async Task<IActionResult> CreateJob([FromBody] CreateJobDto request)
    {
        if (!ModelState.IsValid)
        {
            return BadRequest(ModelState);
        }

        var tokenUserId = GetCurrentUserId();
        var customerId = tokenUserId > 0 ? tokenUserId : request.CustomerId;

        if (customerId <= 0)
        {
            return Unauthorized(new { message = "Valid customer authentication is required." });
        }

        var customerExists = await _context.Users
            .AnyAsync(u => u.UserId == customerId && u.Role == "Customer" && u.IsActive && u.AccountStatus == "Active");
        if (!customerExists)
        {
            return BadRequest(new { message = "Customer account is not active or could not be found." });
        }

        var job = new Job
        {
            CustomerId = customerId,
            JobType = string.IsNullOrWhiteSpace(request.JobType) ? "Maintenance" : request.JobType.Trim(),
            Description = !string.IsNullOrWhiteSpace(request.Title) && !request.Description.Contains(request.Title.Trim(), StringComparison.OrdinalIgnoreCase)
                ? $"{request.Title.Trim()} — {request.Description.Trim()}"
                : request.Description.Trim(),
            LocationLat = request.LocationLat,
            LocationLng = request.LocationLng,
            IsEmergency = request.IsEmergency,
            Status = "Pending",
            StartOTP = GenerateSixDigitOtp(),
            ConcurrencyVersion = 1,
            CreatedAt = DateTime.UtcNow
        };

        _context.Jobs.Add(job);
        await _context.SaveChangesAsync();

        return StatusCode(201, new
        {
            message = "Job created and dispatched to nearby electricians.",
            jobId = job.JobId,
            job = new
            {
                job.JobId,
                job.CustomerId,
                job.JobType,
                job.Description,
                job.LocationLat,
                job.LocationLng,
                job.IsEmergency,
                job.Status,
                job.StartOTP,
                job.CreatedAt
            }
        });
    }

    // 2. Electricians view all open/pending jobs (or filter within 10 km when lat/lng are provided)
    [Authorize(Roles = "Electrician")]
    [HttpGet("open")]
    [HttpGet("nearby")]
    public async Task<IActionResult> GetNearbyOrOpenJobs(
        [FromQuery] double? lat,
        [FromQuery] double? lng,
        [FromQuery] double radiusKm = 10.0)
    {
        var electricianUserId = GetCurrentUserId();
        var profile = await _context.ElectricianProfiles
            .Include(p => p.User)
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserId == electricianUserId);

        if (profile == null || profile.VerificationStatus != "Approved" || !profile.IsApprovedByAdmin)
        {
            return StatusCode(403, new
            {
                message = "Only admin-approved electricians can view and accept incoming job dispatches.",
                verificationStatus = profile?.VerificationStatus ?? "Pending"
            });
        }

        if (profile.User == null || !profile.User.IsActive || profile.User.AccountStatus != "Active")
        {
            return StatusCode(403, new
            {
                message = "Your account is not active."
            });
        }

        var openJobs = await _context.Jobs
            .AsNoTracking()
            .Include(j => j.Customer)
            .Where(j => (j.Status == "Open" || j.Status == "Pending") && j.ElectricianId == null)
            .OrderByDescending(j => j.IsEmergency)
            .ThenByDescending(j => j.CreatedAt)
            .Select(j => new
            {
                j.JobId,
                j.CustomerId,
                CustomerName = j.Customer != null ? j.Customer.Name : $"Customer #{j.CustomerId}",
                CustomerAddress = j.Customer != null ? j.Customer.Address : string.Empty,
                j.JobType,
                j.Description,
                Title = j.IsEmergency ? $"🚨 {j.JobType} (Emergency)" : j.JobType,
                j.LocationLat,
                j.LocationLng,
                j.IsEmergency,
                j.Status,
                j.CreatedAt
            })
            .ToListAsync();

        if (lat.HasValue && lng.HasValue && (lat.Value != 0 || lng.Value != 0))
        {
            var nearby = openJobs
                .Select(j => new
                {
                    job = j,
                    distanceKm = Math.Round(CalculateDistanceKm(lat.Value, lng.Value, j.LocationLat, j.LocationLng), 2)
                })
                .Where(x => x.distanceKm <= radiusKm)
                .OrderByDescending(x => x.job.IsEmergency)
                .ThenBy(x => x.distanceKm)
                .Select(x => new
                {
                    x.job.JobId,
                    x.job.CustomerId,
                    x.job.CustomerName,
                    x.job.CustomerAddress,
                    x.job.JobType,
                    x.job.Description,
                    x.job.Title,
                    x.job.LocationLat,
                    x.job.LocationLng,
                    x.job.IsEmergency,
                    x.job.Status,
                    x.job.CreatedAt,
                    x.distanceKm
                })
                .ToList();

            return Ok(nearby);
        }

        return Ok(openJobs);
    }

    // 3. Electrician directly accepts a pending/open job (first-come, first-served lock)
    [Authorize(Roles = "Electrician")]
    [HttpPost("{jobId}/accept")]
    public async Task<IActionResult> AcceptJob(int jobId, [FromBody] AcceptJobDto? dto = null)
    {
        var tokenUserId = GetCurrentUserId();
        var electricianId = tokenUserId > 0 ? tokenUserId : (dto?.ElectricianId ?? 0);

        if (electricianId <= 0)
        {
            return Unauthorized(new { message = "Valid electrician authentication is required." });
        }

        var profile = await _context.ElectricianProfiles
            .Include(p => p.User)
            .FirstOrDefaultAsync(p => p.UserId == electricianId);

        if (profile == null || profile.VerificationStatus != "Approved" || !profile.IsApprovedByAdmin)
        {
            return StatusCode(403, new
            {
                message = "Only admin-approved electricians can accept jobs.",
                verificationStatus = profile?.VerificationStatus ?? "Pending"
            });
        }

        if (profile.User == null || !profile.User.IsActive || profile.User.AccountStatus != "Active")
        {
            return StatusCode(403, new
            {
                message = $"Account is {profile.User?.AccountStatus?.ToLowerInvariant() ?? "inactive"} and cannot accept jobs."
            });
        }

        if (!profile.IsOnline)
        {
            return BadRequest(new
            {
                message = "Please switch your availability status to Online before accepting jobs."
            });
        }

        var job = await _context.Jobs.FindAsync(jobId);
        if (job == null)
        {
            return NotFound(new { message = "Job not found." });
        }

        if ((job.Status != "Open" && job.Status != "Pending") || job.ElectricianId.HasValue)
        {
            return Conflict(new { message = "This job has already been assigned to another electrician." });
        }

        job.ElectricianId = electricianId;
        job.Status = "Assigned";
        job.AssignedAt = DateTime.UtcNow;
        job.ConcurrencyVersion++;
        if (string.IsNullOrWhiteSpace(job.StartOTP))
        {
            job.StartOTP = GenerateSixDigitOtp();
        }

        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateConcurrencyException)
        {
            return Conflict(new { message = "This job was accepted simultaneously by another electrician or updated by an administrator." });
        }

        return Ok(new
        {
            message = "Job accepted and assigned successfully. Verify Customer Start OTP on arrival.",
            jobId = job.JobId,
            status = job.Status,
            assignedAt = job.AssignedAt
        });
    }

    // 3b. Electrician verifies Customer Start OTP and begins active work
    [Authorize(Roles = "Electrician")]
    [HttpPost("{jobId}/start")]
    public async Task<IActionResult> VerifyStartOtpAndStartJob(int jobId, [FromBody] StartJobOtpDto dto)
    {
        if (dto == null || string.IsNullOrWhiteSpace(dto.OtpCode))
        {
            return BadRequest(new { message = "A 6-digit Customer Start OTP is required." });
        }

        var electricianId = GetCurrentUserId();
        var job = await _context.Jobs.FirstOrDefaultAsync(j => j.JobId == jobId);
        if (job == null)
        {
            return NotFound(new { message = $"Job #{jobId} not found." });
        }

        if (job.ElectricianId != electricianId)
        {
            return StatusCode(403, new { message = "Only the assigned electrician can start this job." });
        }

        if (job.Status != "Assigned" && job.Status != "Accepted")
        {
            return Conflict(new { message = $"Job #{jobId} is in '{job.Status}' status and cannot be started." });
        }

        if (!string.IsNullOrWhiteSpace(job.StartOTP) &&
            !string.Equals(job.StartOTP.Trim(), dto.OtpCode.Trim(), StringComparison.Ordinal))
        {
            return BadRequest(new { message = "Incorrect Customer OTP. Please ask the customer for their live Start OTP." });
        }

        job.Status = "InProgress";
        if (string.IsNullOrWhiteSpace(job.FinalApprovalOTP))
        {
            job.FinalApprovalOTP = GenerateSixDigitOtp();
        }
        job.ConcurrencyVersion++;

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = $"Job #{jobId} OTP verified. Work is now In Progress.",
            jobId = job.JobId,
            status = job.Status
        });
    }

    // 3c. Mark job Completed (by assigned Electrician or owning Customer) & auto-calculate labour fee
    [Authorize]
    [HttpPost("{jobId}/complete")]
    public async Task<IActionResult> CompleteJob(int jobId)
    {
        var userId = GetCurrentUserId();
        var role = GetCurrentUserRole();
        var job = await _context.Jobs.FirstOrDefaultAsync(j => j.JobId == jobId);
        if (job == null)
        {
            return NotFound(new { message = $"Job #{jobId} not found." });
        }

        bool isParticipant = (role == "Electrician" && job.ElectricianId == userId)
            || (role == "Customer" && job.CustomerId == userId)
            || role == "Admin";

        if (!isParticipant)
        {
            return StatusCode(403, new { message = "You are not authorized to complete this job." });
        }

        if (job.Status == "Completed")
        {
            return Ok(new
            {
                message = "Job is already marked Completed.",
                jobId = job.JobId,
                status = job.Status,
                completedAt = job.CompletedAt,
                agreedLabourAmount = job.AgreedLabourAmount
            });
        }

        if (job.Status != "InProgress" && job.Status != "Assigned" && job.Status != "Accepted")
        {
            return Conflict(new { message = $"Job #{jobId} in '{job.Status}' status cannot be marked completed." });
        }

        var workEnd = DateTime.UtcNow;
        job.Status = "Completed";
        job.CompletedAt = workEnd;
        job.ConcurrencyVersion++;

        // Auto-generate AgreedLabourAmount if not already set manually by an admin
        if (!job.AgreedLabourAmount.HasValue || job.AgreedLabourAmount.Value <= 0)
        {
            ElectricianProfile? elecProfile = null;
            if (job.ElectricianId.HasValue)
            {
                elecProfile = await _context.ElectricianProfiles
                    .AsNoTracking()
                    .FirstOrDefaultAsync(p => p.UserId == job.ElectricianId.Value);
            }

            var workStart = job.AssignedAt ?? job.CreatedAt;
            var (autoFee, breakdownNotes) = _pricingService.CalculateAutoLabourFee(
                job,
                elecProfile,
                workStart,
                workEnd);

            job.AgreedLabourAmount = autoFee;
            job.AgreedLabourAmountSetAtUtc = workEnd;
            job.AgreedLabourNotes = breakdownNotes;
        }

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = $"Job #{jobId} marked Completed.",
            jobId = job.JobId,
            status = job.Status,
            completedAt = job.CompletedAt,
            agreedLabourAmount = job.AgreedLabourAmount,
            breakdownNotes = job.AgreedLabourNotes
        });
    }

    // 4. Live job status & details (for Customer LiveJobTracking & Electrician ActiveJobExecution)
    [Authorize]
    [HttpGet("{jobId}")]
    public async Task<IActionResult> GetJobById(int jobId)
    {
        var tokenUserId = GetCurrentUserId();
        var role = GetCurrentUserRole();

        var job = await _context.Jobs
            .AsNoTracking()
            .Where(j => j.JobId == jobId)
            .Select(j => new
            {
                j.JobId,
                j.CustomerId,
                j.ElectricianId,
                j.JobType,
                j.Description,
                j.LocationLat,
                j.LocationLng,
                j.IsEmergency,
                j.Status,
                j.CreatedAt,
                j.AssignedAt,
                j.CompletedAt,
                j.AgreedLabourAmount,
                StartOTP = (role == "Customer" && j.CustomerId == tokenUserId) ? j.StartOTP : null,
                CustomerName = _context.Users
                    .Where(u => u.UserId == j.CustomerId)
                    .Select(u => u.Name)
                    .FirstOrDefault(),
                CustomerPhone = _context.Users
                    .Where(u => u.UserId == j.CustomerId)
                    .Select(u => u.Phone)
                    .FirstOrDefault(),
                CustomerAddress = _context.Users
                    .Where(u => u.UserId == j.CustomerId)
                    .Select(u => u.Address)
                    .FirstOrDefault(),
                ElectricianName = j.ElectricianId.HasValue
                    ? _context.Users
                        .Where(u => u.UserId == j.ElectricianId.Value)
                        .Select(u => u.Name)
                        .FirstOrDefault()
                    : null,
                ElectricianPhone = j.ElectricianId.HasValue
                    ? _context.Users
                        .Where(u => u.UserId == j.ElectricianId.Value)
                        .Select(u => u.Phone)
                        .FirstOrDefault()
                    : null,
                ElectricianLat = j.ElectricianId.HasValue
                    ? _context.ElectricianProfiles
                        .Where(ep => ep.UserId == j.ElectricianId.Value)
                        .Select(ep => (double?)ep.CurrentLat)
                        .FirstOrDefault()
                    : null,
                ElectricianLng = j.ElectricianId.HasValue
                    ? _context.ElectricianProfiles
                        .Where(ep => ep.UserId == j.ElectricianId.Value)
                        .Select(ep => (double?)ep.CurrentLng)
                        .FirstOrDefault()
                    : null,
                HasReview = _context.Reviews.Any(r => r.JobId == j.JobId)
            })
            .FirstOrDefaultAsync();

        if (job == null)
        {
            return NotFound(new { message = "Job not found." });
        }

        if (role != "Admin" && job.CustomerId != tokenUserId && job.ElectricianId != tokenUserId)
        {
            return StatusCode(403, new { message = "You are not authorized to inspect this job." });
        }

        return Ok(job);
    }

    // 5. Fetch jobs belonging to the logged-in Customer or Electrician
    [Authorize]
    [HttpGet("my-jobs")]
    public async Task<IActionResult> GetMyJobs([FromQuery] int? customerId = null)
    {
        var tokenUserId = GetCurrentUserId();
        var role = GetCurrentUserRole();
        var resolvedUserId = tokenUserId > 0 ? tokenUserId : (customerId ?? 0);

        if (resolvedUserId <= 0)
        {
            return Unauthorized(new { message = "Invalid user session." });
        }

        var query = _context.Jobs.AsQueryable();

        if (role == "Electrician")
        {
            query = query.Where(j => j.ElectricianId == resolvedUserId);
        }
        else if (role == "Customer" || customerId.HasValue)
        {
            query = query.Where(j => j.CustomerId == resolvedUserId);
        }
        else
        {
            query = query.Where(j => j.CustomerId == resolvedUserId || j.ElectricianId == resolvedUserId);
        }

        var jobs = await query
            .OrderByDescending(j => j.CreatedAt)
            .Select(j => new
            {
                j.JobId,
                j.CustomerId,
                j.ElectricianId,
                j.JobType,
                j.Description,
                Title = j.IsEmergency ? $"🚨 {j.JobType} (Emergency)" : j.JobType,
                Category = j.JobType,
                Address = !string.IsNullOrWhiteSpace(j.Description)
                    ? j.Description
                    : $"GPS ({j.LocationLat:F4}, {j.LocationLng:F4})",
                j.LocationLat,
                j.LocationLng,
                j.IsEmergency,
                j.Status,
                j.CreatedAt,
                j.AssignedAt,
                j.CompletedAt,
                j.AgreedLabourAmount,
                StartOTP = (role == "Customer" && j.CustomerId == resolvedUserId) ? j.StartOTP : null,
                HasReview = _context.Reviews.Any(r => r.JobId == j.JobId),
                HasPayment = _context.PaymentTransactions.Any(pt => pt.JobId == j.JobId),
                EquipmentClaimsCount = _context.JobUsedEquipments.Count(e => e.JobId == j.JobId),
                CustomerName = _context.Users
                    .Where(u => u.UserId == j.CustomerId)
                    .Select(u => u.Name)
                    .FirstOrDefault(),
                CustomerAddress = _context.Users
                    .Where(u => u.UserId == j.CustomerId)
                    .Select(u => u.Address)
                    .FirstOrDefault(),
                ElectricianName = j.ElectricianId.HasValue
                    ? _context.Users
                        .Where(u => u.UserId == j.ElectricianId.Value)
                        .Select(u => u.Name)
                        .FirstOrDefault()
                    : null
            })
            .ToListAsync();

        return Ok(jobs);
    }

    [Authorize]
    [HttpPost("{jobId}/equipment-claims")]
    public async Task<IActionResult> SubmitEquipmentClaims(int jobId, [FromBody] List<EquipmentItemDto> items)
    {
        if (!ModelState.IsValid)
        {
            return BadRequest(ModelState);
        }

        var electricianUserId = GetCurrentUserId();
        var result = await _jobService.SubmitEquipmentClaimsAsync(jobId, items, electricianUserId);

        return MapSubmissionResult(result);
    }

    [Authorize]
    [HttpPost("equipment-list")]
    public async Task<IActionResult> SubmitEquipmentList([FromBody] EquipmentListDto dto)
    {
        if (!ModelState.IsValid)
        {
            return BadRequest(ModelState);
        }

        var electricianUserId = GetCurrentUserId();
        var result = await _jobService.SubmitEquipmentClaimsAsync(dto.JobId, dto.Items, electricianUserId);

        return MapSubmissionResult(result);
    }

    [Authorize]
    [HttpPost("{jobId}/equipment-claims/with-receipt")]
    [Consumes("multipart/form-data")]
    public async Task<IActionResult> SubmitSingleClaimWithReceipt(int jobId, [FromForm] SubmitSingleClaimFormDto formDto)
    {
        if (!ModelState.IsValid)
        {
            return BadRequest(ModelState);
        }

        var electricianUserId = GetCurrentUserId();
        var result = await _jobService.SubmitSingleClaimWithReceiptAsync(jobId, formDto, electricianUserId);

        return MapSubmissionResult(result);
    }

    [Authorize]
    [HttpGet("{jobId}/equipment")]
    public async Task<IActionResult> GetJobEquipment(int jobId)
    {
        var currentUserId = GetCurrentUserId();
        var userRole = GetCurrentUserRole();
        var result = await _jobService.GetJobEquipmentClaimsAsync(jobId, currentUserId, userRole);

        return result.Status switch
        {
            QueryResultStatus.Success => Ok(result.Claims),
            QueryResultStatus.NotFound => NotFound(new { message = result.Message }),
            QueryResultStatus.Forbidden => StatusCode(403, new { message = result.Message }),
            _ => BadRequest(new { message = result.Message })
        };
    }

    [Authorize]
    [HttpGet("receipts/{fileName}")]
    public async Task<IActionResult> GetReceiptImage(string fileName)
    {
        var currentUserId = GetCurrentUserId();
        var userRole = GetCurrentUserRole();
        var result = await _jobService.GetAuthorizedReceiptStreamAsync(fileName, currentUserId, userRole);

        return result.Status switch
        {
            ReceiptAuthStatus.Success => File(result.Stream!, result.ContentType, result.FileName),
            ReceiptAuthStatus.NotFound => NotFound(new { message = result.Message }),
            ReceiptAuthStatus.Forbidden => StatusCode(403, new { message = result.Message }),
            _ => BadRequest(new { message = result.Message })
        };
    }

    private int GetCurrentUserId()
    {
        var idClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value
            ?? User.FindFirst("sub")?.Value
            ?? User.FindFirst("userId")?.Value;
        return int.TryParse(idClaim, out int userId) ? userId : 0;
    }

    private string GetCurrentUserRole()
    {
        return User.FindFirst(ClaimTypes.Role)?.Value
            ?? User.FindFirst("role")?.Value
            ?? string.Empty;
    }

    private static double CalculateDistanceKm(double lat1, double lng1, double lat2, double lng2)
    {
        const double EarthRadiusKm = 6371.0;
        var dLat = (lat2 - lat1) * Math.PI / 180.0;
        var dLng = (lng2 - lng1) * Math.PI / 180.0;

        var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2) +
                Math.Cos(lat1 * Math.PI / 180.0) * Math.Cos(lat2 * Math.PI / 180.0) *
                Math.Sin(dLng / 2) * Math.Sin(dLng / 2);

        var c = 2 * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1 - a));
        return EarthRadiusKm * c;
    }

    private static string GenerateSixDigitOtp()
    {
        return RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
    }

    private IActionResult MapSubmissionResult(EquipmentClaimSubmissionResult result)
    {
        return result.Status switch
        {
            ClaimSubmissionStatus.Success => StatusCode(201, new
            {
                message = result.Message,
                claims = result.Claims,
                autoApprovedCount = result.AutoApprovedCount,
                flaggedCount = result.FlaggedCount
            }),
            ClaimSubmissionStatus.NotFound => NotFound(new { message = result.Message }),
            ClaimSubmissionStatus.Forbidden => StatusCode(403, new { message = result.Message }),
            ClaimSubmissionStatus.Invalid => BadRequest(new { message = result.Message }),
            ClaimSubmissionStatus.Duplicate => Conflict(new { message = result.Message }),
            _ => BadRequest(new { message = result.Message })
        };
    }
}

public class StartJobOtpDto
{
    public string OtpCode { get; set; } = string.Empty;
}