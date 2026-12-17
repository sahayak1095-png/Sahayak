using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261217100000_AddLiveUpdates")]
public partial class AddLiveUpdates : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "LiveUpdates",
            columns: table => new
            {
                Id = table.Column<int>(type: "integer", nullable: false).Annotation("Npgsql:ValueGenerationStrategy", Npgsql.EntityFrameworkCore.PostgreSQL.Metadata.NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                Title = table.Column<string>(type: "character varying(140)", maxLength: 140, nullable: false),
                Description = table.Column<string>(type: "character varying(1200)", maxLength: 1200, nullable: false),
                ImageUrl = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                LinkUrl = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                Category = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                IsPublished = table.Column<bool>(type: "boolean", nullable: false),
                PublishedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table => table.PrimaryKey("PK_LiveUpdates", x => x.Id));
        migrationBuilder.CreateIndex(name: "IX_LiveUpdates_IsPublished_PublishedAt", table: "LiveUpdates", columns: new[] { "IsPublished", "PublishedAt" });
    }

    protected override void Down(MigrationBuilder migrationBuilder) => migrationBuilder.DropTable(name: "LiveUpdates");
}
