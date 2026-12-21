using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

#nullable disable

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261221170000_AddResortCustomerVisibility")]
public partial class AddResortCustomerVisibility : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(name: "CustomerVisibleFieldsJson", table: "ResortListings", type: "text", nullable: false,
            defaultValue: "[\"name\",\"description\",\"location\",\"photos\",\"videos\",\"amenities\",\"roomTypes\",\"pricing\",\"advancePolicy\",\"googleRating\"]");
    }
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(name: "CustomerVisibleFieldsJson", table: "ResortListings");
    }
}
