using arcane_synergy_app_backend.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;

namespace arcane_synergy_app_backend.Tests;

/// <summary>
/// The in-memory provider ignores indexes, so these check the model itself:
/// what the next migration would create, and what it must not drop.
/// </summary>
public class AdmissionIndexTests
{
    // The design-time model is the one migrations are generated from; the
    // runtime model drops details such as an index's included columns.
    private static IEntityType AdmissionEntity()
    {
        using var context = TestDb.CreateContext();
        return context.GetService<IDesignTimeModel>().Model.FindEntityType(typeof(Admission))!;
    }

    private static IIndex? FindIndex(IEntityType entity, params string[] columns) =>
        entity.GetIndexes().FirstOrDefault(i =>
            i.Name == null && i.Properties.Select(p => p.Name).SequenceEqual(columns));

    [Fact]
    public void KeepsThePlainForeignKeyIndexOnPatientId()
    {
        var index = FindIndex(AdmissionEntity(), nameof(Admission.PatientID));

        Assert.NotNull(index);
        Assert.Null(index!.GetFilter());
    }

    [Fact]
    public void HasAFilteredCoveringIndexForThePendingPatientsCount()
    {
        var index = AdmissionEntity().GetIndexes()
            .Single(i => i.Name == "IX_Admissions_PendingPatients");

        Assert.Equal(new[] { nameof(Admission.PatientID) }, index.Properties.Select(p => p.Name));
        Assert.Equal("[FinalDischargeDate] IS NOT NULL AND [DateSeen] IS NULL", index.GetFilter());
        Assert.Equal(
            new[] { nameof(Admission.AdmissionDate), nameof(Admission.Type) },
            index.GetIncludeProperties());
    }

    [Fact]
    public void IndexesStatusWithAdmissionDateForTheFilteredList()
    {
        Assert.NotNull(FindIndex(
            AdmissionEntity(), nameof(Admission.Status), nameof(Admission.AdmissionDate)));
    }

    [Fact]
    public void BoundsStatusSoItCanBeIndexed_AndEveryStatusFits()
    {
        var maxLength = AdmissionEntity().FindProperty(nameof(Admission.Status))!.GetMaxLength();

        Assert.Equal(20, maxLength);
        Assert.All(
            new[] { Admission.StatusCurrent, Admission.StatusPending, Admission.StatusCompleted },
            status => Assert.True(status.Length <= maxLength));
    }
}
