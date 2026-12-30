using arcane_synergy_app_backend.Data;
using arcane_synergy_app_backend.Extensions;
using arcane_synergy_app_backend.Models;
using arcane_synergy_app_backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace arcane_synergy_app_backend.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class TransfersController : ControllerBase
{
    private readonly ArcaneSynergyContext _context;

    public TransfersController(ArcaneSynergyContext context)
    {
        _context = context;
    }

	[HttpGet("export")]
	public async Task<IActionResult> GetTransfersForExport([FromQuery] List<int>? admissionIds)
	{
		var query = _context.Transfers.AsQueryable();

		if (admissionIds != null && admissionIds.Count > 0)
		{
			query = query.Where(transfer => admissionIds.Contains(transfer.AdmissionId));
		}

		var transfers = await query
			.AsNoTracking()
			.OrderBy(transfer => transfer.AdmissionId)
			.ThenBy(transfer => transfer.TransferId)
			.ToListAsync();

		return Ok(transfers);
	}


	[HttpGet]
	public async Task<IActionResult> GetTransfers(
		[FromQuery] int page = 1,
		[FromQuery] int pageSize = 10,
		[FromQuery] string? sortBy = null,
		[FromQuery] string? sortDir = "desc")
	{
		if (Paging.Normalize(page, pageSize) is not { } paging)
			return BadRequest(Paging.PageTooLargeMessage);
		(page, pageSize) = (paging.Page, paging.PageSize);

		var query = ApplyTransfersSort(_context.Transfers.AsNoTracking(), sortBy, sortDir);

		var totalCount = await query.CountAsync();

		var transfers = await query
			.Skip(paging.Skip)
			.Take(pageSize)
			.ToListAsync();

		return Ok(new
		{
			items = transfers,
			totalCount,
			page,
			pageSize
		});
	}

	[HttpGet("{id}")]
	public async Task<IActionResult> GetTransfer(int id)
	{
		var transfer = await _context.Transfers
			.AsNoTracking()
			.FirstOrDefaultAsync(t => t.TransferId == id);
		if (transfer == null)
		{
			return NotFound();
		}
		return Ok(transfer);
	}

	[HttpGet("admission/{admissionId}")]
	public async Task<IActionResult> GetTransfersByAdmissionId(int admissionId)
	{
		var transfers = await _context.Transfers
			.AsNoTracking()
			.Where(t => t.AdmissionId == admissionId)
			.OrderBy(t => t.AdmissionDate)
			.ThenBy(t => t.TransferId)
			.ToListAsync();
		return Ok(transfers);
	}

	[HttpPost]
	public async Task<IActionResult> AddTransfer([FromBody] Transfer transfer)
	{
		var editedBy = User.GetUserName();
		if (editedBy == null) return Forbid();

		var dateError = transfer.ValidateAdmissionDate(ClinicTime.Today)
			?? transfer.ValidateTimeOfAdmission(ClinicTime.Today)
			?? transfer.ValidateDischargeDate(ClinicTime.Today)
			?? transfer.ValidateDateNotified(ClinicTime.Today);
		if (dateError != null) return BadRequest(dateError);

		transfer.Notes = string.IsNullOrWhiteSpace(transfer.Notes) ? null : transfer.Notes.Trim();
		transfer.LastEditedBy = editedBy;
		transfer.LastEditedAt = DateTime.UtcNow;

		if (transfer.IsFinalDischarge)
		{
			var hasFinalTransfer = await _context.Transfers
				.AnyAsync(t => t.AdmissionId == transfer.AdmissionId && t.IsFinalDischarge);

			if (hasFinalTransfer)
			{
				return Conflict("This admission already has a final transfer.");
			}
		}

		_context.Transfers.Add(transfer);

		await AdjustAdmissionAsync(
			transfer.AdmissionId,
			transferCountDelta: 1,
			updateFinalDischargeDate: transfer.IsFinalDischarge,
			finalDischargeDate: transfer.DischargeDate);

		try
		{
			await _context.SaveChangesAsync();
		}
		catch (DbUpdateException ex) when (IsFinalDischargeUniqueViolation(ex))
		{
			return Conflict("This admission already has a final transfer.");
		}

		return CreatedAtAction(nameof(GetTransfer),
			new { id = transfer.TransferId },
			transfer);
	}

	[HttpPut("{id}")]
	public async Task<IActionResult> UpdateTransfer(int id, [FromBody] Transfer transfer)
	{
        if (id != transfer.TransferId)
            return BadRequest("TransferId mismatch");

		var dateError = transfer.ValidateAdmissionDate(ClinicTime.Today)
			?? transfer.ValidateTimeOfAdmission(ClinicTime.Today)
			?? transfer.ValidateDischargeDate(ClinicTime.Today)
			?? transfer.ValidateDateNotified(ClinicTime.Today);
		if (dateError != null) return BadRequest(dateError);

		var existingTransfer = await _context.Transfers.FindAsync(id);
		if (existingTransfer == null)
		{
			return NotFound();
		}

		var editedBy = User.GetUserName();
		if (editedBy == null) return Forbid();

		if (transfer.IsFinalDischarge)
		{
			var hasFinalTransfer = await _context.Transfers
				.AnyAsync(t => t.AdmissionId == transfer.AdmissionId && t.IsFinalDischarge && t.TransferId != id);

			if (hasFinalTransfer)
			{
				return Conflict("This admission already has a final transfer.");
			}
		}

		var originalAdmissionId = existingTransfer.AdmissionId;
		var wasFinalDischarge = existingTransfer.IsFinalDischarge;
		var admissionChanged = transfer.AdmissionId != originalAdmissionId;

        existingTransfer.AdmissionId = transfer.AdmissionId;
        existingTransfer.AdmissionDate = transfer.AdmissionDate;
        existingTransfer.DischargeDate = transfer.DischargeDate;
        existingTransfer.IsFinalDischarge = transfer.IsFinalDischarge;
        existingTransfer.FacilityType = transfer.FacilityType;
        existingTransfer.Facility = transfer.Facility;
        existingTransfer.Type = transfer.Type;
        existingTransfer.TimeOfAdmission = transfer.TimeOfAdmission;
        existingTransfer.DX = transfer.DX;
        existingTransfer.NotificationSource = transfer.NotificationSource;
        existingTransfer.DateNotified = transfer.DateNotified;
        existingTransfer.DischargeTo = transfer.DischargeTo;
        existingTransfer.Notes = string.IsNullOrWhiteSpace(transfer.Notes) ? null : transfer.Notes.Trim();
        existingTransfer.LastEditedBy = editedBy;
        existingTransfer.LastEditedAt = DateTime.UtcNow;

		if (admissionChanged)
		{
			await AdjustAdmissionAsync(
				originalAdmissionId,
				transferCountDelta: -1,
				updateFinalDischargeDate: wasFinalDischarge,
				finalDischargeDate: null);

			await AdjustAdmissionAsync(
				transfer.AdmissionId,
				transferCountDelta: 1,
				updateFinalDischargeDate: transfer.IsFinalDischarge,
				finalDischargeDate: transfer.DischargeDate);
		}
		else if (wasFinalDischarge || transfer.IsFinalDischarge)
		{
			await AdjustAdmissionAsync(
				transfer.AdmissionId,
				transferCountDelta: 0,
				updateFinalDischargeDate: true,
				finalDischargeDate: transfer.IsFinalDischarge ? transfer.DischargeDate : null);
		}

		try
		{
			await _context.SaveChangesAsync();
		}
		catch (DbUpdateException ex) when (IsFinalDischargeUniqueViolation(ex))
		{
			return Conflict("This admission already has a final transfer.");
		}
		return Ok(existingTransfer);
	}

	[HttpPost("{id}/move-to-admission")]
	public async Task<IActionResult> MoveTransferToAdmission(int id)
	{
		var editedBy = User.GetUserName();
		if (editedBy == null) return Forbid();

		var transfer = await _context.Transfers
			.Include(t => t.Admission)
			.FirstOrDefaultAsync(t => t.TransferId == id);

		if (transfer == null)
		{
			return NotFound();
		}

		var admission = new Admission
		{
			PatientID = transfer.Admission!.PatientID,
			FacilityType = transfer.FacilityType,
			Facility = transfer.Facility,
			Type = transfer.Type,
			TimeOfAdmission = transfer.TimeOfAdmission,
			DX = transfer.DX,
			NotificationSource = transfer.NotificationSource,
			DateNotified = transfer.DateNotified,
			AdmissionDate = transfer.AdmissionDate,
			DischargeDate = transfer.DischargeDate,
			DischargeTo = transfer.DischargeTo,
			Notes = transfer.Notes,
			LastEditedBy = editedBy,
			LastEditedAt = DateTime.UtcNow
		};

		admission.UpdateCalculatedFields();

		_context.Admissions.Add(admission);
		_context.Transfers.Remove(transfer);

		await AdjustAdmissionAsync(
			transfer.AdmissionId,
			transferCountDelta: -1,
			updateFinalDischargeDate: transfer.IsFinalDischarge,
			finalDischargeDate: null);

		await _context.SaveChangesAsync();

		return Ok(admission);
	}

	[HttpDelete("{id}")]
	public async Task<IActionResult> Delete(int id)
	{
		if (User.GetUserName() == null) return Forbid();

		var transfer = await _context.Transfers.FindAsync(id);
		if (transfer == null)
		{
			return NotFound();
		}

		_context.Transfers.Remove(transfer);

		await AdjustAdmissionAsync(
			transfer.AdmissionId,
			transferCountDelta: -1,
			updateFinalDischargeDate: transfer.IsFinalDischarge,
			finalDischargeDate: null);

		await _context.SaveChangesAsync();
		return NoContent();
	}

	private async Task AdjustAdmissionAsync(
		int admissionId,
		int transferCountDelta,
		bool updateFinalDischargeDate,
		DateTime? finalDischargeDate)
	{
		if (transferCountDelta == 0 && !updateFinalDischargeDate)
		{
			return;
		}

		var admission = await _context.Admissions
			.FirstOrDefaultAsync(a => a.AdmissionId == admissionId);
		if (admission == null)
		{
			return;
		}

		admission.CountOfTransfers += transferCountDelta;
		if (updateFinalDischargeDate)
		{
			admission.FinalDischargeDate = finalDischargeDate;
		}
		admission.UpdateCalculatedFields();
	}

	private static bool IsFinalDischargeUniqueViolation(DbUpdateException ex)
	{
		return ex.InnerException is SqlException sqlEx
			&& (sqlEx.Number == 2601 || sqlEx.Number == 2627);
	}

	private static IQueryable<Transfer> ApplyTransfersSort(
		IQueryable<Transfer> query,
		string? sortBy,
		string? sortDir)
	{
		bool descending = !string.Equals(sortDir, "asc", StringComparison.OrdinalIgnoreCase);

		IOrderedQueryable<Transfer> ordered = sortBy?.ToLowerInvariant() switch
		{
			"dischargedate" => descending
				? query.OrderByDescending(t => t.DischargeDate)
				: query.OrderBy(t => t.DischargeDate),
			"type" => descending
				? query.OrderByDescending(t => t.Type)
				: query.OrderBy(t => t.Type),
			_ => descending
				? query.OrderByDescending(t => t.AdmissionDate)
				: query.OrderBy(t => t.AdmissionDate)
		};

		return ordered.ThenBy(t => t.TransferId);
	}
}
