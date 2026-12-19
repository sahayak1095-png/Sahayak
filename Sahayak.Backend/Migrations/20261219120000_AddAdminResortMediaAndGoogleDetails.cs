using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261219120000_AddAdminResortMediaAndGoogleDetails")]
public partial class AddAdminResortMediaAndGoogleDetails : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(name: "VideosJson", table: "ResortListings", type: "text", nullable: false, defaultValue: "[]");
        migrationBuilder.AddColumn<string>(name: "GooglePlaceId", table: "ResortListings", type: "character varying(160)", maxLength: 160, nullable: false, defaultValue: "");
        migrationBuilder.AddColumn<decimal>(name: "GoogleRating", table: "ResortListings", type: "numeric", nullable: true);
        migrationBuilder.AddColumn<int>(name: "GoogleReviewCount", table: "ResortListings", type: "integer", nullable: true);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(name: "VideosJson", table: "ResortListings");
        migrationBuilder.DropColumn(name: "GooglePlaceId", table: "ResortListings");
        migrationBuilder.DropColumn(name: "GoogleRating", table: "ResortListings");
        migrationBuilder.DropColumn(name: "GoogleReviewCount", table: "ResortListings");
    }
}
