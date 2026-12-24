using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

#nullable disable

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261224190000_UnifySellerRoleAndAddPropertyListedByType")]
public partial class UnifySellerRoleAndAddPropertyListedByType : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            ALTER TABLE "PropertyListings"
            ADD COLUMN IF NOT EXISTS "ListedByType" character varying(20) NOT NULL DEFAULT 'Owner';

            UPDATE "PropertyListings" p
            SET "ListedByType" = 'Agent'
            WHERE EXISTS (
                SELECT 1
                FROM "MarketplaceUserRoles" r
                JOIN "MarketplaceUsers" u ON u."Id" = r."UserId"
                WHERE u."FirebaseUid" = p."OwnerFirebaseUid"
                  AND r."Role" = 'Agent'
            );

            UPDATE "PropertyListings" p
            SET "ListedByType" = 'Admin'
            WHERE NOT EXISTS (
                SELECT 1 FROM "MarketplaceUsers" u
                WHERE u."FirebaseUid" = p."OwnerFirebaseUid"
            );

            DELETE FROM "MarketplaceUserRoles" AS legacy
            USING "MarketplaceUserRoles" AS seller
            WHERE legacy."Role" = 'Agent'
              AND seller."Role" = 'Seller'
              AND legacy."UserId" = seller."UserId";

            UPDATE "MarketplaceUserRoles"
            SET "Role" = 'Seller'
            WHERE "Role" = 'Agent';
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            ALTER TABLE "PropertyListings"
            DROP COLUMN IF EXISTS "ListedByType";
            """);
    }
}
