using System.Security.Claims;
using System.Security.Cryptography;
using ElectroSL_Backend.Data;
using ElectroSL_Backend.DTOs.Job;
using ElectroSL_Backend.Models;
using ElectroSL_Backend.Services;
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
    private readonly INotificationService _notificationService;
    private readonly ElectroSLDbContext _context;
    private readonly JobPricingService _pricingService;

    public JobController(
        IJobService jobService,
        IDocumentStorageService documentStorageService,
        INotificationService notificationService,
        ElectroSLDbContext context,
        JobPricingService pricingService)
    {
        _jobService = jobService;
        _documentStorageService = documentStorageService;
        _notificationService = notificationService;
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

        int? assignedElectricianId = null;
        string initialStatus = "Pending";
        DateTime? assignedAt = null;
        string? assignedElectricianName = null;

        if (request.PreferredElectricianId.HasValue)
        {
            var preferredProfile = await _context.ElectricianProfiles
                .AsNoTracking()
                .Include(p => p.User)
                .FirstOrDefaultAsync(p => p.UserId == request.PreferredElectricianId.Value);

            if (preferredProfile == null || preferredProfile.VerificationStatus != "Approved" || !preferredProfile.IsApprovedByAdmin)
            {
                return BadRequest(new { message = "Selected electrician is not verified/approved by administration." });
            }

            if (preferredProfile.User == null || !preferredProfile.User.IsActive || preferredProfile.User.AccountStatus != "Active")
            {
                return BadRequest(new { message = "Selected electrician account is not active." });
            }

            if (!preferredProfile.IsOnline)
            {
                return BadRequest(new { message = "Selected electrician is currently offline. Please choose an online technician or broadcast to open requests." });
            }

            if (preferredProfile.UserId == customerId)
            {
                return BadRequest(new { message = "You cannot dispatch a job directly to your own account." });
            }

            assignedElectricianId = preferredProfile.UserId;
            assignedElectricianName = preferredProfile.User.Name;
            initialStatus = "Assigned";
            assignedAt = DateTime.UtcNow;
        }

        var job = new Job
        {
            CustomerId = customerId,
            ElectricianId = assignedElectricianId,
            JobType = string.IsNullOrWhiteSpace(request.JobType) ? "Maintenance" : request.JobType.Trim(),
            Description = !string.IsNullOrWhiteSpace(request.Title) && !request.Description.Contains(request.Title.Trim(), StringComparison.OrdinalIgnoreCase)
                ? $"{request.Title.Trim()} — {request.Description.Trim()}"
                : request.Description.Trim(),
            LocationLat = request.LocationLat,
            LocationLng = request.LocationLng,
            IsEmergency = request.IsEmergency,
            Status = initialStatus,
            AssignedAt = assignedAt,
            StartOTP = GenerateSixDigitOtp(),
            ConcurrencyVersion = 1,
            CreatedAt = DateTime.UtcNow
        };

        _context.Jobs.Add(job);
        await _context.SaveChangesAsync();

        try
        {
            if (assignedElectricianId.HasValue)
            {
                await _notificationService.SendNotificationAsync(
                    assignedElectricianId.Value,
                    job.IsEmergency ? "URGENT Direct SOS Dispatch" : "Direct Job Dispatch",
                    $"A customer directly dispatched Job #{job.JobId} ({job.JobType}) to you. Open Active Job Execution to review details.",
                    job.IsEmergency ? "EmergencySOS" : "JobAssigned",
                    job.JobId);
            }
            else
            {
                var onlineTechIds = await _context.ElectricianProfiles
                    .AsNoTracking()
                    .Where(p => p.VerificationStatus == "Approved"
                        && p.IsApprovedByAdmin
                        && p.IsOnline
                        && p.User.IsActive
                        && p.User.AccountStatus == "Active"
                        && p.UserId != customerId)
                    .Select(p => p.UserId)
                    .Take(25)
                    .ToListAsync();

                foreach (var techId in onlineTechIds)
                {
                    await _notificationService.SendNotificationAsync(
                        techId,
                        job.IsEmergency ? "URGENT Emergency SOS Dispatch" : "New Service Request Posted",
                        job.IsEmergency
                            ? $"Urgent Emergency SOS Job #{job.JobId} posted nearby. Open Job Alerts to respond immediately."
                            : $"New {job.JobType} Job #{job.JobId} is open for acceptance.",
                        job.IsEmergency ? "EmergencySOS" : "NewJobAlert",
                        job.JobId);
                }
            }
        }
        catch
        {
            // Keep job creation resilient even if live SignalR push encounters transient errors
        }

        return StatusCode(201, new
        {
            message = assignedElectricianId.HasValue
                ? $"Job #{job.JobId} directly dispatched to {assignedElectricianName}. Your Start PIN is ready for arrival."
                : "Job created and dispatched to nearby electricians.",
            jobId = job.JobId,
            job = new
            {
                job.JobId,
                job.CustomerId,
                job.ElectricianId,
                electricianName = assignedElectricianName,
                job.JobType,
                job.Description,
                job.LocationLat,
                job.LocationLng,
                job.IsEmergency,
                job.Status,
                job.StartOTP,
                job.AssignedAt,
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

        if (job.CustomerId == electricianId)
        {
            return BadRequest(new { message = "A user cannot be assigned as both customer and electrician on the same job." });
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

        await _notificationService.SendNotificationAsync(
            job.CustomerId,
            "Electrician Assigned",
            $"An electrician has accepted Job #{job.JobId} and is preparing to travel. Share your Start PIN only upon arrival.",
            "JobAssigned",
            job.JobId);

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
            return BadRequest(new { message = "A 6-digit Customer Start PIN is required." });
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

        if (string.IsNullOrWhiteSpace(job.StartOTP) ||
            !string.Equals(job.StartOTP.Trim(), dto.OtpCode.Trim(), StringComparison.Ordinal))
        {
            return BadRequest(new { message = "Incorrect Customer PIN. Please verify the 6-digit Start PIN with the customer." });
        }

        job.Status = "InProgress";
        job.StartedAt = DateTime.UtcNow;
        if (string.IsNullOrWhiteSpace(job.FinalApprovalOTP))
        {
            job.FinalApprovalOTP = GenerateSixDigitOtp();
        }
        job.ConcurrencyVersion++;

        await _context.SaveChangesAsync();

        await _notificationService.SendNotificationAsync(
            job.CustomerId,
            "Work Started",
            $"Your electrician arrived and verified the Start PIN for Job #{job.JobId}. Work is now in progress.",
            "JobStarted",
            job.JobId);

        return Ok(new
        {
            message = $"Job #{jobId} PIN verified. Work is now In Progress.",
            jobId = job.JobId,
            status = job.Status,
            startedAt = job.StartedAt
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

            var workStart = job.StartedAt ?? job.AssignedAt ?? job.CreatedAt;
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

        await _notificationService.SendNotificationAsync(
            job.CustomerId,
            "Job Completed",
            $"Job #{job.JobId} has been marked Completed. You can now review the bill or rate the service.",
            "JobCompleted",
            job.JobId);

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

        var jobEntity = await _context.Jobs
            .AsNoTracking()
            .Include(j => j.Customer)
            .Include(j => j.Electrician)
                .ThenInclude(u => u!.ElectricianProfile)
            .Include(j => j.Review)
            .Include(j => j.PaymentTransaction)
            .Include(j => j.JobUsedEquipments)
            .FirstOrDefaultAsync(j => j.JobId == jobId);

        if (jobEntity == null)
        {
            return NotFound(new { message = "Job not found." });
        }

        if (role != "Admin" && jobEntity.CustomerId != tokenUserId && jobEntity.ElectricianId != tokenUserId)
        {
            return StatusCode(403, new { message = "You are not authorized to inspect this job." });
        }

        return Ok(jobEntity.ToPortalDto(tokenUserId, role));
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

        var query = _context.Jobs
            .AsNoTracking()
            .Include(j => j.Customer)
            .Include(j => j.Electrician)
                .ThenInclude(u => u!.ElectricianProfile)
            .Include(j => j.Review)
            .Include(j => j.PaymentTransaction)
            .Include(j => j.JobUsedEquipments)
            .AsQueryable();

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

        var jobEntities = await query
            .OrderByDescending(j => j.CreatedAt)
            .ToListAsync();

        var jobs = jobEntities
            .Select(j => j.ToPortalDto(resolvedUserId, role))
            .ToList();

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