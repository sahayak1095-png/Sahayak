using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

#nullable disable

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261224170000_AddPropertyVisitMeetupCoordination")]
public partial class AddPropertyVisitMeetupCoordination : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            ALTER TABLE "PropertyVisits"
            ADD COLUMN IF NOT EXISTS "MeetupLocation" character varying(300),
            ADD COLUMN IF NOT EXISTS "MeetupMapUrl" character varying(1000),
            ADD COLUMN IF NOT EXISTS "PickupInstructions" character varying(1000),
            ADD COLUMN IF NOT EXISTS "MeetupDate" timestamp with time zone,
            ADD COLUMN IF NOT EXISTS "MeetupTime" character varying(40);
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            ALTER TABLE "PropertyVisits"
            DROP COLUMN IF EXISTS "MeetupLocation",
            DROP COLUMN IF EXISTS "MeetupMapUrl",
            DROP COLUMN IF EXISTS "PickupInstructions",
            DROP COLUMN IF EXISTS "MeetupDate",
            DROP COLUMN IF EXISTS "MeetupTime";
            """);
    }
}
