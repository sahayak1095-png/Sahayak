using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

#nullable disable

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261224160000_AddPropertyVideoMedia")]
public partial class AddPropertyVideoMedia : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            ALTER TABLE "PropertyListings"
            ADD COLUMN IF NOT EXISTS "VideosJson" text NOT NULL DEFAULT '[]';
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            ALTER TABLE "PropertyListings"
            DROP COLUMN IF EXISTS "VideosJson";
            """);
    }
}
