using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261223100000_AddManualVisitorLocation")]
public partial class AddManualVisitorLocation : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(name: "Location", table: "VisitorCheckIns",
            type: "character varying(160)", maxLength: 160, nullable: false, defaultValue: "");
    }
    protected override void Down(MigrationBuilder migrationBuilder) =>
        migrationBuilder.DropColumn(name: "Location", table: "VisitorCheckIns");
}