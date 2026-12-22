using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

#nullable disable

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261222220000_AddFamousPlaceEditorialFields")]
public partial class AddFamousPlaceEditorialFields : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(name: "DetailedDescription", table: "FamousPlaces", type: "text", nullable: false, defaultValue: "");
        migrationBuilder.AddColumn<string>(name: "KannadaDetailedDescription", table: "FamousPlaces", type: "text", nullable: false, defaultValue: "");
        migrationBuilder.AddColumn<bool>(name: "IsVeryFamous", table: "FamousPlaces", type: "boolean", nullable: false, defaultValue: false);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(name: "DetailedDescription", table: "FamousPlaces");
        migrationBuilder.DropColumn(name: "KannadaDetailedDescription", table: "FamousPlaces");
        migrationBuilder.DropColumn(name: "IsVeryFamous", table: "FamousPlaces");
    }
}