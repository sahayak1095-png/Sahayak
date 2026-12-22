using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

#nullable disable

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261222153000_AddFamousPlaces")]
public partial class AddFamousPlaces : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "FamousPlaces",
            columns: table => new
            {
                Id = table.Column<int>(type: "integer", nullable: false).Annotation("Npgsql:ValueGenerationStrategy", Npgsql.EntityFrameworkCore.PostgreSQL.Metadata.NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                Name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                Area = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                Category = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                Description = table.Column<string>(type: "character varying(1200)", maxLength: 1200, nullable: false),
                FamousFor = table.Column<string>(type: "character varying(3000)", maxLength: 3000, nullable: false),
                KannadaDescription = table.Column<string>(type: "character varying(1200)", maxLength: 1200, nullable: false),
                KannadaFamousFor = table.Column<string>(type: "character varying(3000)", maxLength: 3000, nullable: false),
                ImagesJson = table.Column<string>(type: "text", nullable: false),
                CoverImageUrl = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false),
                GoogleMapsUrl = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false),
                Status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                SortOrder = table.Column<int>(type: "integer", nullable: false),
                CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table => table.PrimaryKey("PK_FamousPlaces", x => x.Id));
        migrationBuilder.CreateIndex(name: "IX_FamousPlaces_Status_SortOrder", table: "FamousPlaces", columns: new[] { "Status", "SortOrder" });
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(name: "FamousPlaces");
    }
}
