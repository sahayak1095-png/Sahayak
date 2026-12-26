using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

#nullable disable

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261226140000_AddPropertyAiVisualizationImages")]
public partial class AddPropertyAiVisualizationImages : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            ALTER TABLE "PropertyListings"
            ADD COLUMN IF NOT EXISTS "AiVisualizationImagesJson" text NOT NULL DEFAULT '[]';
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            ALTER TABLE "PropertyListings"
            DROP COLUMN IF EXISTS "AiVisualizationImagesJson";
            """);
    }
}
