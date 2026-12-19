using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261219180000_AddResortBookingsAndPaymentSettings")]
public partial class AddResortBookingsAndPaymentSettings : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<decimal>(name: "AdvancePercentage", table: "ResortListings", type: "numeric(5,2)", precision: 5, scale: 2, nullable: false, defaultValue: 0m);
        migrationBuilder.CreateTable(
            name: "ResortPaymentSettings",
            columns: table => new
            {
                Id = table.Column<int>(type: "integer", nullable: false),
                PayeeName = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                UpiId = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                QrImageUrl = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false),
                UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table => table.PrimaryKey("PK_ResortPaymentSettings", x => x.Id));
        migrationBuilder.CreateTable(
            name: "ResortBookings",
            columns: table => new
            {
                Id = table.Column<int>(type: "integer", nullable: false).Annotation("Npgsql:ValueGenerationStrategy", Npgsql.EntityFrameworkCore.PostgreSQL.Metadata.NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                ReferenceId = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                FirebaseUid = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                ResortListingId = table.Column<int>(type: "integer", nullable: false),
                AccommodationUnitId = table.Column<int>(type: "integer", nullable: false),
                ResortName = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                UnitName = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                CustomerName = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                Phone = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                CheckIn = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                CheckOut = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                Nights = table.Column<int>(type: "integer", nullable: false),
                Quantity = table.Column<int>(type: "integer", nullable: false),
                Adults = table.Column<int>(type: "integer", nullable: false),
                Children = table.Column<int>(type: "integer", nullable: false),
                UnitPricePerNight = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                TotalAmount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                AdvancePercentageSnapshot = table.Column<decimal>(type: "numeric(5,2)", precision: 5, scale: 2, nullable: false),
                AdvanceAmount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                BalanceAmount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                UpiTransactionReference = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                PaymentScreenshotUrl = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                BookingStatus = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                PaymentStatus = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                AdminNote = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table => table.PrimaryKey("PK_ResortBookings", x => x.Id));
        migrationBuilder.CreateIndex(name: "IX_ResortBookings_ReferenceId", table: "ResortBookings", column: "ReferenceId", unique: true);
        migrationBuilder.CreateIndex(name: "IX_ResortBookings_FirebaseUid_CreatedAt", table: "ResortBookings", columns: new[] { "FirebaseUid", "CreatedAt" });
        migrationBuilder.CreateIndex(name: "IX_ResortBookings_AccommodationUnitId_CheckIn_CheckOut", table: "ResortBookings", columns: new[] { "AccommodationUnitId", "CheckIn", "CheckOut" });
    }
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable("ResortBookings");
        migrationBuilder.DropTable("ResortPaymentSettings");
        migrationBuilder.DropColumn("AdvancePercentage", "ResortListings");
    }
}
