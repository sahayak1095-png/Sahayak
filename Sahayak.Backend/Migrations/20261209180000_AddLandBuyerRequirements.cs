using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

#nullable disable

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261209180000_AddLandBuyerRequirements")]
public partial class AddLandBuyerRequirements : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "LandBuyerRequirements",
            columns: table => new
            {
                Id = table.Column<int>(type: "integer", nullable: false).Annotation("Npgsql:ValueGenerationStrategy", Npgsql.EntityFrameworkCore.PostgreSQL.Metadata.NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                Name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                Phone = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                PropertyType = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                PreferredLocation = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                Budget = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                PropertySize = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                Purpose = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                AdditionalRequirements = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                Status = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table => table.PrimaryKey("PK_LandBuyerRequirements", x => x.Id));
        migrationBuilder.CreateIndex(name: "IX_LandBuyerRequirements_Status_CreatedAt", table: "LandBuyerRequirements", columns: new[] { "Status", "CreatedAt" });
    }

    protected override void Down(MigrationBuilder migrationBuilder) => migrationBuilder.DropTable(name: "LandBuyerRequirements");
}