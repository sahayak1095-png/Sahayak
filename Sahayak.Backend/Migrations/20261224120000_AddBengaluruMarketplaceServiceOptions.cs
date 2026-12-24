using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

#nullable disable
namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261224120000_AddBengaluruMarketplaceServiceOptions")]
public partial class AddBengaluruMarketplaceServiceOptions : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
        INSERT INTO "ServiceCategories" ("Id", "Name", "Icon", "CreatedAt") VALUES
        (21, 'PG & Co-living Help', 'home', NOW()),
        (22, 'Food & Tiffin Services', 'pot', NOW()),
        (23, 'Cabs & Vehicle Rentals', 'car', NOW())
        ON CONFLICT ("Id") DO NOTHING;

        INSERT INTO "ServiceItems" ("Id", "Name", "CategoryId", "CreatedAt") VALUES
        (284, 'PG and hostel search assistance', 21, NOW()),
        (285, 'Co-living accommodation search', 21, NOW()),
        (286, 'Roommate and flatmate search', 21, NOW()),
        (287, 'Move-in assistance for PG tenants', 21, NOW()),
        (288, 'Daily tiffin subscription', 22, NOW()),
        (289, 'Weekly and monthly meal plans', 22, NOW()),
        (290, 'Home-style meal delivery', 22, NOW()),
        (291, 'Office lunch subscription', 22, NOW()),
        (292, 'Home cook arrangement', 22, NOW()),
        (293, 'Local cab booking assistance', 23, NOW()),
        (294, 'Airport pickup and drop', 23, NOW()),
        (295, 'Outstation cab booking', 23, NOW()),
        (296, 'Self-drive car rental assistance', 23, NOW()),
        (297, 'Bike and scooter rental assistance', 23, NOW())
        ON CONFLICT ("Id") DO NOTHING;

        SELECT setval(pg_get_serial_sequence('"ServiceCategories"', 'Id'),
            GREATEST((SELECT COALESCE(MAX("Id"), 1) FROM "ServiceCategories"), 1), true);
        SELECT setval(pg_get_serial_sequence('"ServiceItems"', 'Id'),
            GREATEST((SELECT COALESCE(MAX("Id"), 1) FROM "ServiceItems"), 1), true);
        """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
        DELETE FROM "ServiceItems" WHERE "Id" BETWEEN 284 AND 297;
        DELETE FROM "ServiceCategories" WHERE "Id" IN (21, 22, 23)
            AND "Name" IN ('PG & Co-living Help', 'Food & Tiffin Services', 'Cabs & Vehicle Rentals');
        """);
    }
}
