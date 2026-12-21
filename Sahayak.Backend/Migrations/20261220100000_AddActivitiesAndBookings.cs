using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

#nullable disable

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261220100000_AddActivitiesAndBookings")]
public partial class AddActivitiesAndBookings : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(name: "ActivityListings", columns: table => new
        {
            Id = table.Column<int>(type: "integer", nullable: false).Annotation("Npgsql:ValueGenerationStrategy", Npgsql.EntityFrameworkCore.PostgreSQL.Metadata.NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
            ReferenceId = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
            HostName = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
            Name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
            Category = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
            Description = table.Column<string>(type: "character varying(2500)", maxLength: 2500, nullable: false),
            PickupLocation = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
            TimingsJson = table.Column<string>(type: "text", nullable: false),
            SlotsJson = table.Column<string>(type: "text", nullable: false),
            ImagesJson = table.Column<string>(type: "text", nullable: false),
            VideoUrl = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false),
            PricePerPerson = table.Column<decimal>(type: "numeric", nullable: false),
            Rating = table.Column<decimal>(type: "numeric", nullable: false),
            ReviewCount = table.Column<int>(type: "integer", nullable: false),
            IsPublished = table.Column<bool>(type: "boolean", nullable: false),
            CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
            UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
        }, constraints: table => table.PrimaryKey("PK_ActivityListings", x => x.Id));
        migrationBuilder.CreateTable(name: "ActivityBookings", columns: table => new
        {
            Id = table.Column<int>(type: "integer", nullable: false).Annotation("Npgsql:ValueGenerationStrategy", Npgsql.EntityFrameworkCore.PostgreSQL.Metadata.NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
            ReferenceId = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
            ActivityListingId = table.Column<int>(type: "integer", nullable: false),
            FirebaseUid = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
            CustomerName = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
            Phone = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
            ActivityDate = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
            Slot = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
            Participants = table.Column<int>(type: "integer", nullable: false),
            TotalAmount = table.Column<decimal>(type: "numeric", nullable: false),
            Status = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
            AdminNote = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false),
            CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
            UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
        }, constraints: table => { table.PrimaryKey("PK_ActivityBookings", x => x.Id); table.ForeignKey("FK_ActivityBookings_ActivityListings_ActivityListingId", x => x.ActivityListingId, "ActivityListings", "Id", onDelete: ReferentialAction.Cascade); });
        migrationBuilder.CreateIndex(name: "IX_ActivityListings_ReferenceId", table: "ActivityListings", column: "ReferenceId", unique: true);
        migrationBuilder.CreateIndex(name: "IX_ActivityBookings_ReferenceId", table: "ActivityBookings", column: "ReferenceId", unique: true);
        migrationBuilder.CreateIndex(name: "IX_ActivityBookings_ActivityListingId_ActivityDate_Slot", table: "ActivityBookings", columns: new[] { "ActivityListingId", "ActivityDate", "Slot" });
        migrationBuilder.CreateIndex(name: "IX_ActivityBookings_FirebaseUid_CreatedAt", table: "ActivityBookings", columns: new[] { "FirebaseUid", "CreatedAt" });
    }
    protected override void Down(MigrationBuilder migrationBuilder) { migrationBuilder.DropTable("ActivityBookings"); migrationBuilder.DropTable("ActivityListings"); }
}