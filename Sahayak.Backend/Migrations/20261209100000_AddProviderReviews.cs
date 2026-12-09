using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;
using Sahayak.Backend.Data;

#nullable disable

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261209100000_AddProviderReviews")]
public partial class AddProviderReviews : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "ProviderReviews",
            columns: table => new
            {
                Id = table.Column<long>(type: "bigint", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                ServiceRequestId = table.Column<int>(type: "integer", nullable: false),
                ProviderFirebaseUid = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                CustomerFirebaseUid = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                Rating = table.Column<int>(type: "integer", nullable: false),
                Comment = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false),
                CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_ProviderReviews", x => x.Id);
                table.ForeignKey("FK_ProviderReviews_ServiceRequests_ServiceRequestId", x => x.ServiceRequestId,
                    "ServiceRequests", "Id", onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(name: "IX_ProviderReviews_ServiceRequestId", table: "ProviderReviews", column: "ServiceRequestId", unique: true);
        migrationBuilder.CreateIndex(name: "IX_ProviderReviews_ProviderFirebaseUid_CreatedAt", table: "ProviderReviews", columns: new[] { "ProviderFirebaseUid", "CreatedAt" });
    }

    protected override void Down(MigrationBuilder migrationBuilder) => migrationBuilder.DropTable(name: "ProviderReviews");
}