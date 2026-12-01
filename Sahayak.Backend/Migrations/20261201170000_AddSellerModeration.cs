using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261201170000_AddSellerModeration")]
public partial class AddSellerModeration : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "SellerStatus",
            table: "MarketplaceUsers",
            type: "character varying(20)",
            maxLength: 20,
            nullable: false,
            defaultValue: "Active");

        migrationBuilder.AddColumn<string>(
            name: "SellerVerificationStatus",
            table: "MarketplaceUsers",
            type: "character varying(20)",
            maxLength: 20,
            nullable: false,
            defaultValue: "Pending");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(name: "SellerStatus", table: "MarketplaceUsers");
        migrationBuilder.DropColumn(name: "SellerVerificationStatus", table: "MarketplaceUsers");
    }
}
