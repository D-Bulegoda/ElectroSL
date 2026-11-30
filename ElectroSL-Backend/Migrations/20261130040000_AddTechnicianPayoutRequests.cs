using System;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ElectroSL_Backend.Migrations
{
    /// <inheritdoc />
    public partial class AddTechnicianPayoutRequests : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "TechnicianPayoutRequests",
                columns: table => new
                {
                    PayoutRequestId = table.Column<int>(type: "int", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    ElectricianProfileId = table.Column<int>(type: "int", nullable: false),
                    Amount = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: false),
                    BankName = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    AccountNumberMasked = table.Column<string>(type: "varchar(30)", maxLength: 30, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Notes = table.Column<string>(type: "varchar(500)", maxLength: 500, nullable: false)
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Status = table.Column<string>(type: "varchar(30)", maxLength: 30, nullable: false, defaultValue: "Pending")
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    SettledPayoutRecordId = table.Column<int>(type: "int", nullable: true),
                    RequestedAtUtc = table.Column<DateTime>(type: "datetime(6)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TechnicianPayoutRequests", x => x.PayoutRequestId);
                    table.ForeignKey(
                        name: "FK_TechnicianPayoutRequests_ElectricianProfiles_ElectricianProfileId",
                        column: x => x.ElectricianProfileId,
                        principalTable: "ElectricianProfiles",
                        principalColumn: "ProfileId",
                        onDelete: ReferentialAction.Restrict);
                })
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_TechnicianPayoutRequests_ElectricianProfileId",
                table: "TechnicianPayoutRequests",
                column: "ElectricianProfileId");

            migrationBuilder.CreateIndex(
                name: "IX_TechnicianPayoutRequests_RequestedAtUtc",
                table: "TechnicianPayoutRequests",
                column: "RequestedAtUtc");

            migrationBuilder.CreateIndex(
                name: "IX_TechnicianPayoutRequests_Status",
                table: "TechnicianPayoutRequests",
                column: "Status");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "TechnicianPayoutRequests");
        }
    }
}
