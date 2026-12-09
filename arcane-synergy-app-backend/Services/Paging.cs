namespace arcane_synergy_app_backend.Services;

/// <summary>
/// The page a list endpoint should return, after clamping the requested page
/// and page size to a safe range.
/// </summary>
public readonly record struct PageRequest(int Page, int PageSize, int Skip);

/// <summary>
/// Shared paging rules for the list endpoints, so they all clamp the same way
/// and turn an out-of-range page into a 400 instead of an overflowed offset.
/// </summary>
public static class Paging
{
    public const int DefaultMaxPageSize = 100;
    public const string PageTooLargeMessage = "Requested page is too large.";

    /// <summary>
    /// Clamps page to at least 1 and pageSize to 1..maxPageSize. Returns null
    /// when the resulting offset doesn't fit in an int, which EF's Skip needs.
    /// </summary>
    public static PageRequest? Normalize(int page, int pageSize, int maxPageSize = DefaultMaxPageSize)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, maxPageSize);

        var skip = ((long)page - 1) * pageSize;
        if (skip > int.MaxValue) return null;

        return new PageRequest(page, pageSize, (int)skip);
    }
}
