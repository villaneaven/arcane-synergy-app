using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace arcane_synergy_app_backend.Migrations
{
    /// <inheritdoc />
    public partial class IndexAdmissionStatusAndPendingPatients : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "Status",
                table: "Admissions",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(max)",
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Admissions_PendingPatients",
                table: "Admissions",
                column: "PatientID",
                filter: "[FinalDischargeDate] IS NOT NULL AND [DateSeen] IS NULL")
                .Annotation("SqlServer:Include", new[] { "AdmissionDate", "Type" });

            migrationBuilder.CreateIndex(
                name: "IX_Admissions_Status_AdmissionDate",
                table: "Admissions",
                columns: new[] { "Status", "AdmissionDate" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Admissions_PendingPatients",
                table: "Admissions");

            migrationBuilder.DropIndex(
                name: "IX_Admissions_Status_AdmissionDate",
                table: "Admissions");

            migrationBuilder.AlterColumn<string>(
                name: "Status",
                table: "Admissions",
                type: "nvarchar(max)",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(20)",
                oldMaxLength: 20,
                oldNullable: true);
        }
    }
}
