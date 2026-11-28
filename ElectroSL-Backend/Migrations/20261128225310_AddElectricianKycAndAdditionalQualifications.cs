using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ElectroSL_Backend.Migrations
{
    /// <inheritdoc />
    public partial class AddElectricianKycAndAdditionalQualifications : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(
                "ALTER TABLE `ElectricianProfiles` ADD COLUMN IF NOT EXISTS `AdditionalQualificationUrlsJson` longtext CHARACTER SET utf8mb4 NULL;");

            migrationBuilder.Sql(
                "ALTER TABLE `ElectricianProfiles` ADD COLUMN IF NOT EXISTS `NicNumber` varchar(12) CHARACTER SET utf8mb4 NOT NULL DEFAULT '';");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(
                "ALTER TABLE `ElectricianProfiles` DROP COLUMN IF EXISTS `AdditionalQualificationUrlsJson`;");

            migrationBuilder.Sql(
                "ALTER TABLE `ElectricianProfiles` DROP COLUMN IF EXISTS `NicNumber`;");
        }
    }
}