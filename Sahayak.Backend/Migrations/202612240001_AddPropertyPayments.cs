using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Sahayak.Backend.Migrations
{
    [DbContext(typeof(Sahayak.Backend.Data.SahayakContext))]
    [Migration("202612240001_AddPropertyPayments")]
    public partial class AddPropertyPayments : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "PropertyPayments",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false).Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    PropertyListingId = table.Column<int>(type: "integer", nullable: false),
                    PropertyVisitId = table.Column<int>(type: "integer", nullable: true),
                    CustomerFirebaseUid = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    CustomerName = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    Phone = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Purpose = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Amount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    UpiTransactionReference = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    PaymentScreenshotUrl = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false),
                    Status = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    AdminNote = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    ReviewedByFirebaseUid = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PropertyPayments", x => x.Id);
                    table.ForeignKey("FK_PropertyPayments_PropertyListings_PropertyListingId", x => x.PropertyListingId, "PropertyListings", "Id", onDelete: ReferentialAction.Cascade);
                    table.ForeignKey("FK_PropertyPayments_PropertyVisits_PropertyVisitId", x => x.PropertyVisitId, "PropertyVisits", "Id", onDelete: ReferentialAction.Cascade);
                });
            migrationBuilder.CreateIndex(name: "IX_PropertyPayments_PropertyListingId_CustomerFirebaseUid_Purpose_Status", table: "PropertyPayments", columns: new[] { "PropertyListingId", "CustomerFirebaseUid", "Purpose", "Status" });
            migrationBuilder.CreateIndex(name: "IX_PropertyPayments_PropertyVisitId", table: "PropertyPayments", column: "PropertyVisitId");
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(name: "PropertyPayments");
        }
    }
}