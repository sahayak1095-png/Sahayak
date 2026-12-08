using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Sahayak.Backend.Data;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261209090000_AddMarketplaceNotifications")]
public partial class AddMarketplaceNotifications : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "MarketplaceNotifications",
            columns: table => new
            {
                Id = table.Column<long>(type: "bigint", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                RecipientFirebaseUid = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                Title = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                Message = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                Type = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                RelatedEntityType = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true),
                RelatedEntityId = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                IsRead = table.Column<bool>(type: "boolean", nullable: false),
                CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                ReadAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
            },
            constraints: table => table.PrimaryKey("PK_MarketplaceNotifications", x => x.Id));

        migrationBuilder.CreateIndex(
            name: "IX_MarketplaceNotifications_RecipientFirebaseUid_CreatedAt",
            table: "MarketplaceNotifications",
            columns: new[] { "RecipientFirebaseUid", "CreatedAt" });
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(name: "MarketplaceNotifications");
    }
}