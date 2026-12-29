using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

#nullable disable

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261229170000_AddPropertyIdempotencyKeys")]
public partial class AddPropertyIdempotencyKeys : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            ALTER TABLE "PropertyListings"
            ADD COLUMN IF NOT EXISTS "IdempotencyKey" character varying(64);
            ALTER TABLE "PropertyListings"
            ADD COLUMN IF NOT EXISTS "RentPeriod" character varying(20);
            ALTER TABLE "PropertyPayments"
            ADD COLUMN IF NOT EXISTS "IdempotencyKey" character varying(64);
            ALTER TABLE "LandBuyerRequirements"
            ADD COLUMN IF NOT EXISTS "IdempotencyKey" character varying(64);
            CREATE UNIQUE INDEX IF NOT EXISTS "IX_LandBuyerRequirements_IdempotencyKey"
            ON "LandBuyerRequirements" ("IdempotencyKey")
            WHERE "IdempotencyKey" IS NOT NULL;
            CREATE UNIQUE INDEX IF NOT EXISTS "IX_PropertyListings_IdempotencyKey"
            ON "PropertyListings" ("IdempotencyKey")
            WHERE "IdempotencyKey" IS NOT NULL;
            CREATE UNIQUE INDEX IF NOT EXISTS "IX_PropertyPayments_IdempotencyKey"
            ON "PropertyPayments" ("IdempotencyKey")
            WHERE "IdempotencyKey" IS NOT NULL;
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            DROP INDEX IF EXISTS "IX_PropertyPayments_IdempotencyKey";
            DROP INDEX IF EXISTS "IX_LandBuyerRequirements_IdempotencyKey";
            DROP INDEX IF EXISTS "IX_PropertyListings_IdempotencyKey";
            ALTER TABLE "PropertyPayments" DROP COLUMN IF EXISTS "IdempotencyKey";
            ALTER TABLE "LandBuyerRequirements" DROP COLUMN IF EXISTS "IdempotencyKey";
            ALTER TABLE "PropertyListings" DROP COLUMN IF EXISTS "IdempotencyKey";
            ALTER TABLE "PropertyListings" DROP COLUMN IF EXISTS "RentPeriod";
            """);
    }
}
