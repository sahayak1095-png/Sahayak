using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

#nullable disable

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261209140000_AddPropertyVisitCoordination")]
public partial class AddPropertyVisitCoordination : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<DateTime>("AdminAdjustedDate", "PropertyVisits", type: "timestamp with time zone", nullable: true);
        migrationBuilder.AddColumn<string>("AdminAdjustedTime", "PropertyVisits", type: "character varying(40)", maxLength: 40, nullable: true);
        migrationBuilder.AddColumn<DateTime>("ConfirmedDate", "PropertyVisits", type: "timestamp with time zone", nullable: true);
        migrationBuilder.AddColumn<string>("ConfirmedTime", "PropertyVisits", type: "character varying(40)", maxLength: 40, nullable: true);
        migrationBuilder.AddColumn<string>("MeetupLocationUrl", "PropertyVisits", type: "character varying(1000)", maxLength: 1000, nullable: true);
        migrationBuilder.AddColumn<string>("MeetupInstructions", "PropertyVisits", type: "character varying(1000)", maxLength: 1000, nullable: true);
        migrationBuilder.AddColumn<string>("PaymentStatus", "PropertyVisits", type: "character varying(20)", maxLength: 20, nullable: false, defaultValue: "AwaitingPayment");
        migrationBuilder.AddColumn<string>("AdminRemarks", "PropertyVisits", type: "character varying(1000)", maxLength: 1000, nullable: true);
        migrationBuilder.AddColumn<decimal>("VisitFeeAmount", "PropertyVisits", type: "numeric(18,2)", nullable: false, defaultValue: 149m);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn("AdminAdjustedDate", "PropertyVisits");
        migrationBuilder.DropColumn("AdminAdjustedTime", "PropertyVisits");
        migrationBuilder.DropColumn("ConfirmedDate", "PropertyVisits");
        migrationBuilder.DropColumn("ConfirmedTime", "PropertyVisits");
        migrationBuilder.DropColumn("MeetupLocationUrl", "PropertyVisits");
        migrationBuilder.DropColumn("MeetupInstructions", "PropertyVisits");
        migrationBuilder.DropColumn("PaymentStatus", "PropertyVisits");
        migrationBuilder.DropColumn("AdminRemarks", "PropertyVisits");
        migrationBuilder.DropColumn("VisitFeeAmount", "PropertyVisits");
    }
}
