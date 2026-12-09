using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261209223000_AddLandBuyerRequirements")]
public partial class AddLandBuyerRequirements : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "LandBuyerRequirements",
            columns: table => new
            {
                Id = table.Column<int>(type: "integer", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", Npgsql.EntityFrameworkCore.PostgreSQL.Metadata.NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                ReferenceId = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                Name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                Phone = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                WhatsApp = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                PreferredLocation = table.Column<string>(type: "character varying(180)", maxLength: 180, nullable: false),
                LandType = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                LandArea = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                LandAreaUnit = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                Budget = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                Purpose = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                Notes = table.Column<string>(type: "character varying(1500)", maxLength: 1500, nullable: false),
                Status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table => table.PrimaryKey("PK_LandBuyerRequirements", x => x.Id));
        migrationBuilder.CreateIndex(name: "IX_LandBuyerRequirements_ReferenceId", table: "LandBuyerRequirements", column: "ReferenceId", unique: true);
        migrationBuilder.CreateIndex(name: "IX_LandBuyerRequirements_Status_CreatedAt", table: "LandBuyerRequirements", columns: new[] { "Status", "CreatedAt" });
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(name: "LandBuyerRequirements");
    }
}
