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
        SELECT setval(pg_get_serial_sequence('"ServiceCategories"', 'Id'),
            GREATEST((SELECT COALESCE(MAX("Id"), 1) FROM "ServiceCategories"), 1), true);

        INSERT INTO "ServiceCategories" ("Name", "Icon", "CreatedAt")
        SELECT v."Name", v."Icon", NOW()
        FROM (VALUES
            ('PG & Co-living Help', 'home'),
            ('Food & Tiffin Services', 'pot'),
            ('Cabs & Vehicle Rentals', 'car')
        ) AS v("Name", "Icon")
        WHERE NOT EXISTS (
            SELECT 1 FROM "ServiceCategories" c WHERE LOWER(c."Name") = LOWER(v."Name")
        );

        SELECT setval(pg_get_serial_sequence('"ServiceItems"', 'Id'),
            GREATEST((SELECT COALESCE(MAX("Id"), 1) FROM "ServiceItems"), 1), true);

        INSERT INTO "ServiceItems" ("Name", "CategoryId", "CreatedAt")
        SELECT v."ItemName", c."Id", NOW()
        FROM (VALUES
            ('PG & Co-living Help', 'PG and hostel search assistance'),
            ('PG & Co-living Help', 'Co-living accommodation search'),
            ('PG & Co-living Help', 'Roommate and flatmate search'),
            ('PG & Co-living Help', 'Move-in assistance for PG tenants'),
            ('Food & Tiffin Services', 'Daily tiffin subscription'),
            ('Food & Tiffin Services', 'Weekly and monthly meal plans'),
            ('Food & Tiffin Services', 'Home-style meal delivery'),
            ('Food & Tiffin Services', 'Office lunch subscription'),
            ('Food & Tiffin Services', 'Home cook arrangement'),
            ('Cabs & Vehicle Rentals', 'Local cab booking assistance'),
            ('Cabs & Vehicle Rentals', 'Airport pickup and drop'),
            ('Cabs & Vehicle Rentals', 'Outstation cab booking'),
            ('Cabs & Vehicle Rentals', 'Self-drive car rental assistance'),
            ('Cabs & Vehicle Rentals', 'Bike and scooter rental assistance')
        ) AS v("CategoryName", "ItemName")
        INNER JOIN "ServiceCategories" c ON c."Name" = v."CategoryName"
        WHERE NOT EXISTS (
            SELECT 1 FROM "ServiceItems" i
            WHERE i."CategoryId" = c."Id" AND LOWER(i."Name") = LOWER(v."ItemName")
        );
        """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
        DELETE FROM "ServiceItems" i
        USING "ServiceCategories" c
        WHERE i."CategoryId" = c."Id"
          AND c."Name" IN ('PG & Co-living Help', 'Food & Tiffin Services', 'Cabs & Vehicle Rentals');
        DELETE FROM "ServiceCategories"
        WHERE "Name" IN ('PG & Co-living Help', 'Food & Tiffin Services', 'Cabs & Vehicle Rentals');
        """);
    }
}
