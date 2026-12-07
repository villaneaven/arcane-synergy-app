using arcane_synergy_app_backend.Data;
using arcane_synergy_app_backend.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace arcane_synergy_app_backend.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class PatientsController : ControllerBase
{
    private readonly ArcaneSynergyContext _context;

    public PatientsController(ArcaneSynergyContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetPatients(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 25,
        [FromQuery] string? search = null,
        [FromQuery] string? sortBy = null,
        [FromQuery] string? sortDir = "asc",
        [FromQuery] string? group = null,
        [FromQuery] string? insurance = null,
        [FromQuery] string? clinic = null)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = _context.Patients.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(p =>
                p.FirstName.StartsWith(term) ||
                p.LastName.StartsWith(term) ||
                (p.FullName != null && p.FullName.StartsWith(term)) ||
                (p.MRN != null && p.MRN.StartsWith(term)));
        }

        if (!string.IsNullOrWhiteSpace(group))
        {
            var value = group.Trim();
            query = query.Where(p => p.Group == value);
        }

        if (!string.IsNullOrWhiteSpace(insurance))
        {
            var value = insurance.Trim();
            query = query.Where(p => p.Insurance == value);
        }

        if (!string.IsNullOrWhiteSpace(clinic))
        {
            var value = clinic.Trim();
            query = query.Where(p => p.Clinic == value);
        }

        bool descending = string.Equals(sortDir, "desc", StringComparison.OrdinalIgnoreCase);
        IOrderedQueryable<Patient> orderedQuery = sortBy?.ToLowerInvariant() switch
        {
            "firstname" => descending ? query.OrderByDescending(p => p.FirstName) : query.OrderBy(p => p.FirstName),
            "fullname" => descending ? query.OrderByDescending(p => p.FullName) : query.OrderBy(p => p.FullName),
            "dob" => descending ? query.OrderByDescending(p => p.DOB) : query.OrderBy(p => p.DOB),
            "mrn" => descending ? query.OrderByDescending(p => p.MRN) : query.OrderBy(p => p.MRN),
            "group" => descending ? query.OrderByDescending(p => p.Group) : query.OrderBy(p => p.Group),
            "insurance" => descending ? query.OrderByDescending(p => p.Insurance) : query.OrderBy(p => p.Insurance),
            "pcp" => descending ? query.OrderByDescending(p => p.PCP) : query.OrderBy(p => p.PCP),
            "clinic" => descending ? query.OrderByDescending(p => p.Clinic) : query.OrderBy(p => p.Clinic),
            _ => descending
                ? query.OrderByDescending(p => p.LastName).ThenByDescending(p => p.FirstName)
                : query.OrderBy(p => p.LastName).ThenBy(p => p.FirstName)
        };

        query = orderedQuery.ThenBy(p => p.PatientID);

        var totalCount = await query.CountAsync();

        var skipLong = ((long)page - 1) * pageSize;
        if (skipLong > int.MaxValue) return BadRequest("Requested page is too large.");

        var patients = await query
            .Skip((int)skipLong)
            .Take(pageSize)
            .ToListAsync();

        return Ok(new
        {
            items = patients,
            totalCount,
            page,
            pageSize
        });
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetPatient(int id)
    {
        var patient = await _context.Patients
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.PatientID == id);
        return patient == null ? NotFound() : Ok(patient);
    }
    
    public record PatientSearchResult(int PatientID, string FullName, DateTime DOB, string? MRN);

    public record PatientSearchResponse(IReadOnlyList<PatientSearchResult> Items, bool HasMore);

    public const int MaxSearchResults = 10;

    private const int MaxSearchTerms = 5;
    private static readonly char[] SearchTermSeparators = [' ', ','];

    /// <summary>
    /// Every word in the query must match the start of the patient's first
    /// name, last name (or a later word in it, e.g. "Cruz" in "De La Cruz"),
    /// or MRN. So "Ada Lovelace", "Lovelace Ada" and "Lovelace, A" all find
    /// the same patient, and each extra word narrows the list.
    /// </summary>
    [HttpGet("search")]
    public async Task<IActionResult> SearchPatients([FromQuery] string query)
    {
        var terms = (query ?? "")
            .Split(SearchTermSeparators, StringSplitOptions.RemoveEmptyEntries)
            .Take(MaxSearchTerms)
            .ToList();

        if (terms.Count == 0)
            return Ok(new PatientSearchResponse([], false));

        var patients = _context.Patients.AsNoTracking();
        foreach (var term in terms)
        {
            patients = patients.Where(p =>
                p.FirstName.StartsWith(term) ||
                p.LastName.StartsWith(term) ||
                p.LastName.Contains(" " + term) ||
                p.LastName.Contains("-" + term) ||
                (p.MRN != null && p.MRN.StartsWith(term)));
        }

        // One extra row tells us whether the list was cut off.
        var rows = await patients
            .OrderBy(p => p.LastName)
            .ThenBy(p => p.FirstName)
            .Take(MaxSearchResults + 1)
            .Select(p => new PatientSearchResult(
                p.PatientID,
                p.FullName ?? p.LastName + ", " + p.FirstName,
                p.DOB,
                p.MRN))
            .ToListAsync();

        var hasMore = rows.Count > MaxSearchResults;
        return Ok(new PatientSearchResponse(rows.Take(MaxSearchResults).ToList(), hasMore));
    }


    [HttpPost]
    public async Task<IActionResult> AddPatient([FromBody] Patient patient)
    {
        NormalizeMrnAndGroup(patient);
        patient.UpdateCalculatedFields();

        if (patient.MRN != null)
        {
            var mrn = patient.MRN;
            var group = patient.Group;
            bool duplicate = await _context.Patients
                .AnyAsync(p => p.MRN == mrn && (p.Group ?? string.Empty) == group);
            if (duplicate)
                return Conflict("A patient with the same MRN already exists in this group.");
        }

        _context.Patients.Add(patient);

        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateException ex) when (IsMrnGroupUniqueViolation(ex))
        {
            return Conflict("A patient with the same MRN already exists in this group.");
        }

        return CreatedAtAction(nameof(GetPatient), new { id = patient.PatientID }, patient);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdatePatient(int id, [FromBody] Patient patient)
    {

        if (id != patient.PatientID)
            return BadRequest("PatientID mismatch");

        var existing = await _context.Patients.FindAsync(id);
        if (existing == null) return NotFound();

        if (patient.Version != default && patient.Version != existing.Version)
            return PatientChangedConflict();

        NormalizeMrnAndGroup(patient);

        if (patient.MRN != null)
        {
            var mrn = patient.MRN;
            var group = patient.Group;
            bool duplicate = await _context.Patients
                .AnyAsync(p => p.PatientID != id && p.MRN == mrn && (p.Group ?? string.Empty) == group);
            if (duplicate)
                return Conflict("Another patient in the same group has the same MRN.");
        }

        existing.FirstName = patient.FirstName;
        existing.LastName = patient.LastName;
        existing.DOB = patient.DOB;
        existing.MRN = patient.MRN;
        existing.Group = patient.Group;
        existing.Insurance = patient.Insurance;
        existing.PCP = patient.PCP;
        existing.Clinic = patient.Clinic;

        existing.UpdateCalculatedFields();

        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateConcurrencyException)
        {
            return PatientChangedConflict();
        }
        catch (DbUpdateException ex) when (IsMrnGroupUniqueViolation(ex))
        {
            return Conflict("Another patient in the same group has the same MRN.");
        }

        return NoContent();
    }

    /// <summary>
    /// Code in the 409 body that tells a stale-copy conflict apart from the
    /// duplicate-MRN conflict, which shares the status code.
    /// </summary>
    public const string PatientChangedCode = "patient_changed";

    public record ConflictResponse(string Code, string Message);

    private ConflictObjectResult PatientChangedConflict() =>
        Conflict(new ConflictResponse(
            PatientChangedCode,
            "This patient was changed by someone else after you opened it."));

    /// <summary>
    /// The (MRN, Group) unique index only exempts NULL MRNs, so a blank MRN must
    /// be stored as NULL or the second MRN-less patient in a group would collide
    /// with the first. Trimming keeps the stored values identical to the ones
    /// the duplicate check compares.
    /// </summary>
    private static void NormalizeMrnAndGroup(Patient patient)
    {
        patient.MRN = string.IsNullOrWhiteSpace(patient.MRN) ? null : patient.MRN.Trim();
        patient.Group = (patient.Group ?? string.Empty).Trim();
    }

    private static bool IsMrnGroupUniqueViolation(DbUpdateException ex)
    {
        return ex.InnerException is SqlException sqlEx
            && (sqlEx.Number == 2601 || sqlEx.Number == 2627);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeletePatient(int id)
    {
        var patient = await _context.Patients.FindAsync(id);
        if (patient == null) return NotFound();

        _context.Patients.Remove(patient);
        await _context.SaveChangesAsync();

        return NoContent();
    }


}
