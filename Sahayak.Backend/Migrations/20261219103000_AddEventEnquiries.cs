using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Sahayak.Backend.Data;

#nullable disable

namespace Sahayak.Backend.Migrations;

[DbContext(typeof(SahayakContext))]
[Migration("20261219103000_AddEventEnquiries")]
public partial class AddEventEnquiries : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "EventEnquiries",
            columns: table => new
            {
                Id = table.Column<int>(type: "integer", nullable: false).Annotation("Npgsql:ValueGenerationStrategy", Npgsql.EntityFrameworkCore.PostgreSQL.Metadata.NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                ReferenceId = table.Column<string>(type: "character varying(28)", maxLength: 28, nullable: false),
                FirebaseUid = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: true),
                Name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                Phone = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                EventCategory = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                EventType = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                EventDate = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                EventTime = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                Location = table.Column<string>(type: "character varying(180)", maxLength: 180, nullable: false),
                GuestCount = table.Column<int>(type: "integer", nullable: true),
                Budget = table.Column<decimal>(type: "numeric(18,2)", nullable: true),
                Details = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                Status = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                ConfirmedAmount = table.Column<decimal>(type: "numeric(18,2)", nullable: true),
                AdvanceAmount = table.Column<decimal>(type: "numeric(18,2)", nullable: true),
                CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table => table.PrimaryKey("PK_EventEnquiries", x => x.Id));
        migrationBuilder.CreateIndex(name: "IX_EventEnquiries_ReferenceId", table: "EventEnquiries", column: "ReferenceId", unique: true);
        migrationBuilder.CreateIndex(name: "IX_EventEnquiries_Status_EventDate", table: "EventEnquiries", columns: new[] { "Status", "EventDate" });
    }
    protected override void Down(MigrationBuilder migrationBuilder) => migrationBuilder.DropTable(name: "EventEnquiries");
}
