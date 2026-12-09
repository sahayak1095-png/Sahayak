using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;
using Sahayak.Backend.Data;

#nullable disable

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261209120000_AddServicePaymentTracking")]
public partial class AddServicePaymentTracking : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "ServicePayments",
            columns: table => new
            {
                Id = table.Column<long>(type: "bigint", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                ServiceRequestId = table.Column<int>(type: "integer", nullable: false),
                Status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                Amount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                Method = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                TransactionReference = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                AdminNote = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                UpdatedByFirebaseUid = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_ServicePayments", x => x.Id);
                table.ForeignKey("FK_ServicePayments_ServiceRequests_ServiceRequestId", x => x.ServiceRequestId,
                    "ServiceRequests", "Id", onDelete: ReferentialAction.Cascade);
            });
        migrationBuilder.CreateIndex(name: "IX_ServicePayments_ServiceRequestId", table: "ServicePayments", column: "ServiceRequestId", unique: true);
        migrationBuilder.CreateIndex(name: "IX_ServicePayments_Status_UpdatedAt", table: "ServicePayments", columns: new[] { "Status", "UpdatedAt" });
    }

    protected override void Down(MigrationBuilder migrationBuilder) => migrationBuilder.DropTable(name: "ServicePayments");
}