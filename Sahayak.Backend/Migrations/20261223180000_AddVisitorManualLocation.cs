using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261223180000_AddVisitorManualLocation")]
public partial class AddVisitorManualLocation : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // IF NOT EXISTS also makes this safe for environments where the column
        // was added manually before the migration history was synchronized.
        migrationBuilder.Sql("""
            ALTER TABLE "VisitorCheckIns"
            ADD COLUMN IF NOT EXISTS "Location" character varying(160) NOT NULL DEFAULT '';
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "Location",
            table: "VisitorCheckIns");
    }
}
