using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;
using Sahayak.Backend.Data;

#nullable disable

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261209110000_AddSavedMarketplaceFavorites")]
public partial class AddSavedMarketplaceFavorites : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "SavedMarketplaceFavorites",
            columns: table => new
            {
                Id = table.Column<long>(type: "bigint", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                FirebaseUid = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                ItemType = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                ItemId = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table => table.PrimaryKey("PK_SavedMarketplaceFavorites", x => x.Id));

        migrationBuilder.CreateIndex(name: "IX_SavedMarketplaceFavorites_FirebaseUid_ItemType_ItemId",
            table: "SavedMarketplaceFavorites", columns: new[] { "FirebaseUid", "ItemType", "ItemId" }, unique: true);
    }

    protected override void Down(MigrationBuilder migrationBuilder) => migrationBuilder.DropTable(name: "SavedMarketplaceFavorites");
}