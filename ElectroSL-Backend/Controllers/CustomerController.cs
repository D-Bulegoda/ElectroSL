using System.Security.Claims;
using ElectroSL_Backend.Data;
using ElectroSL_Backend.DTOs.Job;
using ElectroSL_Backend.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ElectroSL_Backend.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class CustomerController : ControllerBase
{
    private readonly ElectroSLDbContext _context;

    public CustomerController(ElectroSLDbContext context)
    {
        _context = context;
    }

    [HttpGet("{customerId}/jobs")]
    public async Task<IActionResult> GetCustomerJobs(int customerId)
    {
        var tokenUserId = GetCurrentUserId();
        var role = User.FindFirst(ClaimTypes.Role)?.Value ?? User.FindFirst("role")?.Value ?? string.Empty;
        if (role != "Admin" && tokenUserId != customerId)
        {
            return StatusCode(403, new { message = "You can only view your own customer jobs." });
        }

        var jobEntities = await _context.Jobs
            .AsNoTracking()
            .Include(j => j.Customer)
            .Include(j => j.Electrician)
                .ThenInclude(u => u!.ElectricianProfile)
            .Include(j => j.Review)
            .Include(j => j.PaymentTransaction)
            .Include(j => j.JobUsedEquipments)
            .Where(j => j.CustomerId == customerId)
            .OrderByDescending(j => j.CreatedAt)
            .ToListAsync();

        var jobs = jobEntities
            .Select(j => j.ToPortalDto(tokenUserId, role))
            .ToList();

        return Ok(jobs);
    }

    [HttpGet("{customerId}/jobs/{jobId}")]
    public async Task<IActionResult> GetCustomerJobById(int customerId, int jobId)
    {
        var tokenUserId = GetCurrentUserId();
        var role = User.FindFirst(ClaimTypes.Role)?.Value ?? User.FindFirst("role")?.Value ?? string.Empty;
        if (role != "Admin" && tokenUserId != customerId)
        {
            return StatusCode(403, new { message = "You can only view your own customer jobs." });
        }

        var jobEntity = await _context.Jobs
            .AsNoTracking()
            .Include(j => j.Customer)
            .Include(j => j.Electrician)
                .ThenInclude(u => u!.ElectricianProfile)
            .Include(j => j.Review)
            .Include(j => j.PaymentTransaction)
            .Include(j => j.JobUsedEquipments)
            .FirstOrDefaultAsync(j => j.CustomerId == customerId && j.JobId == jobId);

        if (jobEntity == null)
        {
            return NotFound(new { message = $"Job #{jobId} was not found for this customer." });
        }

        return Ok(jobEntity.ToPortalDto(tokenUserId, role));
    }

    [HttpPost("{customerId}/review")]
    public async Task<IActionResult> SubmitReview(int customerId, [FromBody] CustomerReviewSubmitDto dto)
    {
        var tokenUserId = GetCurrentUserId();
        var role = User.FindFirst(ClaimTypes.Role)?.Value ?? User.FindFirst("role")?.Value ?? string.Empty;
        if (role != "Admin" && tokenUserId != customerId)
        {
            return StatusCode(403, new { message = "You can only submit reviews for your own jobs." });
        }

        if (dto == null || dto.JobId <= 0)
        {
            return BadRequest(new { message = "A valid JobId is required." });
        }

        if (dto.Rating < 1m || dto.Rating > 5m)
        {
            return BadRequest(new { message = "Rating must be between 1 and 5 stars." });
        }

        if (string.IsNullOrWhiteSpace(dto.Comment))
        {
            return BadRequest(new { message = "Please enter a review comment." });
        }

        var job = await _context.Jobs.FirstOrDefaultAsync(j => j.JobId == dto.JobId && j.CustomerId == customerId);
        if (job == null)
        {
            return NotFound(new { message = $"Job #{dto.JobId} was not found for this customer." });
        }

        if (!job.ElectricianId.HasValue)
        {
            return BadRequest(new { message = "Cannot submit a review because no electrician was assigned to this job." });
        }

        bool hasPaid = await _context.PaymentTransactions.AnyAsync(pt => pt.JobId == job.JobId);
        if (job.Status != "Completed" && !hasPaid)
        {
            return BadRequest(new { message = "Reviews can only be submitted after job completion or settlement." });
        }

        bool alreadyReviewed = await _context.Reviews.AnyAsync(r => r.JobId == job.JobId);
        if (alreadyReviewed)
        {
            return Conflict(new { message = $"A review has already been submitted for Job #{job.JobId}." });
        }

        var review = new Review
        {
            JobId = job.JobId,
            ElectricianId = job.ElectricianId.Value,
            Rating = Math.Round(dto.Rating, 1),
            Comment = dto.Comment.Trim()
        };

        _context.Reviews.Add(review);
        await _context.SaveChangesAsync();

        return StatusCode(201, new
        {
            message = "Review submitted successfully. Thank you for your feedback!",
            reviewId = review.ReviewId,
            jobId = review.JobId,
            electricianId = review.ElectricianId,
            rating = review.Rating,
            comment = review.Comment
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

public class CustomerReviewSubmitDto
{
    public int JobId { get; set; }
    public int? ElectricianId { get; set; }
    public decimal Rating { get; set; }
    public string Comment { get; set; } = string.Empty;
}
