using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261209223000_AddLandBuyerRequirements")]
public partial class AddLandBuyerRequirements : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // The production database already contains the original LandBuyerRequirements table.
        // Extend it in place so existing data and the original schema are preserved.
        migrationBuilder.Sql("""
            ALTER TABLE "LandBuyerRequirements"
                ADD COLUMN IF NOT EXISTS "ReferenceId" character varying(30),
                ADD COLUMN IF NOT EXISTS "WhatsApp" character varying(20) NOT NULL DEFAULT '',
                ADD COLUMN IF NOT EXISTS "LandAreaUnit" character varying(20) NOT NULL DEFAULT 'Acre';

            UPDATE "LandBuyerRequirements"
                SET "ReferenceId" = 'LB-OLD-' || "Id"::text
                WHERE "ReferenceId" IS NULL OR "ReferenceId" = '';

            ALTER TABLE "LandBuyerRequirements"
                ALTER COLUMN "ReferenceId" SET NOT NULL;

            CREATE UNIQUE INDEX IF NOT EXISTS "IX_LandBuyerRequirements_ReferenceId"
                ON "LandBuyerRequirements" ("ReferenceId");
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            DROP INDEX IF EXISTS "IX_LandBuyerRequirements_ReferenceId";
            ALTER TABLE "LandBuyerRequirements"
                DROP COLUMN IF EXISTS "ReferenceId",
                DROP COLUMN IF EXISTS "WhatsApp",
                DROP COLUMN IF EXISTS "LandAreaUnit";
            """);
    }
}
