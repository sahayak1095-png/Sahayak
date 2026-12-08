using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261208200000_AddProviderJobAssignmentAndAvailability")]
public partial class AddProviderJobAssignmentAndAvailability : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "AssignedProviderFirebaseUid",
            table: "ServiceRequests",
            type: "character varying(128)",
            maxLength: 128,
            nullable: true);

        migrationBuilder.AddColumn<bool>(
            name: "IsAvailable",
            table: "ServiceProviderProfiles",
            type: "boolean",
            nullable: false,
            defaultValue: true);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(name: "AssignedProviderFirebaseUid", table: "ServiceRequests");
        migrationBuilder.DropColumn(name: "IsAvailable", table: "ServiceProviderProfiles");
    }
}
