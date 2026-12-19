using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261219090000_AddResortListings")]
public partial class AddResortListings : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "ResortListings",
            columns: table => new
            {
                Id = table.Column<int>(type: "integer", nullable: false).Annotation("Npgsql:ValueGenerationStrategy", Npgsql.EntityFrameworkCore.PostgreSQL.Metadata.NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                ReferenceId = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                OwnerFirebaseUid = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                Name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                AccommodationType = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                Description = table.Column<string>(type: "character varying(3000)", maxLength: 3000, nullable: false),
                City = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                Locality = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                Address = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                Latitude = table.Column<double>(type: "double precision", nullable: true),
                Longitude = table.Column<double>(type: "double precision", nullable: true),
                ImagesJson = table.Column<string>(type: "text", nullable: false),
                AmenitiesJson = table.Column<string>(type: "text", nullable: false),
                Status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table => table.PrimaryKey("PK_ResortListings", x => x.Id));

        migrationBuilder.CreateTable(
            name: "ResortAccommodationUnits",
            columns: table => new
            {
                Id = table.Column<int>(type: "integer", nullable: false).Annotation("Npgsql:ValueGenerationStrategy", Npgsql.EntityFrameworkCore.PostgreSQL.Metadata.NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                ResortListingId = table.Column<int>(type: "integer", nullable: false),
                Name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                UnitType = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                Description = table.Column<string>(type: "character varying(1200)", maxLength: 1200, nullable: false),
                MaxGuests = table.Column<int>(type: "integer", nullable: false),
                TotalUnits = table.Column<int>(type: "integer", nullable: false),
                BasePricePerNight = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                ImagesJson = table.Column<string>(type: "text", nullable: false),
                Status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_ResortAccommodationUnits", x => x.Id);
                table.ForeignKey("FK_ResortAccommodationUnits_ResortListings_ResortListingId", x => x.ResortListingId, "ResortListings", "Id", onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex("IX_ResortListings_ReferenceId", "ResortListings", "ReferenceId", unique: true);
        migrationBuilder.CreateIndex("IX_ResortListings_Status_City_AccommodationType", "ResortListings", new[] { "Status", "City", "AccommodationType" });
        migrationBuilder.CreateIndex("IX_ResortAccommodationUnits_ResortListingId", "ResortAccommodationUnits", "ResortListingId");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable("ResortAccommodationUnits");
        migrationBuilder.DropTable("ResortListings");
    }
}
