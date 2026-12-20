using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

#nullable disable

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261220130000_AddPropertyVisitPaymentApproval")]
public partial class AddPropertyVisitPaymentApproval : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "PaymentStatus",
            table: "PropertyVisits",
            type: "character varying(30)",
            maxLength: 30,
            nullable: false,
            defaultValue: "Payment Pending");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(name: "PaymentStatus", table: "PropertyVisits");
    }
}
