using arcane_synergy_app_backend.Services;

namespace arcane_synergy_app_backend.Tests;

public class PagingTests
{
    [Theory]
    [InlineData(1, 25, 1, 25, 0)]
    [InlineData(3, 25, 3, 25, 50)]
    [InlineData(0, 25, 1, 25, 0)]        // page below 1 becomes 1
    [InlineData(-5, 25, 1, 25, 0)]
    [InlineData(2, 0, 2, 1, 1)]          // page size below 1 becomes 1
    [InlineData(2, 5000, 2, 100, 100)]   // page size above the max becomes the max
    public void Normalize_ClampsPageAndPageSize(int page, int pageSize, int expectedPage, int expectedSize, int expectedSkip)
    {
        Assert.Equal(new PageRequest(expectedPage, expectedSize, expectedSkip), Paging.Normalize(page, pageSize));
    }

    [Fact]
    public void Normalize_UsesTheGivenMaxPageSize()
    {
        Assert.Equal(200, Paging.Normalize(1, 5000, maxPageSize: 200)!.Value.PageSize);
    }

    [Fact]
    public void Normalize_AcceptsTheLastPageWhoseOffsetFitsInAnInt()
    {
        Assert.Equal(int.MaxValue - 1, Paging.Normalize(int.MaxValue, 1)!.Value.Skip);
        Assert.Equal(2_147_483_600, Paging.Normalize(21_474_837, 100)!.Value.Skip);
    }

    [Theory]
    [InlineData(int.MaxValue, 2)]
    [InlineData(int.MaxValue, 100)]
    [InlineData(21_474_838, 100)]        // first page whose offset passes int.MaxValue
    public void Normalize_ReturnsNullWhenTheOffsetOverflowsAnInt(int page, int pageSize)
    {
        Assert.Null(Paging.Normalize(page, pageSize));
    }
}
