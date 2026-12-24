using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

#nullable disable

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261224180000_AddPropertyVisitAgentAssignment")]
public partial class AddPropertyVisitAgentAssignment : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            ALTER TABLE "PropertyVisits"
            ADD COLUMN IF NOT EXISTS "AssignedAgentFirebaseUid" character varying(128);
            CREATE INDEX IF NOT EXISTS "IX_PropertyVisits_AssignedAgentFirebaseUid"
            ON "PropertyVisits" ("AssignedAgentFirebaseUid");
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            DROP INDEX IF EXISTS "IX_PropertyVisits_AssignedAgentFirebaseUid";
            ALTER TABLE "PropertyVisits"
            DROP COLUMN IF EXISTS "AssignedAgentFirebaseUid";
            """);
    }
}
