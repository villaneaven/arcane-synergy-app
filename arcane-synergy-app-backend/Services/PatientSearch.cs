using arcane_synergy_app_backend.Models;

namespace arcane_synergy_app_backend.Services;

/// <summary>
/// How a typed search finds patients, shared by the patient picker and the
/// admissions list. Every word in the query must match the start of the
/// patient's first name, last name (or a later word in it, e.g. "Cruz" in
/// "De La Cruz"), or MRN. So "Ada", "Lovelace", "Ada Lovelace" and
/// "Lovelace, A" all find the same patient, and each extra word narrows the
/// results.
/// </summary>
public static class PatientSearch
{
    public const int MaxTerms = 5;

    private static readonly char[] Separators = [' ', ','];

    /// <summary>The query's words, at most <see cref="MaxTerms"/>; empty when there is nothing to search for.</summary>
    public static IReadOnlyList<string> SplitTerms(string? query) =>
        (query ?? "")
            .Split(Separators, StringSplitOptions.RemoveEmptyEntries)
            .Take(MaxTerms)
            .ToList();

    /// <summary>The patients every term matches.</summary>
    public static IQueryable<Patient> Matching(IQueryable<Patient> patients, IReadOnlyList<string> terms)
    {
        foreach (var term in terms)
        {
            patients = patients.Where(p =>
                p.FirstName.StartsWith(term) ||
                p.LastName.StartsWith(term) ||
                p.LastName.Contains(" " + term) ||
                p.LastName.Contains("-" + term) ||
                (p.MRN != null && p.MRN.StartsWith(term)));
        }

        return patients;
    }
}
